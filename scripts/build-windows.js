'use strict';
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

if (process.platform !== 'win32') {
  console.error('build:win must run on Windows x64.');
  process.exit(1);
}
const root = path.resolve(__dirname, '..');
function run(command, args) {
  const r = spawnSync(command, args, { cwd: root, stdio: 'inherit', shell: true });
  if (r.status !== 0) process.exit(r.status || 1);
}

run(process.execPath, ['scripts/prepare-vlc.js', '--current']);
const runtime = path.join(root, 'vendor', 'vlc-runtime', 'win32-x64');
for (const required of ['libvlc.dll', 'libvlccore.dll', 'plugins']) {
  if (!fs.existsSync(path.join(runtime, required))) {
    console.error(`Missing VLC runtime component: ${path.join(runtime, required)}`);
    process.exit(1);
  }
}
run('npx', ['node-gyp', 'rebuild', '--target=25.9.8', '--arch=x64', '--dist-url=https://electronjs.org/headers']);
run('npx', ['electron-builder', '--win', '--x64']);
