#!/usr/bin/env node
/**
 * Zero-cost, zero-payment-method CDN publisher for:
 *   - Godot battle-2d runtime packs (`battle-2d/<id>/*.pck`)
 *   - Content-addressed Godot engine WASM (`battle-2d/engine/<wasmSha16>/index.wasm`, deduplicated across releases)
 *   - Heavy non-Godot media (`sounds/*.mp3`, `gif/*.mp4`, `images/hub/*-hover.mp4`)
 *
 * Publishes an orphan single-commit `gh-pages` branch to the repository's GitHub origin
 * (never touching your local working tree or main branch, and keeping git history flat).
 *
 * Usage:
 *   node tools/godot/publish_gh_pages.mjs [--dry-run] [--no-keep-prev] [--remote origin] [--branch gh-pages]
 */
import { execFileSync } from 'node:child_process';
import { copyFile, cp, mkdir, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { checkWeb } from './package_core.mjs';

function runGit(cwd, args, { stdio = 'pipe' } = {}) {
  return execFileSync('git', args, { cwd, stdio, encoding: 'utf8' });
}

function parseArgs(argv) {
  const dryRun = argv.includes('--dry-run');
  const keepPrev = !argv.includes('--no-keep-prev');
  const getOpt = (flag, fallback) => {
    const i = argv.indexOf(flag);
    return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
  };
  return {
    dryRun,
    keepPrev,
    remote: getOpt('--remote', 'origin'),
    branch: getOpt('--branch', 'gh-pages'),
  };
}

function derivePagesUrl(remoteUrl) {
  const m = remoteUrl.trim().match(/github\.com[:/]([^/]+)\/([^/.]+?)(?:\.git)?$/i);
  if (!m) return '';
  return `https://${m[1].toLowerCase()}.github.io/${m[2]}`;
}

async function dirBytes(dir) {
  let total = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) total += await dirBytes(full);
    else if (entry.isFile()) total += (await stat(full)).size;
  }
  return total;
}

async function collectOffloadedMedia(pubDir) {
  const specs = [
    { dir: 'sounds', match: (name) => name.toLowerCase().endsWith('.mp3') },
    { dir: 'gif', match: (name) => name.toLowerCase().endsWith('.mp4') },
    { dir: 'images/hub', match: (name) => name.toLowerCase().endsWith('-hover.mp4') },
  ];
  const files = [];
  for (const spec of specs) {
    const absDir = join(pubDir, ...spec.dir.split('/'));
    const entries = await readdir(absDir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (!entry.isFile() || !spec.match(entry.name)) continue;
      const abs = join(absDir, entry.name);
      const rel = `${spec.dir}/${entry.name}`;
      files.push({ rel, abs, bytes: (await stat(abs)).size });
    }
  }
  return files.sort((a, b) => a.rel.localeCompare(b.rel));
}

async function main() {
  const rootDir = process.cwd();
  const { dryRun, keepPrev, remote, branch } = parseArgs(process.argv.slice(2));
  const pubDir = join(rootDir, 'public');
  const battleDir = join(pubDir, 'battle-2d');
  const manifest = await checkWeb(battleDir, { strictPck: true });

  const remoteUrl = runGit(rootDir, ['remote', 'get-url', remote]).trim();
  const pagesUrl = derivePagesUrl(remoteUrl);
  const wasmId = manifest.files['index.wasm'].sha256.slice(0, 16);
  const wasmRel = (manifest.wasmPath || `/battle-2d/engine/${wasmId}/index.wasm`).replace(/^\/+/, '');
  const pckBinaries = Object.entries(manifest.files)
    .filter(([name]) => name.endsWith('.pck'))
    .sort(([a], [b]) => a.localeCompare(b));
  const mediaFiles = await collectOffloadedMedia(pubDir);

  const wasmMb = manifest.files['index.wasm'].bytes / (1024 * 1024);
  const pckMb = pckBinaries.reduce((acc, [, info]) => acc + info.bytes, 0) / (1024 * 1024);
  const mediaMb = mediaFiles.reduce((acc, f) => acc + f.bytes, 0) / (1024 * 1024);
  console.log(`Runtime ${manifest.id}: ${pckBinaries.length} .pck (${pckMb.toFixed(2)} MB) + engine ${wasmId} (${wasmMb.toFixed(2)} MB)`);
  console.log(`Offloaded media: ${mediaFiles.length} files (${mediaMb.toFixed(2)} MB)`);
  console.log(`Target: ${remoteUrl} (branch: ${branch})`);
  if (pagesUrl) console.log(`GitHub Pages URL: ${pagesUrl}`);

  if (dryRun) {
    console.log('[dry-run] Files that would be published:');
    console.log(`  ${wasmRel} (${wasmMb.toFixed(2)} MB)`);
    for (const [name, info] of pckBinaries) {
      console.log(`  battle-2d/${manifest.id}/${name} (${(info.bytes / 1024 / 1024).toFixed(2)} MB)`);
    }
    for (const file of mediaFiles) {
      console.log(`  ${file.rel} (${(file.bytes / 1024 / 1024).toFixed(2)} MB)`);
    }
    return;
  }

  const workDir = await mkdtemp(join(tmpdir(), 'battle2d-gh-pages-'));
  try {
    const stageDir = join(workDir, 'stage');
    await mkdir(stageDir, { recursive: true });

    // Optionally preserve the 1 immediately previous runtime hash (and previous engine hash if different)
    // from remote gh-pages so active players don't hit 404s during a Vercel rollout.
    let preservedPrevId = null;
    let preservedPrevEngine = null;
    if (keepPrev) {
      const prevDir = join(workDir, 'prev');
      try {
        runGit(workDir, ['clone', '--depth', '1', '--branch', branch, '--single-branch', remoteUrl, prevDir]);
        const prevBattle = join(prevDir, 'battle-2d');
        const entries = (await readdir(prevBattle, { withFileTypes: true }).catch(() => []))
          .filter((e) => e.isDirectory() && /^[a-f0-9]{16}$/.test(e.name) && e.name !== manifest.id);
        if (entries.length) {
          const chosen = entries[0].name;
          await cp(join(prevBattle, chosen), join(stageDir, 'battle-2d', chosen), { recursive: true });
          preservedPrevId = chosen;
          console.log(`Preserved previous runtime for zero-downtime rollout: ${chosen}`);
        }
        const prevEngineDir = join(prevBattle, 'engine');
        const engineEntries = (await readdir(prevEngineDir, { withFileTypes: true }).catch(() => []))
          .filter((e) => e.isDirectory() && /^[a-f0-9]{16}$/.test(e.name) && e.name !== wasmId);
        if (engineEntries.length) {
          const chosenEngine = engineEntries[0].name;
          await cp(join(prevEngineDir, chosenEngine), join(stageDir, 'battle-2d', 'engine', chosenEngine), { recursive: true });
          preservedPrevEngine = chosenEngine;
          console.log(`Preserved previous engine WASM for rollout safety: ${chosenEngine}`);
        }
      } catch {
        // First publish (branch does not exist yet) — nothing to preserve.
      }
    }

    // Copy deduplicated content-addressed index.wasm once
    const wasmDst = join(stageDir, ...wasmRel.split('/'));
    await mkdir(dirname(wasmDst), { recursive: true });
    await copyFile(join(battleDir, manifest.id, 'index.wasm'), wasmDst);

    // Copy current verified .pck binaries
    for (const [name] of pckBinaries) {
      const src = join(battleDir, manifest.id, ...name.split('/'));
      const dst = join(stageDir, 'battle-2d', manifest.id, ...name.split('/'));
      await mkdir(dirname(dst), { recursive: true });
      await copyFile(src, dst);
    }

    // Copy offloaded non-Godot media (sounds/*.mp3, gif/*.mp4, images/hub/*-hover.mp4)
    for (const file of mediaFiles) {
      const dst = join(stageDir, ...file.rel.split('/'));
      await mkdir(dirname(dst), { recursive: true });
      await copyFile(file.abs, dst);
    }

    await writeFile(join(stageDir, '.nojekyll'), '');
    await writeFile(
      join(stageDir, 'index.html'),
      `<!doctype html><meta charset="utf-8"><title>CardGameAmici Assets</title><p>Active battle-2d runtime: <code>${manifest.id}</code> (engine <code>${wasmId}</code>)</p>\n`,
    );

    const totalMb = (await dirBytes(stageDir)) / (1024 * 1024);
    console.log(`Staged ${branch} payload: ${totalMb.toFixed(2)} MB (current: ${manifest.id}${preservedPrevId ? `, prev: ${preservedPrevId}` : ''}${preservedPrevEngine ? `, prevEngine: ${preservedPrevEngine}` : ''})`);

    // Commit as a single orphan commit so gh-pages history never grows.
    runGit(stageDir, ['init', '-b', branch]);
    runGit(stageDir, ['config', 'user.name', 'CardGameAmici Release Bot']);
    runGit(stageDir, ['config', 'user.email', 'release@cardgameamici.local']);
    runGit(stageDir, ['add', '-A']);
    runGit(stageDir, ['commit', '-m', `chore(cdn): publish battle-2d runtime ${manifest.id}`]);
    runGit(stageDir, ['remote', 'add', 'origin', remoteUrl]);
    console.log(`Pushing orphan ${branch} branch to GitHub...`);
    runGit(stageDir, ['push', '--force', 'origin', `HEAD:refs/heads/${branch}`], { stdio: 'inherit' });

    console.log(`\nPublished battle-2d/${manifest.id} (+ engine/${wasmId} + media) to ${branch}.`);
    if (pagesUrl) {
      console.log(`Set NEXT_PUBLIC_BATTLE_2D_CDN_URL=${pagesUrl} in Vercel Environment Variables.`);
    }
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
