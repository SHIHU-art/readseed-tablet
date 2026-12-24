import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

// Cross-platform web build script for Capacitor Android APK (no PWA SW inside native APK)
const tmpDir = path.resolve('.vite-tmp');
fs.mkdirSync(tmpDir, { recursive: true });

const env = {
  ...process.env,
  CAPACITOR_BUILD: 'true',
  TEMP: tmpDir,
  TMP: tmpDir,
};

const isWin = process.platform === 'win32';
const npxCmd = isWin ? 'npx.cmd' : 'npx';

function run(cmd, args) {
  const res = spawnSync(cmd, args, { stdio: 'inherit', env, shell: isWin });
  if (res.status !== 0) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    process.exit(res.status || 1);
  }
}

try {
  run(npxCmd, ['tsc', '-b']);
  run(npxCmd, ['vite', 'build']);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
