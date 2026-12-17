#!/usr/bin/env node
/**
 * Pulls missing or mismatched Godot battle-2d binaries (.wasm, .pck) from the static CDN
 * into `public/battle-2d/<manifest.id>/`, verifying exact byte length and SHA-256 before writing.
 *
 * Keeps `git clone` / local dev fast and zero-bloat while `public/battle-2d/*.{wasm,pck}` stay gitignored.
 *
 * Usage:
 *   node tools/godot/pull_cdn.mjs [--cdn <url>] [--destination <dir>] [--dry-run] [--force]
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkWeb } from './package_core.mjs';

export const DEFAULT_BATTLE_2D_CDN_URL = 'https://t3rzo.github.io/CardGameAmici';

const sha256Hex = (bytes) => createHash('sha256').update(bytes).digest('hex');
const isCdnBinary = (name) => name.endsWith('.wasm') || name.endsWith('.pck');

function normalizeCdnUrl(raw) {
  const trimmed = String(raw ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) throw new Error('Missing CDN URL for battle2d:pull');
  const parsed = new URL(trimmed);
  if (!/^(https:\/\/[^/?#]+|http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?)$/i.test(parsed.origin) || parsed.search || parsed.hash) {
    throw new Error(`Invalid CDN URL for battle2d:pull: ${raw}`);
  }
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
}

async function loadDotEnvLocal(rootDir) {
  const envPath = join(rootDir, '.env.local');
  if (!existsSync(envPath)) return;
  const text = await readFile(envPath, 'utf8');
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}

export async function pullWebBinaries(destination, options = {}) {
  const cdnBase = normalizeCdnUrl(options.cdnUrl || process.env.NEXT_PUBLIC_BATTLE_2D_CDN_URL || DEFAULT_BATTLE_2D_CDN_URL);
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const dryRun = Boolean(options.dryRun);
  const force = Boolean(options.force);
  const log = options.log ?? ((msg) => console.log(msg));

  const manifest = JSON.parse(await readFile(join(destination, 'manifest.json'), 'utf8'));
  if (
    manifest.version !== 1 ||
    !/^[a-f0-9]{16}$/.test(manifest.id) ||
    !manifest.files ||
    typeof manifest.files !== 'object'
  ) {
    throw new Error('Invalid Godot runtime manifest');
  }

  const binaries = Object.entries(manifest.files)
    .filter(([name]) => isCdnBinary(name))
    .sort(([a], [b]) => a.localeCompare(b));

  let downloaded = 0;
  let skipped = 0;
  let downloadedBytes = 0;

  for (const [name, info] of binaries) {
    const localPath = join(destination, manifest.id, ...name.split('/'));
    if (!force && existsSync(localPath)) {
      const existing = await readFile(localPath);
      if (existing.length === info.bytes && sha256Hex(existing) === info.sha256) {
        skipped++;
        if (dryRun) log(`  [dry-run] SKIP (verified): ${name} (${(info.bytes / 1024 / 1024).toFixed(2)} MB)`);
        continue;
      }
    }

    const remoteUrl = name === 'index.wasm' && manifest.wasmPath
      ? `${cdnBase}${manifest.wasmPath}`
      : `${cdnBase}/battle-2d/${manifest.id}/${name}`;

    if (dryRun) {
      log(`  [dry-run] GET ${remoteUrl} -> ${name} (${(info.bytes / 1024 / 1024).toFixed(2)} MB)`);
      downloaded++;
      downloadedBytes += info.bytes;
      continue;
    }

    log(`  GET ${remoteUrl} (${(info.bytes / 1024 / 1024).toFixed(2)} MB)...`);
    const res = await fetchImpl(remoteUrl, { signal: AbortSignal.timeout(120000) });
    if (!res.ok) {
      throw new Error(`Failed to download ${name} from ${remoteUrl}: HTTP ${res.status}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length !== info.bytes) {
      throw new Error(`Size mismatch for ${name}: expected ${info.bytes} bytes, got ${buf.length} (${remoteUrl})`);
    }
    const actualSha = sha256Hex(buf);
    if (actualSha !== info.sha256) {
      throw new Error(`SHA-256 mismatch for ${name}: expected ${info.sha256}, got ${actualSha} (${remoteUrl})`);
    }

    await mkdir(dirname(localPath), { recursive: true });
    await writeFile(localPath, buf);
    downloaded++;
    downloadedBytes += buf.length;
  }

  if (!dryRun) {
    await checkWeb(destination);
  }

  return { id: manifest.id, cdnBase, downloaded, skipped, downloadedBytes };
}

function parseArgs(argv) {
  const dryRun = argv.includes('--dry-run');
  const force = argv.includes('--force');
  const getOpt = (flag, fallback) => {
    const i = argv.indexOf(flag);
    return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
  };
  return {
    dryRun,
    force,
    cdnUrl: getOpt('--cdn', ''),
    destination: getOpt('--destination', join(process.cwd(), 'public', 'battle-2d')),
  };
}

async function main() {
  await loadDotEnvLocal(process.cwd());
  const args = parseArgs(process.argv.slice(2));
  const result = await pullWebBinaries(args.destination, {
    cdnUrl: args.cdnUrl || undefined,
    dryRun: args.dryRun,
    force: args.force,
  });
  const mb = (result.downloadedBytes / (1024 * 1024)).toFixed(2);
  console.log(
    `Godot runtime ${result.id} (${result.cdnBase}): ${args.dryRun ? 'would download' : 'downloaded'} ${result.downloaded} file(s) (${mb} MB), skipped ${result.skipped} already verified.`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
