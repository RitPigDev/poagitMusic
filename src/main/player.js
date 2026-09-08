'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { app } = require('electron');

const VLC_STATE = {
  NOTHING: 0,
  OPENING: 1,
  PLAYING: 2,
  PAUSED: 3,
  STOPPED: 4,
  STOPPING: 5,
  ERROR: 6
};

class PlayerController {
  constructor(store, sendState) {
    this.store = store;
    this.sendState = sendState;
    this.bridge = null;
    this.vlcInfo = { ready: false, version: '', library: '', error: '' };
    this.current = null;
    this.queue = [];
    this.queueIndex = -1;
    this.lastState = VLC_STATE.NOTHING;
    this.lastTime = 0;
    this.lastLength = 0;
    this.manualStop = false;
    this.pendingOutputDevice = store.state.prefs.outputDevice || '';
    this.poller = null;
    this.initialize();
  }

  bridgePath() {
    const candidates = [
      path.join(app.getAppPath(), 'build', 'Release', 'poagit_vlc.node'),
      process.resourcesPath ? path.join(process.resourcesPath, 'app.asar.unpacked', 'build', 'Release', 'poagit_vlc.node') : null,
      path.join(__dirname, '..', '..', 'build', 'Release', 'poagit_vlc.node')
    ].filter(Boolean);
    return candidates.find(fs.existsSync) || candidates[0];
  }

  runtimeCandidates() {
    if (process.env.POAGIT_VLC_PATH) return [process.env.POAGIT_VLC_PATH];
    const arch = process.platform === 'darwin' ? (process.arch === 'arm64' ? 'arm64' : 'x64') : process.arch;
    const bundled = app.isPackaged
      ? path.join(process.resourcesPath, 'vlc', `${process.platform}-${arch}`)
      : path.join(app.getAppPath(), 'vendor', 'vlc-runtime', `${process.platform}-${arch}`);
    const candidates = [bundled];
    // Development convenience only. Packaged releases always carry their own
    // pinned VLC runtime and never depend on a system VLC installation.
    if (!app.isPackaged && process.platform === 'darwin') {
      candidates.push('/Applications/VLC.app/Contents/Frameworks');
      candidates.push('/Applications/VLC.app/Contents/MacOS/lib');
    } else if (!app.isPackaged && process.platform === 'win32') {
      candidates.push(path.join(process.env.ProgramFiles || 'C:\\Program Files', 'VideoLAN', 'VLC'));
    }
    return candidates;
  }

  resolveRuntimePath() {
    for (const runtime of this.runtimeCandidates()) {
      const libraryCandidates = process.platform === 'darwin'
        ? [path.join(runtime, 'libvlc.dylib'), path.join(runtime, 'lib', 'libvlc.dylib')]
        : process.platform === 'win32'
          ? [path.join(runtime, 'libvlc.dll'), path.join(runtime, 'bin', 'libvlc.dll')]
          : [path.join(runtime, 'libvlc.so'), path.join(runtime, 'lib', 'libvlc.so'), path.join(runtime, 'lib', 'libvlc.so.12')];
      if (libraryCandidates.some(fs.existsSync)) return runtime;
    }
    return this.runtimeCandidates()[0];
  }

  initialize() {
    try {
      const runtime = this.resolveRuntimePath();
      const libraryCandidates = process.platform === 'darwin'
        ? [path.join(runtime, 'libvlc.dylib'), path.join(runtime, 'lib', 'libvlc.dylib')]
        : process.platform === 'win32'
          ? [path.join(runtime, 'libvlc.dll'), path.join(runtime, 'bin', 'libvlc.dll')]
          : [path.join(runtime, 'libvlc.so'), path.join(runtime, 'lib', 'libvlc.so'), path.join(runtime, 'lib', 'libvlc.so.12')];
      if (!libraryCandidates.some(fs.existsSync)) {
        const hint = !app.isPackaged && (process.platform === 'darwin' || process.platform === 'win32')
          ? ' Running npm start normally downloads the pinned VideoLAN runtime automatically; run npm run prepare:vlc to retry it.'
          : '';
        throw new Error(`VLC runtime is missing from ${runtime}.${hint}`);
      }
      const pluginCandidates = [
        path.join(runtime, 'plugins'),
        path.join(runtime, 'lib', 'vlc', 'plugins'),
        path.join(runtime, 'Frameworks', 'plugins')
      ];
      const pluginPath = pluginCandidates.find(fs.existsSync);
      if (!pluginPath) throw new Error(`VLC plugin directory is missing from ${runtime}.`);
      process.env.VLC_PLUGIN_PATH = pluginPath;
      this.bridge = require(this.bridgePath());
      if (!this.bridge.init(runtime)) throw new Error(this.bridge.lastError?.() || `Unable to initialize VLC from ${runtime}`);
      this.vlcInfo = this.bridge.runtimeInfo();
      if (this.vlcInfo.ready) {
        const prefs = this.store.state.prefs;
        this.bridge.setVolume(prefs.volume ?? 85);
        this.bridge.setMuted(Boolean(prefs.muted));
        this.applyEqualizer(prefs.eq);
      }
    } catch (error) {
      this.vlcInfo = { ready: false, version: '', library: '', error: error.message };
      console.error('[player] VLC initialization:', error);
    }
    this.poller = setInterval(() => this.poll(), 250);
  }

  ensureReady() {
    if (!this.bridge || !this.vlcInfo.ready) throw new Error(this.vlcInfo.error || 'VLC runtime is not ready');
  }

  serialize() {
    const engine = this.bridge && this.vlcInfo.ready ? this.bridge.state() : { ready: false };
    return {
      ...engine,
      vlc: this.vlcInfo,
      current: this.current,
      queue: this.queue.map(id => this.store.state.tracks[id]).filter(Boolean),
      queueIndex: this.queueIndex,
      shuffle: Boolean(this.store.state.prefs.shuffle),
      repeat: this.store.state.prefs.repeat || 'off'
    };
  }

  poll() {
    if (!this.bridge || !this.vlcInfo.ready) return;
    let state;
    try { state = this.bridge.state(); }
    catch { return; }
    const ended = this.current?.type === 'track' && !this.manualStop &&
      (this.lastState === VLC_STATE.PLAYING || this.lastState === VLC_STATE.STOPPING) &&
      (state.state === VLC_STATE.STOPPED || state.state === VLC_STATE.NOTHING) &&
      this.lastLength > 0 && this.lastTime >= Math.max(0, this.lastLength - 1.25);

    if (state.playing && this.pendingOutputDevice) {
      try {
        if (this.bridge.setDevice(this.pendingOutputDevice)) this.pendingOutputDevice = '';
      } catch {}
    }
    this.lastState = state.state;
    if (state.time > 0) this.lastTime = state.time;
    if (state.length > 0) this.lastLength = state.length;
    this.sendState?.(this.serialize());
    if (ended) this.next(true).catch(console.warn);
  }

  async playTrack(trackId, queueIds) {
    this.ensureReady();
    const track = this.store.state.tracks[trackId];
    if (!track) throw new Error('Track not found');
    const queue = Array.isArray(queueIds) && queueIds.length ? queueIds.filter(id => this.store.state.tracks[id]) : [trackId];
    this.queue = queue.includes(trackId) ? queue : [trackId, ...queue];
    this.queueIndex = this.queue.indexOf(trackId);
    this.current = { type: 'track', id: track.id, ...track };
    this.manualStop = false;
    this.lastTime = 0;
    this.lastLength = track.duration || 0;
    if (!this.bridge.load(track.path, false)) throw new Error(this.bridge.lastError());
    if (!this.bridge.play()) throw new Error(this.bridge.lastError());
    this.store.touchRecent(trackId);
    this.sendState?.(this.serialize());
    return this.serialize();
  }

  async playRadio(station) {
    this.ensureReady();
    if (!station?.url || !/^https?:\/\//i.test(station.url)) throw new Error('Station URL is invalid');
    this.queue = [];
    this.queueIndex = -1;
    this.current = { type: 'radio', ...station };
    this.manualStop = false;
    this.lastTime = 0;
    this.lastLength = 0;
    if (!this.bridge.load(station.url, true)) throw new Error(this.bridge.lastError());
    if (!this.bridge.play()) throw new Error(this.bridge.lastError());
    this.sendState?.(this.serialize());
    return this.serialize();
  }

  toggle() {
    this.ensureReady();
    const state = this.bridge.state();
    if (!this.current) return this.serialize();
    if (state.playing) this.bridge.setPaused(true);
    else if (state.state === VLC_STATE.PAUSED) this.bridge.setPaused(false);
    else this.bridge.play();
    return this.serialize();
  }

  pause(paused = true) {
    this.ensureReady();
    this.bridge.setPaused(Boolean(paused));
    return this.serialize();
  }

  stop() {
    this.ensureReady();
    this.manualStop = true;
    this.bridge.stop();
    return this.serialize();
  }

  seek(seconds) {
    this.ensureReady();
    this.bridge.seek(Number(seconds) || 0);
    return this.serialize();
  }

  async next(fromEnded = false) {
    if (!this.queue.length || this.current?.type !== 'track') return this.serialize();
    const repeat = this.store.state.prefs.repeat;
    if (repeat === 'one' && fromEnded) return this.playTrack(this.queue[this.queueIndex], this.queue);
    let nextIndex;
    if (this.store.state.prefs.shuffle && this.queue.length > 1) {
      do { nextIndex = Math.floor(Math.random() * this.queue.length); } while (nextIndex === this.queueIndex);
    } else {
      nextIndex = this.queueIndex + 1;
      if (nextIndex >= this.queue.length) {
        if (repeat === 'all') nextIndex = 0;
        else { this.manualStop = true; return this.serialize(); }
      }
    }
    return this.playTrack(this.queue[nextIndex], this.queue);
  }

  async previous() {
    if (!this.queue.length || this.current?.type !== 'track') return this.serialize();
    const state = this.bridge.state();
    if (state.time > 4) return this.seek(0);
    let prev = this.queueIndex - 1;
    if (prev < 0) prev = this.store.state.prefs.repeat === 'all' ? this.queue.length - 1 : 0;
    return this.playTrack(this.queue[prev], this.queue);
  }

  setVolume(volume) {
    this.ensureReady();
    const value = Math.max(0, Math.min(125, Math.round(Number(volume) || 0)));
    this.bridge.setVolume(value);
    this.store.setPrefs({ volume: value });
    return this.serialize();
  }

  setMuted(muted) {
    this.ensureReady();
    this.bridge.setMuted(Boolean(muted));
    this.store.setPrefs({ muted: Boolean(muted) });
    return this.serialize();
  }

  setShuffle(value) {
    this.store.setPrefs({ shuffle: Boolean(value) });
    return this.serialize();
  }

  setRepeat(value) {
    if (!['off', 'all', 'one'].includes(value)) throw new Error('Invalid repeat mode');
    this.store.setPrefs({ repeat: value });
    return this.serialize();
  }

  devices() {
    this.ensureReady();
    return this.bridge.devices();
  }

  setDevice(id) {
    this.ensureReady();
    const deviceId = String(id || '');
    if (!deviceId) {
      const before = this.bridge.state();
      const current = this.current ? { ...this.current } : null;
      if (!this.bridge.resetPlayer()) throw new Error(this.bridge.lastError() || 'VLC could not reset the audio output');
      const prefs = this.store.state.prefs;
      this.bridge.setVolume(prefs.volume ?? 85);
      this.bridge.setMuted(Boolean(prefs.muted));
      this.applyEqualizer(prefs.eq);
      this.store.setPrefs({ outputDevice: '' });
      this.pendingOutputDevice = '';
      if (current) {
        const source = current.type === 'radio' ? current.url : current.path;
        if (source && this.bridge.load(source, current.type === 'radio')) {
          if (before.playing || before.state === VLC_STATE.PAUSED) {
            this.bridge.play();
            if (current.type === 'track' && before.time > 0) this.bridge.seek(before.time);
            if (before.state === VLC_STATE.PAUSED) this.bridge.setPaused(true);
          }
        }
      }
      return true;
    }
    this.store.setPrefs({ outputDevice: deviceId });
    this.pendingOutputDevice = deviceId;
    const currentState = this.bridge.state();
    if (currentState.playing && this.bridge.setDevice(deviceId)) this.pendingOutputDevice = '';
    return true;
  }

  equalizerBands() {
    this.ensureReady();
    return this.bridge.equalizerBands();
  }

  applyEqualizer(eq = {}) {
    if (!this.bridge || !this.vlcInfo.ready) return false;
    const enabled = Boolean(eq.enabled);
    const gains = Array.isArray(eq.gains) ? eq.gains.map(Number) : [];
    const preamp = Number(eq.preamp) || 0;
    return this.bridge.setEqualizer(enabled, gains, preamp);
  }

  setEqualizer(eq) {
    this.ensureReady();
    const clean = {
      enabled: Boolean(eq?.enabled),
      preamp: Math.max(-20, Math.min(20, Number(eq?.preamp) || 0)),
      gains: Array.isArray(eq?.gains) ? eq.gains.map(v => Math.max(-20, Math.min(20, Number(v) || 0))) : []
    };
    this.applyEqualizer(clean);
    this.store.setPrefs({ eq: clean });
    return clean;
  }

  destroy() {
    clearInterval(this.poller);
    try { this.bridge?.shutdown(); } catch {}
  }
}

module.exports = { PlayerController };
