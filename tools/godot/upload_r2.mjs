#!/usr/bin/env node
/**
 * Zero-dependency Cloudflare R2 uploader & pruner for:
 *   - Godot battle-2d runtime packs (`battle-2d/<id>/*.pck`)
 *   - Content-addressed Godot engine WASM (`battle-2d/engine/<wasmSha16>/index.wasm`, deduplicated across releases)
 *   - Heavy non-Godot media (`sounds/*.mp3`, `gif/*.mp4`, `images/hub/*-hover.mp4`)
 * Uses Node's built-in crypto (AWS Signature V4) and fetch — no extra npm dependencies required.
 *
 * Env vars (read from process.env or .env.local):
 *   R2_ACCOUNT_ID
 *   R2_ACCESS_KEY_ID
 *   R2_SECRET_ACCESS_KEY
 *   R2_BUCKET
 *   NEXT_PUBLIC_BATTLE_2D_CDN_URL (optional — verifies public URL reachability after upload)
 *
 * Usage:
 *   node tools/godot/upload_r2.mjs [--dry-run] [--force] [--prune] [--keep 2]
 */
import { createHash, createHmac } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { checkWeb } from './package_core.mjs';

const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

function sha256Hex(data) {
  return createHash('sha256').update(data).digest('hex');
}

function hmac(key, data) {
  return createHmac('sha256', key).update(data).digest();
}

function encodeS3Key(key) {
  return key.split('/').map((seg) => encodeURIComponent(seg)).join('/');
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

export function createR2Client({ accountId, accessKeyId, secretAccessKey, bucket, fetchImpl = globalThis.fetch }) {
  const host = `${accountId}.r2.cloudflarestorage.com`;
  const region = 'auto';
  const service = 's3';

  async function request(method, key, { query = {}, headers = {}, body = null } = {}) {
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = body ? sha256Hex(body) : EMPTY_SHA256;

    const canonicalUri = key ? `/${encodeURIComponent(bucket)}/${encodeS3Key(key)}` : `/${encodeURIComponent(bucket)}`;
    const sortedQuery = Object.entries(query)
      .filter(([, v]) => v !== undefined && v !== null)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join('&');

    const hdrs = {
      host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v).trim()])),
    };

    const sortedHeaderKeys = Object.keys(hdrs).sort();
    const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${hdrs[k]}\n`).join('');
    const signedHeaders = sortedHeaderKeys.join(';');

    const canonicalRequest = [
      method,
      canonicalUri,
      sortedQuery,
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join('\n');

    const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp);
    const kRegion = hmac(kDate, region);
    const kService = hmac(kRegion, service);
    const kSigning = hmac(kService, 'aws4_request');
    const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex');

    const authorization = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const url = `https://${host}${canonicalUri}${sortedQuery ? `?${sortedQuery}` : ''}`;
    const sendHeaders = { ...hdrs, authorization };
    delete sendHeaders.host;

    return fetchImpl(url, { method, headers: sendHeaders, body });
  }

  return {
    async headObject(key) {
      const res = await request('HEAD', key);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`R2 HEAD ${key} failed: HTTP ${res.status}`);
      return {
        bytes: Number(res.headers.get('content-length') ?? -1),
        etag: res.headers.get('etag') ?? '',
      };
    },
    async putObject(key, buffer, contentType, cacheControl = 'public, max-age=31536000, immutable') {
      const res = await request('PUT', key, {
        headers: {
          'content-type': contentType,
          'cache-control': cacheControl,
        },
        body: buffer,
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`R2 PUT ${key} failed: HTTP ${res.status} ${body.slice(0, 300)}`);
      }
    },
    async deleteObject(key) {
      const res = await request('DELETE', key);
      if (!res.ok && res.status !== 404) {
        throw new Error(`R2 DELETE ${key} failed: HTTP ${res.status}`);
      }
    },
    async listObjects(prefix) {
      const items = [];
      let continuationToken;
      while (true) {
        const res = await request('GET', '', {
          query: {
            'list-type': '2',
            prefix,
            ...(continuationToken ? { 'continuation-token': continuationToken } : {}),
          },
        });
        if (!res.ok) {
          const body = await res.text().catch(() => '');
          throw new Error(`R2 LIST ${prefix} failed: HTTP ${res.status} ${body.slice(0, 300)}`);
        }
        const xml = await res.text();
        for (const match of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
          const block = match[1];
          const key = block.match(/<Key>([\s\S]*?)<\/Key>/)?.[1];
          const lastModified = block.match(/<LastModified>([\s\S]*?)<\/LastModified>/)?.[1] ?? '';
          const size = Number(block.match(/<Size>(\d+)<\/Size>/)?.[1] ?? 0);
          if (key) items.push({ key, lastModified, size });
        }
        const nextToken = xml.match(/<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/)?.[1];
        if (!nextToken) break;
        continuationToken = nextToken;
      }
      return items;
    },
  };
}

function contentTypeFor(name) {
  const lower = name.toLowerCase();
  if (lower.endsWith('.wasm')) return 'application/wasm';
  if (lower.endsWith('.pck')) return 'application/octet-stream';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  return 'application/octet-stream';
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
      files.push({ key: rel, localPath: abs, bytes: (await stat(abs)).size, cacheControl: 'public, max-age=86400' });
    }
  }
  return files.sort((a, b) => a.key.localeCompare(b.key));
}

function parseArgs(argv) {
  const dryRun = argv.includes('--dry-run');
  const force = argv.includes('--force');
  const prune = argv.includes('--prune');
  const keepIdx = argv.indexOf('--keep');
  const keep = keepIdx >= 0 ? Math.max(1, Number(argv[keepIdx + 1] ?? 2)) : 2;
  return { dryRun, force, prune, keep };
}

async function main() {
  const rootDir = process.cwd();
  await loadDotEnvLocal(rootDir);

  const { dryRun, force, prune, keep } = parseArgs(process.argv.slice(2));
  const pubDir = join(rootDir, 'public');
  const battleDir = join(pubDir, 'battle-2d');
  const manifest = await checkWeb(battleDir);

  const wasmId = manifest.files['index.wasm'].sha256.slice(0, 16);
  const wasmKey = (manifest.wasmPath || `/battle-2d/engine/${wasmId}/index.wasm`).replace(/^\/+/, '');
  const uploadItems = [
    {
      key: wasmKey,
      localPath: join(battleDir, manifest.id, 'index.wasm'),
      bytes: manifest.files['index.wasm'].bytes,
      cacheControl: 'public, max-age=31536000, immutable',
    },
    ...Object.entries(manifest.files)
      .filter(([name]) => name.endsWith('.pck'))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, info]) => ({
        key: `battle-2d/${manifest.id}/${name}`,
        localPath: join(battleDir, manifest.id, ...name.split('/')),
        bytes: info.bytes,
        cacheControl: 'public, max-age=31536000, immutable',
      })),
    ...(await collectOffloadedMedia(pubDir)),
  ];

  const totalMb = uploadItems.reduce((acc, item) => acc + item.bytes, 0) / (1024 * 1024);
  console.log(`Runtime ${manifest.id} (engine ${wasmId}): ${uploadItems.length} CDN files (${totalMb.toFixed(2)} MB)`);

  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET?.trim();

  if (dryRun && (!accountId || !accessKeyId || !secretAccessKey || !bucket)) {
    console.log('[dry-run] R2 credentials not set; listing files that would be uploaded:');
    for (const item of uploadItems) {
      console.log(`  PUT ${item.key} (${(item.bytes / 1024 / 1024).toFixed(2)} MB)`);
    }
    return;
  }

  const missing = [
    ['R2_ACCOUNT_ID', accountId],
    ['R2_ACCESS_KEY_ID', accessKeyId],
    ['R2_SECRET_ACCESS_KEY', secretAccessKey],
    ['R2_BUCKET', bucket],
  ].filter(([, v]) => !v).map(([k]) => k);

  if (missing.length) {
    throw new Error(`Missing R2 credentials in environment or .env.local: ${missing.join(', ')}. See docs/CDN-STORAGE-SETUP.md.`);
  }

  const client = createR2Client({ accountId, accessKeyId, secretAccessKey, bucket });

  let uploaded = 0;
  let skipped = 0;
  for (const item of uploadItems) {
    if (!force) {
      const existing = await client.headObject(item.key);
      if (existing && existing.bytes === item.bytes) {
        console.log(`  SKIP (already on R2): ${item.key}`);
        skipped++;
        continue;
      }
    }
    if (dryRun) {
      console.log(`  [dry-run] PUT ${item.key} (${(item.bytes / 1024 / 1024).toFixed(2)} MB)`);
      uploaded++;
      continue;
    }
    const buffer = await readFile(item.localPath);
    console.log(`  PUT ${item.key} (${(buffer.length / 1024 / 1024).toFixed(2)} MB)...`);
    await client.putObject(item.key, buffer, contentTypeFor(item.key), item.cacheControl);
    uploaded++;
  }
  console.log(`Upload complete: ${uploaded} uploaded, ${skipped} already present.`);

  if (prune) {
    const allObjects = await client.listObjects('battle-2d/');
    const byId = new Map();
    const byEngine = new Map();
    for (const obj of allObjects) {
      const engineMatch = obj.key.match(/^battle-2d\/engine\/([a-f0-9]{16})\//);
      if (engineMatch) {
        const eid = engineMatch[1];
        const entry = byEngine.get(eid) ?? { id: eid, latest: '', objects: [] };
        if (obj.lastModified > entry.latest) entry.latest = obj.lastModified;
        entry.objects.push(obj);
        byEngine.set(eid, entry);
        continue;
      }
      const m = obj.key.match(/^battle-2d\/([a-f0-9]{16})\//);
      if (!m) continue;
      const id = m[1];
      const entry = byId.get(id) ?? { id, latest: '', objects: [] };
      if (obj.lastModified > entry.latest) entry.latest = obj.lastModified;
      entry.objects.push(obj);
      byId.set(id, entry);
    }

    const pruneGroup = async (map, currentId, label) => {
      const others = [...map.values()]
        .filter((entry) => entry.id !== currentId)
        .sort((a, b) => b.latest.localeCompare(a.latest));
      const toKeep = new Set([currentId, ...others.slice(0, Math.max(0, keep - 1)).map((e) => e.id)]);
      const toDelete = others.filter((e) => !toKeep.has(e.id));
      if (!toDelete.length) {
        console.log(`Prune ${label}: nothing to delete (${map.size} item(s) in R2, keep=${keep}).`);
        return;
      }
      let reclaimed = 0;
      for (const group of toDelete) {
        for (const obj of group.objects) {
          reclaimed += obj.size;
          if (dryRun) console.log(`  [dry-run] DELETE ${obj.key}`);
          else await client.deleteObject(obj.key);
        }
        console.log(`  ${dryRun ? '[dry-run] ' : ''}Pruned old ${label} ${group.id} (${group.objects.length} files)`);
      }
      console.log(`Prune ${label} reclaimed ${(reclaimed / 1024 / 1024).toFixed(2)} MB.`);
    };

    await pruneGroup(byId, manifest.id, 'runtime');
    await pruneGroup(byEngine, wasmId, 'engine');
  }

  const publicCdn = process.env.NEXT_PUBLIC_BATTLE_2D_CDN_URL?.trim();
  if (publicCdn && !dryRun) {
    console.log(`Verifying public CDN reachability at ${publicCdn}...`);
    await checkWeb(battleDir, { cdnUrl: publicCdn });
    console.log('Public CDN verification OK.');
  }
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('upload_r2.mjs')) {
  main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
