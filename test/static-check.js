'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const files = [
  'src/main/index.js','src/main/store.js','src/main/library.js','src/main/player.js','src/main/radio.js','src/main/y2-sync.js',
  'src/preload/index.js','src/renderer/index.html','src/renderer/styles.css','src/renderer/app.js','native/bridge.cpp','binding.gyp',
  'scripts/prepare-vlc.js','scripts/build-native-current.js','scripts/build-windows.js'
];
for (const file of files) assert(fs.existsSync(path.join(root,file)), `missing ${file}`);
for (const file of files.filter(f=>f.endsWith('.js'))) {
  const r=spawnSync(process.execPath,['--check',path.join(root,file)],{encoding:'utf8'});
  assert.strictEqual(r.status,0,`${file} syntax error: ${r.stderr}`);
}
const html=fs.readFileSync(path.join(root,'src/renderer/index.html'),'utf8');
const renderer=fs.readFileSync(path.join(root,'src/renderer/app.js'),'utf8');
const main=fs.readFileSync(path.join(root,'src/main/index.js'),'utf8');
assert(!/<audio\b/i.test(html+renderer),'renderer must not use HTMLAudioElement');
assert(!/coming soon|placeholder feature/i.test(html+renderer),'no placeholder/coming-soon feature text');
assert(main.includes("nodeIntegration: false") && main.includes("contextIsolation: true") && main.includes("sandbox: true"),'secure BrowserWindow flags required');
const preload=fs.readFileSync(path.join(root,'src/preload/index.js'),'utf8');
const invoked=[...preload.matchAll(/invoke\('([^']+)'/g)].map(m=>m[1]);
for(const channel of new Set(invoked)) assert(main.includes(`ipcMain.handle('${channel}'`),`IPC channel not handled: ${channel}`);
const packageJson=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
const pin=fs.readFileSync(path.join(root,'third_party/vlc-headers/VLC_COMMIT'),'utf8').trim();
const prepare=fs.readFileSync(path.join(root,'scripts/prepare-vlc.js'),'utf8');
assert.strictEqual(pin,'0c6cfc30326e49edbcc284671745690177d5834a','unexpected VLC pin');
assert(prepare.includes('0c6cfc30') && prepare.includes('SHA512SUM'),'runtime preparation must pin and verify VideoLAN artifacts');
assert(packageJson.build.mac.extraResources.some(r=>r.to==='vlc/darwin-arm64'),'mac arm64 VLC runtime must be packaged');
assert(packageJson.build.mac.extraResources.some(r=>r.to==='vlc/darwin-x64'),'mac x64 VLC runtime must be packaged');
assert(packageJson.build.win.extraResources.some(r=>r.to==='vlc/win32-x64'),'Windows VLC runtime must be packaged');
console.log(`static checks passed (${files.length} required files, ${new Set(invoked).size} IPC channels)`);
