#!/usr/bin/env node
/**
 * Guards against accidental asset bloat in public/ so Vercel deployments stay tiny
 * and Godot fighter packs stay within long-term web budgets.
 */
import { readdir, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';

const VERCEL_PUBLIC_BUDGET_MB = 25;
const SINGLE_MEDIA_WARN_MB = 4;
const SINGLE_FIGHTER_PACK_WARN_MB = 10;

function isOffloadedGodotBinary(rel) {
  return rel.startsWith('battle-2d/') && (rel.endsWith('.wasm') || rel.endsWith('.pck'));
}

function isOffloadedMedia(rel) {
  return (
    /^sounds\/[^/]+\.mp3$/i.test(rel) ||
    /^gif\/[^/]+\.mp4$/i.test(rel) ||
    /^images\/hub\/[^/]+-hover\.mp4$/i.test(rel)
  );
}

async function walk(dir, acc = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, acc);
    else if (entry.isFile()) acc.push({ path: full, size: (await stat(full)).size });
  }
  return acc;
}

async function main() {
  const pubDir = join(process.cwd(), 'public');
  const files = await walk(pubDir);

  let vercelBytes = 0;
  let cdnGodotBytes = 0;
  let cdnMediaBytes = 0;
  const byFolder = new Map();
  const oversizedMedia = [];
  const fighterPacks = [];
  const oversizedPacks = [];

  for (const file of files) {
    const rel = relative(pubDir, file.path).replace(/\\/g, '/');
    if (isOffloadedGodotBinary(rel)) {
      cdnGodotBytes += file.size;
      if (rel.includes('/packs/') && rel.endsWith('.pck')) {
        const mb = file.size / 1024 / 1024;
        fighterPacks.push({ rel, mb });
        if (mb > SINGLE_FIGHTER_PACK_WARN_MB) {
          oversizedPacks.push({ rel, mb });
        }
      }
    } else if (isOffloadedMedia(rel)) {
      cdnMediaBytes += file.size;
    } else {
      vercelBytes += file.size;
      const top = rel.includes('/') ? rel.split('/')[0] : '(root)';
      byFolder.set(top, (byFolder.get(top) ?? 0) + file.size);
      if (file.size > SINGLE_MEDIA_WARN_MB * 1024 * 1024) {
        oversizedMedia.push({ rel, mb: file.size / 1024 / 1024 });
      }
    }
  }

  const vercelMb = vercelBytes / 1024 / 1024;
  const cdnGodotMb = cdnGodotBytes / 1024 / 1024;
  const cdnMediaMb = cdnMediaBytes / 1024 / 1024;
  const totalCdnMb = cdnGodotMb + cdnMediaMb;

  console.log('=== Public Asset Budget ===');
  for (const [folder, bytes] of [...byFolder.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${(bytes / 1024 / 1024).toFixed(2).padStart(6)} MB  public/${folder}`);
  }
  console.log(`  ------------------------------------`);
  console.log(`  ${vercelMb.toFixed(2).padStart(6)} MB  Vercel deployment payload (budget: ${VERCEL_PUBLIC_BUDGET_MB} MB)`);
  console.log(`  ${cdnGodotMb.toFixed(2).padStart(6)} MB  CDN Godot binaries (battle-2d/*.wasm, *.pck)`);
  console.log(`  ${cdnMediaMb.toFixed(2).padStart(6)} MB  CDN offloaded media (sounds/*.mp3, gif/*.mp4, hub/*-hover.mp4)`);
  console.log(`  ${totalCdnMb.toFixed(2).padStart(6)} MB  Total CDN offloaded payload`);

  if (fighterPacks.length) {
    console.log(`\n=== Fighter Packs (target <= ${SINGLE_FIGHTER_PACK_WARN_MB} MB/pack) ===`);
    for (const pack of fighterPacks.sort((a, b) => b.mb - a.mb)) {
      const flag = pack.mb > SINGLE_FIGHTER_PACK_WARN_MB ? '  [WARN]' : '';
      console.log(`  ${pack.mb.toFixed(2).padStart(6)} MB  public/${pack.rel}${flag}`);
    }
  }

  let failed = false;
  if (vercelMb > VERCEL_PUBLIC_BUDGET_MB) {
    console.error(`\nFAIL: Vercel public/ payload (${vercelMb.toFixed(2)} MB) exceeds ${VERCEL_PUBLIC_BUDGET_MB} MB budget.`);
    failed = true;
  }
  if (oversizedMedia.length) {
    console.error(`\nFAIL: Single non-Godot files exceeding ${SINGLE_MEDIA_WARN_MB} MB:`);
    for (const item of oversizedMedia) {
      console.error(`  - public/${item.rel} (${item.mb.toFixed(2)} MB) — compress to MP4/WebP/96k MP3 before committing`);
    }
    failed = true;
  }
  if (oversizedPacks.length) {
    console.warn(`\nWARN: Fighter packs exceeding ${SINGLE_FIGHTER_PACK_WARN_MB} MB:`);
    for (const item of oversizedPacks) {
      console.warn(`  - public/${item.rel} (${item.mb.toFixed(2)} MB) — check Godot texture import mode & sheet resolution`);
    }
  }

  if (failed) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
