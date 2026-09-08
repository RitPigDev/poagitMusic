'use strict';
const { spawnSync } = require('node:child_process');

if (!['darwin', 'win32'].includes(process.platform)) {
  console.log(`[native] Skipping Electron bridge build on ${process.platform}; release targets are macOS and Windows.`);
  process.exit(0);
}
if (!['x64', 'arm64'].includes(process.arch)) {
  console.error(`[native] Unsupported architecture: ${process.arch}`);
  process.exit(1);
}
const result = spawnSync('npx', [
  'node-gyp', 'rebuild',
  '--target=25.9.8',
  `--arch=${process.arch}`,
  '--dist-url=https://electronjs.org/headers'
], { stdio: 'inherit', shell: process.platform === 'win32' });
process.exit(result.status ?? 1);
