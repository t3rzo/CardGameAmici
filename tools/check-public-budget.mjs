#!/usr/bin/env node
/**
 * Guards against accidental asset bloat in public/ so Vercel deployments stay tiny
 * and Godot fighter packs stay within long-term web budgets.
 */
import { readdir, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';

const VERCEL_PUBLIC_BUDGET_MB = 60;
const SINGLE_MEDIA_WARN_MB = 4;
const SINGLE_FIGHTER_PACK_WARN_MB = 30;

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
  let cdnBytes = 0;
  const byFolder = new Map();
  const oversizedMedia = [];
  const oversizedPacks = [];

  for (const file of files) {
    const rel = relative(pubDir, file.path).replace(/\\/g, '/');
    const isOffloaded = rel.startsWith('battle-2d/') && (rel.endsWith('.wasm') || rel.endsWith('.pck'));
    if (isOffloaded) {
      cdnBytes += file.size;
      if (rel.includes('/packs/') && file.size > SINGLE_FIGHTER_PACK_WARN_MB * 1024 * 1024) {
        oversizedPacks.push({ rel, mb: file.size / 1024 / 1024 });
      }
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
  const cdnMb = cdnBytes / 1024 / 1024;

  console.log('=== Public Asset Budget ===');
  for (const [folder, bytes] of [...byFolder.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${(bytes / 1024 / 1024).toFixed(2).padStart(6)} MB  public/${folder}`);
  }
  console.log(`  ------------------------------------`);
  console.log(`  ${vercelMb.toFixed(2).padStart(6)} MB  Vercel deployment payload (budget: ${VERCEL_PUBLIC_BUDGET_MB} MB)`);
  console.log(`  ${cdnMb.toFixed(2).padStart(6)} MB  R2 CDN offloaded binaries (battle-2d/*.wasm, *.pck)`);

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
