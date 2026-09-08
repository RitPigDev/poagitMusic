'use strict';

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const https = require('node:https');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const RUNTIME_ROOT = path.join(ROOT, 'vendor', 'vlc-runtime');
const VLC_COMMIT = fs.readFileSync(path.join(ROOT, 'third_party', 'vlc-headers', 'VLC_COMMIT'), 'utf8').trim();
const SHORT_COMMIT = VLC_COMMIT.slice(0, 8);

// VideoLAN-produced VLC 4 nightlies. All three are built from the same commit.
const ARTIFACTS = {
  'darwin-x64': {
    url: 'https://artifacts.videolan.org/vlc/nightly-macos-x86_64/20260828-0414/vlc-macos-sdk-4.0.0-dev-intel64-0c6cfc30.tar.gz',
    kind: 'mac-sdk'
  },
  'darwin-arm64': {
    url: 'https://artifacts.videolan.org/vlc/nightly-macos-arm64/20260828-0412/vlc-macos-sdk-4.0.0-dev-arm64-0c6cfc30.tar.gz',
    kind: 'mac-sdk'
  },
  'win32-x64': {
    url: 'https://artifacts.videolan.org/vlc/nightly-win64/20260828-0429/vlc-4.0.0-dev-win64-0c6cfc30.zip',
    kind: 'windows-zip'
  }
};

function log(message) { console.log(`[VLC] ${message}`); }
function fail(message) { throw new Error(message); }

function currentTarget() {
  if (process.platform === 'darwin') {
    if (process.arch === 'arm64') return 'darwin-arm64';
    if (process.arch === 'x64') return 'darwin-x64';
  }
  if (process.platform === 'win32' && process.arch === 'x64') return 'win32-x64';
  return null;
}

function requiredPaths(target, runtime) {
  if (target.startsWith('darwin-')) {
    return [path.join(runtime, 'libvlc.dylib'), path.join(runtime, 'libvlccore.dylib'), path.join(runtime, 'plugins')];
  }
  return [path.join(runtime, 'libvlc.dll'), path.join(runtime, 'libvlccore.dll'), path.join(runtime, 'plugins')];
}

function runtimeReady(target) {
  const runtime = path.join(RUNTIME_ROOT, target);
  const marker = path.join(runtime, '.poagit-vlc-runtime.json');
  if (!requiredPaths(target, runtime).every(p => fs.existsSync(p))) return false;
  try {
    const meta = JSON.parse(fs.readFileSync(marker, 'utf8'));
    return meta.vlcCommit === VLC_COMMIT;
  } catch {
    return false;
  }
}

function request(url, onResponse, redirects = 0) {
  if (redirects > 8) return Promise.reject(new Error(`Too many redirects while downloading ${url}`));
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': 'poagitMusic-VLC-runtime/3.0' } }, res => {
      const code = res.statusCode || 0;
      if ([301, 302, 303, 307, 308].includes(code) && res.headers.location) {
        res.resume();
        const next = new URL(res.headers.location, url).href;
        resolve(request(next, onResponse, redirects + 1));
        return;
      }
      if (code < 200 || code >= 300) {
        res.resume();
        reject(new Error(`HTTP ${code} downloading ${url}`));
        return;
      }
      Promise.resolve(onResponse(res)).then(resolve, reject);
    });
    req.setTimeout(30000, () => req.destroy(new Error(`Timed out downloading ${url}`)));
    req.on('error', reject);
  });
}

async function downloadText(url) {
  return request(url, async res => {
    const chunks = [];
    for await (const chunk of res) chunks.push(chunk);
    return Buffer.concat(chunks).toString('utf8');
  });
}

async function downloadFile(url, destination) {
  await fsp.mkdir(path.dirname(destination), { recursive: true });
  await request(url, res => new Promise((resolve, reject) => {
    const out = fs.createWriteStream(destination);
    res.pipe(out);
    out.on('finish', () => out.close(resolve));
    out.on('error', reject);
    res.on('error', reject);
  }));
}

async function sha512(file) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha512');
    const input = fs.createReadStream(file);
    input.on('data', chunk => hash.update(chunk));
    input.on('end', () => resolve(hash.digest('hex')));
    input.on('error', reject);
  });
}

async function verifyVideoLanChecksum(artifactUrl, archive) {
  const checksumUrl = new URL('SHA512SUM', artifactUrl).href;
  const sums = await downloadText(checksumUrl);
  const name = path.basename(new URL(artifactUrl).pathname);
  const line = sums.split(/\r?\n/).find(l => l.trim().endsWith(name));
  if (!line) fail(`VideoLAN SHA512SUM does not contain ${name}`);
  const expected = line.trim().split(/\s+/)[0].toLowerCase();
  const actual = (await sha512(archive)).toLowerCase();
  if (actual !== expected) fail(`Checksum mismatch for ${name}\nexpected ${expected}\nactual   ${actual}`);
  log(`Verified SHA-512 for ${name}`);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options });
  if (result.status !== 0) fail(`${command} failed with exit code ${result.status ?? 'unknown'}`);
}

function walk(root, predicate) {
  const stack = [root];
  while (stack.length) {
    const current = stack.pop();
    let entries;
    try { entries = fs.readdirSync(current, { withFileTypes: true }); } catch { continue; }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (predicate(full, entry)) return full;
      if (entry.isDirectory()) stack.push(full);
    }
  }
  return null;
}

async function copyDereferenced(source, destination) {
  await fsp.cp(source, destination, { recursive: true, force: true, dereference: true });
}

function addRpathIfMissing(file, rpath) {
  if (process.platform !== 'darwin') return;
  const check = spawnSync('otool', ['-l', file], { encoding: 'utf8' });
  if (check.status !== 0) fail(`otool failed for ${file}`);
  if (check.stdout.includes(`path ${rpath} `)) return;
  run('chmod', ['u+w', file]);
  run('install_name_tool', ['-add_rpath', rpath, file]);
}

async function prepareMacSdk(extractRoot, runtime) {
  const libvlc = walk(extractRoot, (p, e) => !e.isDirectory() && e.name === 'libvlc.dylib');
  if (!libvlc) fail('The VideoLAN macOS SDK did not contain libvlc.dylib');
  const libDir = path.dirname(libvlc);
  const core = path.join(libDir, 'libvlccore.dylib');
  if (!fs.existsSync(core)) fail(`The VideoLAN macOS SDK did not contain ${core}`);

  // Copy every runtime dylib, not only libvlc/core: VLC plugins can depend on
  // contrib dylibs that live beside libvlc in the SDK.
  for (const entry of fs.readdirSync(libDir, { withFileTypes: true })) {
    if ((entry.isFile() || entry.isSymbolicLink()) && entry.name.endsWith('.dylib')) {
      await copyDereferenced(path.join(libDir, entry.name), path.join(runtime, entry.name));
    }
  }

  const pluginCandidates = [path.join(libDir, 'vlc', 'plugins'), path.join(libDir, 'plugins')];
  const plugins = pluginCandidates.find(fs.existsSync) || walk(libDir, (p, e) => e.isDirectory() && e.name === 'plugins');
  if (!plugins) fail('The VideoLAN macOS SDK did not contain the VLC plugins directory');
  await copyDereferenced(plugins, path.join(runtime, 'plugins'));

  // poagitMusic supplies its own Electron UI. VLC's macOS GUI plug-in depends
  // on Sparkle.framework and is neither needed nor desirable in an embedded
  // libVLC runtime, so omit the whole GUI plug-in group.
  await fsp.rm(path.join(runtime, 'plugins', 'gui'), { recursive: true, force: true });

  // The SDK cache describes the original dylib mtimes/metadata. We add rpaths
  // below, which intentionally modifies the plug-ins and makes that cache stale.
  // Removing it lets libVLC scan the prepared tree instead of printing hundreds
  // of misleading "stale plugins cache" errors.
  await fsp.rm(path.join(runtime, 'plugins', 'plugins.dat'), { force: true });

  // Preserve optional data files used by some modules when available.
  const usrDir = path.dirname(libDir);
  const share = path.join(usrDir, 'share');
  if (fs.existsSync(share)) await copyDereferenced(share, path.join(runtime, 'share'));

  for (const name of fs.readdirSync(runtime)) {
    const file = path.join(runtime, name);
    if (name.endsWith('.dylib') && fs.statSync(file).isFile()) addRpathIfMissing(file, '@loader_path');
  }
  const pluginFiles = [];
  const stack = [path.join(runtime, 'plugins')];
  while (stack.length) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.name.endsWith('.dylib')) pluginFiles.push(full);
    }
  }
  for (const plugin of pluginFiles) addRpathIfMissing(plugin, '@loader_path/..');
}

async function prepareWindowsZip(extractRoot, runtime) {
  const libvlc = walk(extractRoot, (p, e) => !e.isDirectory() && e.name.toLowerCase() === 'libvlc.dll');
  if (!libvlc) fail('The VideoLAN Windows archive did not contain libvlc.dll');
  const sourceRoot = path.dirname(libvlc);
  if (!fs.existsSync(path.join(sourceRoot, 'libvlccore.dll'))) fail('The VideoLAN Windows archive did not contain libvlccore.dll');
  if (!fs.existsSync(path.join(sourceRoot, 'plugins'))) fail('The VideoLAN Windows archive did not contain plugins/');
  await copyDereferenced(sourceRoot, runtime);
}

async function extractArtifact(target, artifact, archive, tempDir, runtime) {
  const extractRoot = path.join(tempDir, 'extract');
  await fsp.mkdir(extractRoot, { recursive: true });
  if (artifact.kind === 'mac-sdk') {
    run('tar', ['-xzf', archive, '-C', extractRoot]);
    await prepareMacSdk(extractRoot, runtime);
  } else if (artifact.kind === 'windows-zip') {
    if (process.platform === 'win32') {
      run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Expand-Archive -LiteralPath '${archive.replaceAll("'", "''")}' -DestinationPath '${extractRoot.replaceAll("'", "''")}' -Force`]);
    } else {
      run('unzip', ['-q', archive, '-d', extractRoot]);
    }
    await prepareWindowsZip(extractRoot, runtime);
  }
}

async function prepare(target, force = false) {
  const artifact = ARTIFACTS[target];
  if (!artifact) fail(`No bundled VLC artifact is defined for ${target}`);
  const runtime = path.join(RUNTIME_ROOT, target);
  if (!force && runtimeReady(target)) {
    log(`${target} runtime already prepared (${SHORT_COMMIT})`);
    return;
  }

  const tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), `poagit-vlc-${target}-`));
  const archive = path.join(tempDir, path.basename(new URL(artifact.url).pathname));
  try {
    log(`Downloading VideoLAN VLC ${SHORT_COMMIT} for ${target}`);
    await downloadFile(artifact.url, archive);
    await verifyVideoLanChecksum(artifact.url, archive);
    await fsp.rm(runtime, { recursive: true, force: true });
    await fsp.mkdir(runtime, { recursive: true });
    await extractArtifact(target, artifact, archive, tempDir, runtime);
    for (const required of requiredPaths(target, runtime)) {
      if (!fs.existsSync(required)) fail(`Prepared runtime is missing ${required}`);
    }
    await fsp.writeFile(path.join(runtime, '.poagit-vlc-runtime.json'), JSON.stringify({
      vlcCommit: VLC_COMMIT,
      artifact: artifact.url,
      preparedAt: new Date().toISOString()
    }, null, 2));
    log(`${target} runtime is ready at ${runtime}`);
  } catch (error) {
    await fsp.rm(runtime, { recursive: true, force: true }).catch(() => {});
    throw error;
  } finally {
    await fsp.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const force = args.has('--force');
  let targets;
  if (args.has('--all')) targets = Object.keys(ARTIFACTS);
  else if (args.has('--all-mac')) targets = ['darwin-arm64', 'darwin-x64'];
  else {
    const target = currentTarget();
    if (!target) {
      log(`No prebuilt runtime is required for development on ${process.platform}/${process.arch}.`);
      return;
    }
    targets = [target];
  }
  for (const target of targets) await prepare(target, force);
}

main().catch(error => {
  console.error(`\n[VLC] ${error.message}`);
  console.error('[VLC] poagitMusic release builds bundle VLC; this preparation step is only for source/development builds.');
  process.exit(1);
});
