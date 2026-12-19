#!/usr/bin/env node
/**
 * Safe headless Godot Web export wrapper for Windows/sandboxes.
 * Redirects TEMP/TMP/LOCALAPPDATA/APPDATA into a writable workspace-local directory
 * (.tools/godot-sandbox/), fails loudly on any project.binary or savepack error,
 * and strictly validates every exported .pck archive (GDPC + non-zero entries + ECFG header).
 *
 * Usage:
 *   node tools/godot/export_web.mjs [--pack "Pack Dummy"]... [--all-packs] [--no-packs]
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { validateGodotPck } from './package_core.mjs';

const FATAL_EXPORT_RE = /Couldn't save project\.binary|Can't open file from path .*tmpproject\.binary|Failed to save pack/i;

function parseArgs(argv) {
  const packs = [];
  let allPacks = false;
  let noPacks = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--all-packs') allPacks = true;
    else if (arg === '--no-packs') noPacks = true;
    else if (arg === '--pack' && argv[i + 1]) packs.push(argv[++i]);
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return { packs, allPacks, noPacks };
}

async function readPackPresets(presetsPath) {
  const text = await readFile(presetsPath, 'utf8');
  const sections = text.split(/\r?\n(?=\[preset\.\d+\])/);
  const result = [];
  for (const section of sections) {
    if (!/^\[preset\.\d+\]/.test(section)) continue;
    const nameMatch = section.match(/^name="([^"]+)"/m);
    const pathMatch = section.match(/^export_path="([^"]+)"/m);
    if (!nameMatch || !pathMatch) continue;
    if (nameMatch[1].startsWith('Pack ')) {
      result.push({ name: nameMatch[1], exportPath: pathMatch[1] });
    }
  }
  return result;
}

function findGodotBinary(rootDir) {
  const candidates = [
    join(rootDir, '.tools', 'godot-4.7.2', 'Godot_v4.7.2-stable_win64_console.exe'),
    join(rootDir, '.tools', 'godot-4.7.2', 'Godot_v4.7.2-stable_win64.exe'),
  ];
  const found = candidates.find((p) => existsSync(p));
  if (!found) {
    throw new Error(`Godot 4.7.2 binary not found. Checked:\n${candidates.join('\n')}`);
  }
  return found;
}

function runGodotExport(godotBin, rootDir, godotEnv, args, label) {
  console.log(`\n=== Godot Export: ${label} ===`);
  const res = spawnSync(godotBin, args, {
    cwd: rootDir,
    env: godotEnv,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  const combined = `${res.stdout || ''}\n${res.stderr || ''}`;
  const interesting = combined
    .split(/\r?\n/)
    .filter((line) => /Godot Engine|ERROR:|WARNING:|\[ DONE \]|savepack|project\.binary/i.test(line));
  const tail = interesting.slice(-25).join('\n');
  if (tail) console.log(tail);
  if (res.error) throw new Error(`${label} failed to start: ${res.error.message}`);
  if (res.status !== 0) throw new Error(`${label} exited with code ${res.status}`);
  if (FATAL_EXPORT_RE.test(combined)) {
    throw new Error(`${label} reported a fatal project.binary/savepack error despite exit code 0.`);
  }
}

async function main() {
  const rootDir = resolve(process.cwd());
  const { packs: requestedPacks, allPacks, noPacks } = parseArgs(process.argv.slice(2));
  const godotBin = findGodotBinary(rootDir);
  const presetsPath = join(rootDir, 'godot', 'export_presets.cfg');
  const availablePacks = await readPackPresets(presetsPath);
  const packMap = new Map(availablePacks.map((p) => [p.name, p]));

  let targetPacks = [];
  if (noPacks) {
    targetPacks = [];
  } else if (allPacks) {
    targetPacks = availablePacks;
  } else if (requestedPacks.length > 0) {
    targetPacks = requestedPacks.map((name) => {
      const found = packMap.get(name);
      if (!found) {
        throw new Error(`Unknown pack preset "${name}". Available: ${availablePacks.map((p) => p.name).join(', ')}`);
      }
      return found;
    });
  } else {
    const def = packMap.get('Pack Dummy');
    if (!def) throw new Error('Default preset "Pack Dummy" not found in godot/export_presets.cfg');
    targetPacks = [def];
  }

  const sandboxRoot = join(rootDir, '.tools', 'godot-sandbox');
  const tmpDir = join(sandboxRoot, 'tmp');
  const localDir = join(sandboxRoot, 'local');
  const roamingDir = join(sandboxRoot, 'roaming');
  await mkdir(tmpDir, { recursive: true });
  await mkdir(localDir, { recursive: true });
  await mkdir(roamingDir, { recursive: true });

  const godotEnv = {
    ...process.env,
    TEMP: tmpDir,
    TMP: tmpDir,
    LOCALAPPDATA: localDir,
    APPDATA: roamingDir,
  };

  console.log(`Using Godot: ${godotBin}`);
  console.log(`Sandbox TEMP/APPDATA: ${sandboxRoot}`);

  runGodotExport(
    godotBin,
    rootDir,
    godotEnv,
    ['--headless', '--path', 'godot', '--export-release', 'Integrated Web', 'build/integrated/index.html'],
    'Integrated Web',
  );

  for (const pack of targetPacks) {
    runGodotExport(
      godotBin,
      rootDir,
      godotEnv,
      ['--headless', '--path', 'godot', '--export-pack', pack.name, pack.exportPath],
      pack.name,
    );
  }

  console.log('\n=== Strict GDPC Validation ===');
  const buildDir = join(rootDir, 'godot', 'build', 'integrated');
  const indexPckPath = join(buildDir, 'index.pck');
  const indexBytes = await readFile(indexPckPath);
  validateGodotPck(indexBytes, 'index.pck', { strictPck: true });
  console.log(`PASS index.pck (${indexBytes.length.toLocaleString()} bytes)`);

  const packsDir = join(buildDir, 'packs');
  const packFiles = (await readdir(packsDir)).filter((f) => f.endsWith('.pck')).sort();
  if (packFiles.length === 0) throw new Error(`No .pck packs found in ${packsDir}`);
  for (const file of packFiles) {
    const rel = `packs/${file}`;
    const bytes = await readFile(join(packsDir, file));
    validateGodotPck(bytes, rel, { strictPck: true });
    console.log(`PASS ${rel} (${bytes.length.toLocaleString()} bytes)`);
  }
  console.log(`\nExport complete: index.pck + ${packFiles.length} packs validated cleanly.`);
}

main().catch((err) => {
  console.error(`\nEXPORT FAILED: ${err.message}`);
  process.exitCode = 1;
});
