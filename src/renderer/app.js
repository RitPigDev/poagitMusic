'use strict';

const ICONS = {
  home: '<path d="M3 11.5 12 4l9 7.5v8a1.5 1.5 0 0 1-1.5 1.5h-5v-6h-5v6h-5A1.5 1.5 0 0 1 3 19.5z"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  album: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3v3M21 12h-3"/>',
  artist: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  radio: '<circle cx="12" cy="12" r="2"/><path d="M8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7M5.7 18.3a9 9 0 0 1 0-12.6M18.3 5.7a9 9 0 0 1 0 12.6"/>',
  device: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><circle cx="12" cy="18" r="1" fill="currentColor" stroke="none"/><path d="M9 6h6"/>',
  sync: '<path d="M20 7h-5V2"/><path d="M20 7a8 8 0 0 0-14-2M4 17h5v5"/><path d="M4 17a8 8 0 0 0 14 2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V21h-4v-.08A1.7 1.7 0 0 0 9 19.37a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.63 15 1.7 1.7 0 0 0 3.08 14H3v-4h.08A1.7 1.7 0 0 0 4.63 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.63 1.7 1.7 0 0 0 10 3.08V3h4v.08A1.7 1.7 0 0 0 15 4.63a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.37 9 1.7 1.7 0 0 0 20.92 10H21v4h-.08A1.7 1.7 0 0 0 19.4 15z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  playlist: '<path d="M4 6h10M4 11h10M4 16h7"/><path d="M17 14v7"/><path d="m14 18 3 3 3-3"/>',
  play: '<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="7" y="5" width="3.5" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="13.5" y="5" width="3.5" height="14" rx="1" fill="currentColor" stroke="none"/>',
  previous: '<path d="M6 5v14M18 6l-9 6 9 6z"/>',
  next: '<path d="M18 5v14M6 6l9 6-9 6z"/>',
  shuffle: '<path d="M4 7h3c4 0 6 10 10 10h3M17 4l3 3-3 3M4 17h3c1.6 0 2.8-1.5 4-3.4M17 14l3 3-3 3"/>',
  repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3"/><path d="M1 14h6M9 8h6M17 16h6"/>',
  queue: '<path d="M4 6h12M4 11h12M4 16h8"/><path d="m16 15 5 3-5 3z"/>',
  volume: '<path d="M5 9H2v6h3l5 4V5z"/><path d="M14 9a4 4 0 0 1 0 6M17 6a8 8 0 0 1 0 12"/>',
  mute: '<path d="M5 9H2v6h3l5 4V5z"/><path d="m15 9 6 6M21 9l-6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  more: '<circle cx="5" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="19" cy="12" r="1" fill="currentColor"/>',
  folder: '<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5"/>',
  refresh: '<path d="M20 6v5h-5"/><path d="M19 11a7 7 0 1 0 1 5"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6"/>',
  edit: '<path d="m4 20 4-1 11-11-3-3L5 16zM14 7l3 3"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3" cy="6" r="1" fill="currentColor"/><circle cx="3" cy="12" r="1" fill="currentColor"/><circle cx="3" cy="18" r="1" fill="currentColor"/>'
};

function svg(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.music}</svg>`;
}
function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(el => { const name = el.dataset.icon; el.innerHTML = svg(name); });
  root.querySelectorAll('[data-icon-button]').forEach(el => { const name = el.dataset.iconButton; el.innerHTML = svg(name); });
}

const qs = (sel, root = document) => root.querySelector(sel);
const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = value => String(value ?? '').replace(/[&<>'"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[ch]));
const attr = esc;
const formatTime = seconds => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  return h ? `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}` : `${m}:${String(s).padStart(2,'0')}`;
};
const formatCount = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
const formatBitrate = b => b ? `${Math.round(b / 1000)} kbps` : '—';
const formatSampleRate = r => r ? `${(r / 1000).toFixed(r % 1000 ? 1 : 0)} kHz` : '—';
const formatBytes = bytes => {
  const n = Number(bytes || 0);
  if (!n) return '0 B';
  const units = ['B','KB','MB','GB','TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  const value = n / (1024 ** i);
  return `${value.toFixed(i >= 3 ? 1 : value >= 100 ? 0 : 1)} ${units[i]}`;
};

const state = {
  library: { folders: [], tracks: [], playlists: [], recent: [], prefs: {} },
  player: { ready: false, current: null, queue: [], queueIndex: -1, vlc: { ready: false, error: '' }, shuffle: false, repeat: 'off' },
  platform: '', version: '', view: 'home', viewArg: null, search: '', sort: { key: 'title', dir: 1 },
  radio: { initialized: false, loading: false, query: '', stations: [], error: '' },
  device: null,
  drawer: null, eqBands: [], seekDragging: false
};

function trackMap() { return new Map(state.library.tracks.map(t => [t.id, t])); }
function currentTrackId() { return state.player.current?.type === 'track' ? state.player.current.id : null; }
function artwork(track, className = 'row-art') {
  const url = track?.artworkUrl || track?.favicon || '';
  return `<div class="${className}">${url ? `<img src="${attr(url)}" alt="">` : svg(track?.type === 'radio' ? 'radio' : 'music')}</div>`;
}

function toast(message, type = '') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = String(message);
  qs('#toast-stack').appendChild(el);
  setTimeout(() => el.remove(), 2900);
}

async function safe(action, fallbackMessage = 'Something went wrong') {
  try { return await action(); }
  catch (error) { console.error(error); toast(error?.message || fallbackMessage, 'error'); return null; }
}

function applyTheme(theme = state.library.prefs?.theme || 'dark') {
  const light = theme === 'light' || (theme === 'system' && matchMedia('(prefers-color-scheme: light)').matches);
  document.body.classList.toggle('theme-light', light);
}

function navigate(view, arg = null) {
  state.view = view;
  state.viewArg = arg;
  qsa('.nav-item, .playlist-link').forEach(el => el.classList.remove('active'));
  const nav = qs(`.nav-item[data-view="${view}"]`);
  if (nav) nav.classList.add('active');
  if (view === 'playlist' && arg) qs(`.playlist-link[data-playlist-id="${CSS.escape(arg)}"]`)?.classList.add('active');
  renderView();
  qs('#main').scrollTop = 0;
}

function renderSidebar() {
  qs('#songs-count').textContent = state.library.tracks.length.toLocaleString();
  const deviceSlot = qs('#device-nav-slot');
  if (state.device) {
    deviceSlot.innerHTML = `<div class="device-nav-divider"></div><button class="nav-item device-nav-item ${state.view === 'device' ? 'active' : ''}" data-view="device"><span data-icon="device">${svg('device')}</span><span>Innioasis Y2</span><span class="device-connected-dot" title="Connected"></span></button>`;
    qs('[data-view="device"]', deviceSlot)?.addEventListener('click', () => navigate('device'));
  } else {
    deviceSlot.innerHTML = '';
  }
  const wrap = qs('#playlist-nav');
  wrap.innerHTML = state.library.playlists.map(p => `
    <button class="playlist-link ${state.view === 'playlist' && state.viewArg === p.id ? 'active' : ''}" data-playlist-id="${attr(p.id)}">
      <span>${svg('playlist')}</span><span>${esc(p.name)}</span>
    </button>`).join('');
  wrap.querySelectorAll('.playlist-link').forEach(btn => btn.addEventListener('click', () => navigate('playlist', btn.dataset.playlistId)));
}

function getFilteredTracks(input = state.library.tracks) {
  let tracks = [...input];
  const query = state.search.trim().toLowerCase();
  if (query) tracks = tracks.filter(t => [t.title,t.artist,t.album,t.albumArtist,t.genre,String(t.year || ''),t.codec].some(v => String(v || '').toLowerCase().includes(query)));
  const { key, dir } = state.sort;
  tracks.sort((a,b) => {
    const av = a[key] ?? '', bv = b[key] ?? '';
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
    return String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' }) * dir;
  });
  return tracks;
}

function renderTrackTable(tracks, { playlistId = null } = {}) {
  if (!tracks.length) return `<div class="empty-state"><div class="empty-icon">${svg('music')}</div><h2>No matching songs</h2><p>Try a different search, or add music to your library.</p><button class="primary-button" data-action="add-music">${svg('plus')} Add Music</button></div>`;
  return `<div class="table-shell"><table class="track-table">
    <colgroup><col style="width:48px"><col><col style="width:18%"><col style="width:21%"><col style="width:74px"><col style="width:44px"></colgroup>
    <thead><tr>
      <th class="track-number">#</th>
      <th class="sortable" data-sort="title">Title</th>
      <th class="sortable" data-sort="artist">Artist</th>
      <th class="sortable" data-sort="album">Album</th>
      <th class="sortable" data-sort="duration">Time</th>
      <th></th>
    </tr></thead>
    <tbody>${tracks.map((t,i) => `<tr class="track-row ${currentTrackId() === t.id ? 'playing' : ''}" data-track-id="${attr(t.id)}" data-playlist-id="${attr(playlistId || '')}">
      <td class="track-number">${currentTrackId() === t.id && state.player.playing ? svg('pause') : i + 1}</td>
      <td><div class="track-main">${artwork(t)}<div class="row-title-wrap"><div class="row-title">${esc(t.title)}</div><div class="row-subtitle">${esc(t.codec || '')}${t.year ? ` · ${t.year}` : ''}</div></div></div></td>
      <td>${esc(t.artist)}</td><td>${esc(t.album)}</td><td class="row-duration">${formatTime(t.duration)}</td>
      <td class="row-menu"><button class="tiny-icon track-menu-button" aria-label="Track options">${svg('more')}</button></td>
    </tr>`).join('')}</tbody>
  </table></div>`;
}

function bindTrackTable(tracks, playlistId = null) {
  const ids = tracks.map(t => t.id);
  qsa('.track-row').forEach(row => {
    row.addEventListener('dblclick', event => {
      if (event.target.closest('button')) return;
      safe(() => window.poagit.player.playTrack(row.dataset.trackId, ids));
    });
    row.addEventListener('contextmenu', event => { event.preventDefault(); showTrackMenu(event, row.dataset.trackId, playlistId); });
    row.querySelector('.track-menu-button')?.addEventListener('click', event => { event.stopPropagation(); showTrackMenu(event, row.dataset.trackId, playlistId); });
  });
  qsa('th[data-sort]').forEach(th => th.addEventListener('click', () => {
    const key = th.dataset.sort;
    state.sort = state.sort.key === key ? { key, dir: state.sort.dir * -1 } : { key, dir: 1 };
    renderView();
  }));
  qsa('[data-action="add-music"]').forEach(btn => btn.addEventListener('click', openAddMusicModal));
}

function renderHome() {
  const tracks = state.library.tracks;
  if (!tracks.length) return `<div class="page">
    <section class="hero"><div class="hero-copy"><div class="eyebrow">poagitMusic ${esc(state.version)}</div><h1>Your music. <span>Powered by VLC.</span></h1><p>Add a music folder and poagitMusic will index it in place, read its metadata and artwork, and keep the library updated as files change.</p><div class="hero-actions"><button class="primary-button" data-action="add-folder">${svg('folder')} Add Music Folder</button><button class="secondary-button" data-action="add-files">${svg('file')} Add Files</button></div></div><div class="hero-visual"><div class="hero-record"></div></div></section>
    <section class="section"><div class="empty-state"><div class="empty-icon">${svg('music')}</div><h2>Your library is empty</h2><p>Music stays in its original location. poagitMusic stores only its index, metadata, playlists, and settings.</p><button class="primary-button" data-action="add-folder">${svg('plus')} Choose a Folder</button></div></section>
  </div>`;

  const map = trackMap();
  const recent = state.library.recent.map(id => map.get(id)).filter(Boolean).slice(0,5);
  const added = [...tracks].sort((a,b) => b.addedAt - a.addedAt).slice(0,5);
  const albums = new Set(tracks.map(t => `${t.album}\0${t.albumArtist}`)).size;
  const artists = new Set(tracks.map(t => t.artist)).size;
  const totalSeconds = tracks.reduce((n,t) => n + (t.duration || 0), 0);
  const strip = (items, title) => items.length ? `<section class="section"><div class="section-title-row"><h2>${title}</h2><button class="text-button" data-nav="songs">See all</button></div><div class="track-strip">${items.map(t => `<button class="track-card" data-card-track="${attr(t.id)}">${artwork(t,'card-art')}<div class="card-title">${esc(t.title)}</div><div class="card-subtitle">${esc(t.artist)}</div></button>`).join('')}</div></section>` : '';
  return `<div class="page">
    <div class="page-header"><div><div class="eyebrow">Library</div><h1>Good listening.</h1><p>${formatCount(tracks.length,'song')} across ${formatCount(albums,'album')}.</p></div><div class="header-actions"><button class="secondary-button" data-action="rescan">${svg('refresh')} Rescan</button><button class="primary-button" data-action="add-music">${svg('plus')} Add Music</button></div></div>
    <div class="stat-grid"><div class="stat-card"><div class="stat-value">${tracks.length.toLocaleString()}</div><div class="stat-label">Songs</div></div><div class="stat-card"><div class="stat-value">${albums.toLocaleString()}</div><div class="stat-label">Albums</div></div><div class="stat-card"><div class="stat-value">${artists.toLocaleString()}</div><div class="stat-label">Artists</div></div><div class="stat-card"><div class="stat-value">${Math.round(totalSeconds/3600).toLocaleString()}h</div><div class="stat-label">Listening time</div></div></div>
    ${strip(recent, 'Recently played')}${strip(added, 'Recently added')}
  </div>`;
}

function bindHome() {
  qsa('[data-action="add-folder"]').forEach(btn => btn.addEventListener('click', () => safe(() => window.poagit.library.addFolders(), 'Could not add folder')));
  qsa('[data-action="add-files"]').forEach(btn => btn.addEventListener('click', () => safe(() => window.poagit.library.addFiles(), 'Could not add files')));
  qsa('[data-action="add-music"]').forEach(btn => btn.addEventListener('click', openAddMusicModal));
  qsa('[data-action="rescan"]').forEach(btn => btn.addEventListener('click', async () => { toast('Rescanning library…'); await safe(() => window.poagit.library.rescan()); toast('Library scan complete'); }));
  qsa('[data-nav]').forEach(btn => btn.addEventListener('click', () => navigate(btn.dataset.nav)));
  qsa('[data-card-track]').forEach(card => card.addEventListener('click', () => safe(() => window.poagit.player.playTrack(card.dataset.cardTrack, state.library.tracks.map(t => t.id)))));
}

function renderSongs() {
  const tracks = getFilteredTracks();
  return `<div class="page"><div class="page-header"><div><div class="eyebrow">Library</div><h1>Songs</h1><p>${formatCount(tracks.length,'song')}${state.search ? ` matching “${esc(state.search)}”` : ''}</p></div><div class="header-actions"><button class="secondary-button" data-action="rescan">${svg('refresh')} Rescan</button><button class="primary-button" data-action="add-music">${svg('plus')} Add Music</button></div></div>${renderTrackTable(tracks)}</div>`;
}

function groupAlbums(tracks = getFilteredTracks()) {
  const groups = new Map();
  for (const t of tracks) {
    const key = `${t.album}\0${t.albumArtist}`;
    if (!groups.has(key)) groups.set(key, { key, album: t.album, artist: t.albumArtist, artworkUrl: t.artworkUrl, year: t.year, tracks: [] });
    const g = groups.get(key); g.tracks.push(t); if (!g.artworkUrl && t.artworkUrl) g.artworkUrl = t.artworkUrl; if (!g.year && t.year) g.year = t.year;
  }
  return [...groups.values()].sort((a,b) => a.album.localeCompare(b.album, undefined, { sensitivity:'base' }));
}
function renderAlbums() {
  const albums = groupAlbums();
  if (!albums.length) return `<div class="page"><div class="page-header"><div><div class="eyebrow">Library</div><h1>Albums</h1></div></div><div class="empty-state"><div class="empty-icon">${svg('album')}</div><h2>No albums found</h2><p>Add music with album metadata, or change your search.</p><button class="primary-button" data-action="add-music">${svg('plus')} Add Music</button></div></div>`;
  return `<div class="page"><div class="page-header"><div><div class="eyebrow">Library</div><h1>Albums</h1><p>${formatCount(albums.length,'album')}</p></div></div><div class="album-grid">${albums.map((a,i) => `<button class="album-card" data-album-index="${i}"><div class="card-art">${a.artworkUrl ? `<img src="${attr(a.artworkUrl)}" alt="">` : svg('album')}<span class="card-play">${svg('play')}</span></div><div class="card-title">${esc(a.album)}</div><div class="card-subtitle">${esc(a.artist)}${a.year ? ` · ${a.year}` : ''}</div></button>`).join('')}</div></div>`;
}
function renderAlbumDetail(group) {
  if (!group) return renderAlbums();
  const tracks = [...group.tracks].sort((a,b) => (a.discNumber||0)-(b.discNumber||0) || (a.trackNumber||999)-(b.trackNumber||999) || a.title.localeCompare(b.title));
  return `<div class="page"><div class="page-header"><div><div class="eyebrow">Album</div><h1>${esc(group.album)}</h1><p>${esc(group.artist)} · ${formatCount(tracks.length,'song')}${group.year ? ` · ${group.year}` : ''}</p></div><div class="header-actions"><button class="primary-button" data-action="play-album">${svg('play')} Play</button></div></div>${renderTrackTable(tracks)}</div>`;
}

function groupArtists(tracks = getFilteredTracks()) {
  const groups = new Map();
  for (const t of tracks) {
    const key = t.artist || 'Unknown Artist';
    if (!groups.has(key)) groups.set(key, { artist: key, artworkUrl: t.artworkUrl, tracks: [], albums: new Set() });
    const g = groups.get(key); g.tracks.push(t); g.albums.add(t.album); if (!g.artworkUrl && t.artworkUrl) g.artworkUrl = t.artworkUrl;
  }
  return [...groups.values()].sort((a,b) => a.artist.localeCompare(b.artist, undefined, { sensitivity:'base' }));
}
function renderArtists() {
  const artists = groupArtists();
  if (!artists.length) return `<div class="page"><div class="page-header"><div><div class="eyebrow">Library</div><h1>Artists</h1></div></div><div class="empty-state"><div class="empty-icon">${svg('artist')}</div><h2>No artists found</h2><p>Add music with artist metadata, or change your search.</p><button class="primary-button" data-action="add-music">${svg('plus')} Add Music</button></div></div>`;
  return `<div class="page"><div class="page-header"><div><div class="eyebrow">Library</div><h1>Artists</h1><p>${formatCount(artists.length,'artist')}</p></div></div><div class="artist-grid">${artists.map((a,i) => `<button class="artist-card" data-artist-index="${i}"><div class="artist-avatar">${a.artworkUrl ? `<img src="${attr(a.artworkUrl)}" alt="">` : svg('artist')}</div><div><div class="artist-name">${esc(a.artist)}</div><div class="artist-count">${formatCount(a.albums.size,'album')} · ${formatCount(a.tracks.length,'song')}</div></div></button>`).join('')}</div></div>`;
}
function renderArtistDetail(group) {
  if (!group) return renderArtists();
  const tracks = [...group.tracks].sort((a,b) => a.album.localeCompare(b.album) || (a.trackNumber||999)-(b.trackNumber||999));
  return `<div class="page"><div class="page-header"><div><div class="eyebrow">Artist</div><h1>${esc(group.artist)}</h1><p>${formatCount(group.albums.size,'album')} · ${formatCount(tracks.length,'song')}</p></div><div class="header-actions"><button class="primary-button" data-action="play-artist">${svg('play')} Play</button></div></div>${renderTrackTable(tracks)}</div>`;
}

function renderPlaylist() {
  const playlist = state.library.playlists.find(p => p.id === state.viewArg);
  if (!playlist) return `<div class="page"><div class="empty-state"><h2>Playlist not found</h2></div></div>`;
  const map = trackMap();
  const tracks = playlist.trackIds.map(id => map.get(id)).filter(Boolean);
  return `<div class="page"><div class="page-header"><div><div class="eyebrow">Playlist</div><h1>${esc(playlist.name)}</h1><p>${formatCount(tracks.length,'song')}</p></div><div class="header-actions"><button class="secondary-button" data-action="rename-playlist">${svg('edit')} Rename</button><button class="danger-button" data-action="delete-playlist">${svg('trash')} Delete</button>${tracks.length ? `<button class="primary-button" data-action="play-playlist">${svg('play')} Play</button>` : ''}</div></div>${tracks.length ? renderTrackTable(tracks,{playlistId:playlist.id}) : `<div class="empty-state"><div class="empty-icon">${svg('playlist')}</div><h2>This playlist is empty</h2><p>Open a song’s options menu and add it to “${esc(playlist.name)}”.</p><button class="secondary-button" data-nav="songs">Browse Songs</button></div>`}</div>`;
}

function renderRadio() {
  const r = state.radio;
  const content = r.loading ? `<div class="loading-row"><span class="spinner"></span>Loading stations…</div>` : r.error ? `<div class="empty-state"><div class="empty-icon">${svg('radio')}</div><h2>Radio directory unavailable</h2><p>${esc(r.error)}</p><button class="secondary-button" data-action="radio-retry">${svg('refresh')} Try Again</button></div>` : r.stations.length ? `<div class="station-list">${r.stations.map(s => `<div class="station-row ${state.player.current?.type === 'radio' && state.player.current.id === s.id ? 'playing' : ''}" data-station-id="${attr(s.id)}"><div class="station-icon">${s.favicon ? `<img src="${attr(s.favicon)}" alt="">` : svg('radio')}</div><div><div class="station-name">${esc(s.name)}</div><div class="station-tags">${esc(s.tags.join(' · ') || 'Internet radio')}</div></div><div class="station-country">${esc(s.country || '—')}</div><div class="station-codec">${esc(s.codec || 'Audio')}${s.bitrate ? ` · ${s.bitrate}k` : ''}</div><button class="station-play" aria-label="Play ${attr(s.name)}">${svg('play')}</button></div>`).join('')}</div>` : `<div class="empty-state"><div class="empty-icon">${svg('radio')}</div><h2>No stations found</h2><p>Try a broader station name.</p></div>`;
  return `<div class="page"><div class="page-header"><div><div class="eyebrow">Internet Radio</div><h1>Radio</h1><p>Live stations from the community-run Radio Browser directory, played through VLC.</p></div></div><form id="radio-search-form" class="radio-toolbar"><input id="radio-search" class="field" value="${attr(r.query)}" placeholder="Search stations by name" autocomplete="off"><button class="primary-button" type="submit">${svg('search')} Search</button>${r.query ? `<button class="secondary-button" type="button" data-action="radio-popular">Popular</button>` : ''}</form>${content}</div>`;
}

async function loadRadio(query = '') {
  state.radio.loading = true; state.radio.error = ''; state.radio.query = query; renderView();
  try { state.radio.stations = await window.poagit.radio.search(query); }
  catch (error) { state.radio.error = error.message || 'Could not reach Radio Browser'; state.radio.stations = []; }
  state.radio.loading = false; state.radio.initialized = true; renderView();
}

function renderSettings() {
  const prefs = state.library.prefs || {};
  const vlc = state.player.vlc || {};
  const folders = state.library.folders;
  return `<div class="page"><div class="page-header"><div><div class="eyebrow">poagitMusic</div><h1>Settings</h1><p>Library, appearance, and VLC audio output.</p></div></div><div class="settings-grid">
    <section class="settings-card"><div class="settings-card-header"><h2>Audio Engine</h2><p>poagitMusic uses the bundled libVLC runtime for all playback.</p></div><div class="setting-row"><div class="setting-copy"><div class="setting-label">libVLC</div><div class="setting-description">${vlc.ready ? esc(vlc.version || 'VLC runtime loaded') : esc(vlc.error || 'VLC runtime could not be loaded')}</div></div><div class="setting-control"><span class="status-pill ${vlc.ready ? '' : 'error'}"><span class="status-dot"></span>${vlc.ready ? 'Ready' : 'Unavailable'}</span></div></div><div class="setting-row"><div class="setting-copy"><div class="setting-label">Audio output</div><div class="setting-description">Choose a device exposed by VLC’s active audio output.</div></div><div class="setting-control"><select id="output-device" class="select" ${vlc.ready ? '' : 'disabled'}><option value="">System default</option></select></div></div></section>
    <section class="settings-card"><div class="settings-card-header"><h2>Library</h2><p>Folders are watched for changes; audio files remain in place.</p></div>${folders.length ? folders.map(folder => `<div class="setting-row"><div class="setting-copy"><div class="setting-label folder-path">${esc(folder)}</div><div class="setting-description">Watched music folder</div></div><div class="setting-control"><button class="danger-button" data-remove-folder="${attr(folder)}">${svg('trash')} Remove</button></div></div>`).join('') : `<div class="setting-row"><div class="setting-copy"><div class="setting-label">No watched folders</div><div class="setting-description">You can still add individual files.</div></div><button class="primary-button" data-action="add-folder">${svg('plus')} Add Folder</button></div>`}<div class="setting-row"><div class="setting-copy"><div class="setting-label">Library scan</div><div class="setting-description">Re-read watched folders and refresh changed metadata.</div></div><button class="secondary-button" data-action="rescan">${svg('refresh')} Rescan</button></div></section>
    <section class="settings-card"><div class="settings-card-header"><h2>Appearance</h2></div><div class="setting-row"><div class="setting-copy"><div class="setting-label">Theme</div><div class="setting-description">Choose how poagitMusic matches your desktop.</div></div><select id="theme-select" class="select"><option value="dark" ${prefs.theme==='dark'?'selected':''}>Dark</option><option value="light" ${prefs.theme==='light'?'selected':''}>Light</option><option value="system" ${prefs.theme==='system'?'selected':''}>System</option></select></div></section>
    <section class="settings-card"><div class="settings-card-header"><h2>About</h2></div><div class="setting-row"><div class="setting-copy"><div class="setting-label">poagitMusic ${esc(state.version)}</div><div class="setting-description">Electron 25 · libVLC 4 · local-first music library</div></div></div></section>
  </div></div>`;
}

function renderDevice() {
  const device = state.device;
  if (!device) return renderHome();
  const config = device.config || { targetRole: 'sd', mode: 'all', playlistIds: [], mirror: true };
  const sync = device.sync || {};
  const selectedIds = new Set(config.playlistIds || []);
  const syncPct = sync.total ? Math.round((sync.completed / sync.total) * 100) : (sync.phase === 'done' ? 100 : 0);
  const storageCards = device.storages.map(storage => {
    const percent = storage.size ? Math.max(0, Math.min(100, (storage.used / storage.size) * 100)) : 0;
    const selected = storage.role === config.targetRole || (!device.storages.some(s => s.role === config.targetRole) && storage === device.storages[0]);
    return `<label class="device-storage-card ${selected ? 'selected' : ''}">
      <input type="radio" name="y2-storage" value="${attr(storage.role)}" data-y2-storage-role="${attr(storage.role)}" ${selected ? 'checked' : ''}>
      <div class="device-storage-icon">${svg(storage.role === 'sd' ? 'album' : 'device')}</div>
      <div class="device-storage-main"><div class="device-storage-top"><div><div class="device-storage-role">${esc(storage.roleLabel)}</div><div class="device-storage-name">${esc(storage.label || storage.roleLabel)}</div></div><button class="text-button" type="button" data-open-y2-storage="${attr(storage.id)}">Open</button></div>
      <div class="storage-meter"><span style="width:${percent.toFixed(1)}%"></span></div><div class="storage-numbers"><span>${formatBytes(storage.used)} used</span><span>${formatBytes(storage.free)} free of ${formatBytes(storage.size)}</span></div></div>
    </label>`;
  }).join('');
  const playlistChoices = state.library.playlists.length ? state.library.playlists.map(p => {
    const count = p.trackIds.filter(id => state.library.tracks.some(t => t.id === id)).length;
    return `<label class="sync-playlist-row"><input type="checkbox" data-y2-playlist="${attr(p.id)}" ${selectedIds.has(p.id) ? 'checked' : ''}><span><strong>${esc(p.name)}</strong><small>${formatCount(count, 'song')}</small></span></label>`;
  }).join('') : `<div class="sync-playlist-empty">You don't have any poagitMusic playlists yet.</div>`;
  return `<div class="page device-page"><div class="page-header"><div><div class="eyebrow">Connected Device</div><h1>Innioasis Y2</h1><p>USB storage mode · ${formatCount(device.storages.length, 'mounted storage')}</p></div><div class="header-actions"><button class="secondary-button" data-action="device-refresh">${svg('refresh')} Refresh</button><button class="primary-button" data-action="device-sync" ${sync.running ? 'disabled' : ''}>${svg('sync')} ${sync.running ? 'Syncing…' : 'Sync Music'}</button></div></div>
    <section class="device-section"><div class="device-section-heading"><div><h2>Storage</h2><p>Choose where poagitMusic should place synced music.</p></div></div><div class="device-storage-grid">${storageCards}</div></section>
    <section class="settings-card device-sync-card"><div class="settings-card-header"><h2>Music Sync</h2><p>Only the <span class="folder-path">Music/poagitMusic</span> folder is managed. Existing music elsewhere on the Y2 is left alone.</p></div>
      <div class="setting-row sync-mode-row"><div class="setting-copy"><div class="setting-label">Sync selection</div><div class="setting-description">Like iTunes: sync the whole library or only selected playlists.</div></div><div class="segmented-control"><label><input type="radio" name="y2-mode" value="all" ${config.mode === 'all' ? 'checked' : ''}><span>Entire Library</span></label><label><input type="radio" name="y2-mode" value="playlists" ${config.mode === 'playlists' ? 'checked' : ''}><span>Selected Playlists</span></label></div></div>
      <div class="sync-playlist-panel ${config.mode === 'playlists' ? '' : 'disabled'}"><div class="sync-playlist-list">${playlistChoices}</div></div>
      <label class="setting-row sync-mirror-row"><div class="setting-copy"><div class="setting-label">Mirror selected music</div><div class="setting-description">Remove files from poagitMusic's managed Y2 folder when they are no longer selected.</div></div><input id="y2-mirror" type="checkbox" ${config.mirror ? 'checked' : ''}></label>
    </section>
    <section class="device-sync-status ${sync.running || sync.phase ? 'visible' : ''}" id="device-sync-status"><div class="device-sync-status-top"><div><strong id="device-sync-message">${esc(sync.message || 'Ready to sync')}</strong><span id="device-sync-detail">${sync.total ? `${sync.completed || 0} / ${sync.total} songs` : ''}</span></div><span id="device-sync-percent">${syncPct}%</span></div><div class="device-sync-progress"><span id="device-sync-progress-bar" style="width:${syncPct}%"></span></div></section>
    <section class="device-note"><div class="device-note-icon">${svg('device')}</div><div><strong>Y2 connection</strong><p>The Y2 must have USB storage enabled on the player before poagitMusic can see it. When you disconnect or turn USB storage off, this tab disappears automatically.</p></div></section>
  </div>`;
}

function updateDeviceSyncProgress(progress) {
  if (!state.device) return;
  state.device.sync = progress;
  if (state.view !== 'device') return;
  const box = qs('#device-sync-status');
  if (!box) return;
  box.classList.add('visible');
  const pct = progress.total ? Math.round((progress.completed / progress.total) * 100) : (progress.phase === 'done' ? 100 : 0);
  const message = qs('#device-sync-message');
  const detail = qs('#device-sync-detail');
  const percent = qs('#device-sync-percent');
  const bar = qs('#device-sync-progress-bar');
  if (message) message.textContent = progress.message || (progress.running ? 'Syncing…' : 'Ready');
  if (detail) detail.textContent = progress.total ? `${progress.completed || 0} / ${progress.total} songs${progress.bytesCopied ? ` · ${formatBytes(progress.bytesCopied)} copied` : ''}` : '';
  if (percent) percent.textContent = `${pct}%`;
  if (bar) bar.style.width = `${pct}%`;
}

function renderNowPlaying() {
  const c = state.player.current;
  if (!c) return `<div class="page"><div class="empty-state"><div class="empty-icon">${svg('music')}</div><h2>Nothing is playing</h2><p>Choose a song from your library or a station from Radio.</p><button class="primary-button" data-nav="songs">Browse Songs</button></div></div>`;
  if (c.type === 'radio') return `<div class="now-playing-page"><div class="large-art">${c.favicon ? `<img src="${attr(c.favicon)}" alt="">` : svg('radio')}</div><div class="now-copy"><div class="eyebrow">Live Radio</div><h1>${esc(c.name)}</h1><div class="artist">${esc(c.country || 'Internet Radio')}</div><div class="album">${esc((c.tags || []).join(' · '))}</div><div class="detail-list"><div class="detail-item"><span>Codec</span><strong>${esc(c.codec || 'Audio')}</strong></div><div class="detail-item"><span>Bitrate</span><strong>${c.bitrate ? `${c.bitrate} kbps` : 'Unknown'}</strong></div></div></div></div>`;
  return `<div class="now-playing-page"><div class="large-art">${c.artworkUrl ? `<img src="${attr(c.artworkUrl)}" alt="">` : svg('music')}</div><div class="now-copy"><div class="eyebrow">Now Playing</div><h1>${esc(c.title)}</h1><div class="artist">${esc(c.artist)}</div><div class="album">${esc(c.album)}${c.year ? ` · ${c.year}` : ''}</div><div class="detail-list"><div class="detail-item"><span>Format</span><strong>${esc(c.codec || '—')}</strong></div><div class="detail-item"><span>Bitrate</span><strong>${formatBitrate(c.bitrate)}</strong></div><div class="detail-item"><span>Sample rate</span><strong>${formatSampleRate(c.sampleRate)}</strong></div><div class="detail-item"><span>Channels</span><strong>${c.channels || '—'}</strong></div></div></div></div>`;
}

function renderView() {
  const main = qs('#main');
  let html = '';
  if (state.view === 'home') html = renderHome();
  else if (state.view === 'songs') html = renderSongs();
  else if (state.view === 'albums') html = renderAlbums();
  else if (state.view === 'album') html = renderAlbumDetail(state.viewArg);
  else if (state.view === 'artists') html = renderArtists();
  else if (state.view === 'artist') html = renderArtistDetail(state.viewArg);
  else if (state.view === 'playlist') html = renderPlaylist();
  else if (state.view === 'radio') html = renderRadio();
  else if (state.view === 'settings') html = renderSettings();
  else if (state.view === 'device') html = renderDevice();
  else if (state.view === 'now-playing') html = renderNowPlaying();
  else html = renderHome();
  main.innerHTML = html;
  hydrateIcons(main);
  bindView();
}

function bindView() {
  qsa('[data-action="add-music"]', qs('#main')).forEach(btn => btn.addEventListener('click', openAddMusicModal));
  qsa('[data-action="add-folder"]', qs('#main')).forEach(btn => btn.addEventListener('click', () => safe(() => window.poagit.library.addFolders())));
  qsa('[data-action="rescan"]', qs('#main')).forEach(btn => btn.addEventListener('click', async () => { toast('Rescanning library…'); await safe(() => window.poagit.library.rescan()); toast('Library scan complete'); }));
  qsa('[data-nav]', qs('#main')).forEach(btn => btn.addEventListener('click', () => navigate(btn.dataset.nav)));

  if (state.view === 'home') bindHome();
  if (state.view === 'songs') bindTrackTable(getFilteredTracks());
  if (state.view === 'albums') {
    const albums = groupAlbums();
    qsa('[data-album-index]').forEach(card => card.addEventListener('click', () => navigate('album', albums[Number(card.dataset.albumIndex)])));
  }
  if (state.view === 'album') {
    const group = state.viewArg; const tracks = [...(group?.tracks || [])].sort((a,b) => (a.discNumber||0)-(b.discNumber||0) || (a.trackNumber||999)-(b.trackNumber||999) || a.title.localeCompare(b.title));
    bindTrackTable(tracks);
    qs('[data-action="play-album"]')?.addEventListener('click', () => tracks.length && safe(() => window.poagit.player.playTrack(tracks[0].id, tracks.map(t=>t.id))));
  }
  if (state.view === 'artists') {
    const artists = groupArtists();
    qsa('[data-artist-index]').forEach(card => card.addEventListener('click', () => navigate('artist', artists[Number(card.dataset.artistIndex)])));
  }
  if (state.view === 'artist') {
    const group = state.viewArg; const tracks = [...(group?.tracks || [])].sort((a,b) => a.album.localeCompare(b.album) || (a.trackNumber||999)-(b.trackNumber||999));
    bindTrackTable(tracks);
    qs('[data-action="play-artist"]')?.addEventListener('click', () => tracks.length && safe(() => window.poagit.player.playTrack(tracks[0].id, tracks.map(t=>t.id))));
  }
  if (state.view === 'playlist') bindPlaylistView();
  if (state.view === 'radio') bindRadio();
  if (state.view === 'settings') bindSettings();
  if (state.view === 'device') bindDevice();
}

function bindDevice() {
  if (!state.device) return;
  qsa('[data-y2-storage-role]').forEach(input => input.addEventListener('change', async () => {
    const next = await safe(() => window.poagit.device.setConfig({ targetRole: input.value }));
    if (next && state.device) { state.device.config = next; renderView(); }
  }));
  qsa('[data-open-y2-storage]').forEach(btn => btn.addEventListener('click', event => {
    event.preventDefault(); event.stopPropagation();
    safe(() => window.poagit.device.openStorage(btn.dataset.openY2Storage));
  }));
  qsa('input[name="y2-mode"]').forEach(input => input.addEventListener('change', async () => {
    const next = await safe(() => window.poagit.device.setConfig({ mode: input.value }));
    if (next && state.device) { state.device.config = next; renderView(); }
  }));
  qsa('[data-y2-playlist]').forEach(input => input.addEventListener('change', async () => {
    const ids = qsa('[data-y2-playlist]:checked').map(el => el.dataset.y2Playlist);
    const next = await safe(() => window.poagit.device.setConfig({ playlistIds: ids }));
    if (next && state.device) state.device.config = next;
  }));
  qs('#y2-mirror')?.addEventListener('change', async event => {
    const next = await safe(() => window.poagit.device.setConfig({ mirror: event.target.checked }));
    if (next && state.device) state.device.config = next;
  });
  qs('[data-action="device-refresh"]')?.addEventListener('click', async () => {
    const next = await safe(() => window.poagit.device.refresh());
    if (next) { state.device = next; renderSidebar(); renderView(); }
  });
  qs('[data-action="device-sync"]')?.addEventListener('click', async () => {
    const button = qs('[data-action="device-sync"]');
    if (button) { button.disabled = true; button.innerHTML = `${svg('sync')} Syncing…`; }
    const result = await safe(() => window.poagit.device.sync());
    if (result) toast(`Synced ${result.tracks} song${result.tracks === 1 ? '' : 's'} to ${result.storage}`);
    if (state.device) { const refreshed = await safe(() => window.poagit.device.refresh()); if (refreshed) state.device = refreshed; renderSidebar(); renderView(); }
  });
}

function bindPlaylistView() {
  const playlist = state.library.playlists.find(p => p.id === state.viewArg);
  if (!playlist) return;
  const map = trackMap(); const tracks = playlist.trackIds.map(id => map.get(id)).filter(Boolean);
  if (tracks.length) bindTrackTable(tracks, playlist.id);
  qs('[data-action="play-playlist"]')?.addEventListener('click', () => tracks.length && safe(() => window.poagit.player.playTrack(tracks[0].id, tracks.map(t=>t.id))));
  qs('[data-action="rename-playlist"]')?.addEventListener('click', () => openPlaylistModal('rename', playlist));
  qs('[data-action="delete-playlist"]')?.addEventListener('click', () => confirmDeletePlaylist(playlist));
}

function bindRadio() {
  if (!state.radio.initialized && !state.radio.loading) { setTimeout(() => loadRadio(''), 0); return; }
  qs('#radio-search-form')?.addEventListener('submit', event => { event.preventDefault(); loadRadio(qs('#radio-search').value.trim()); });
  qs('[data-action="radio-popular"]')?.addEventListener('click', () => loadRadio(''));
  qs('[data-action="radio-retry"]')?.addEventListener('click', () => loadRadio(state.radio.query));
  qsa('.station-row').forEach(row => row.addEventListener('dblclick', () => playStation(row.dataset.stationId)));
  qsa('.station-play').forEach(btn => btn.addEventListener('click', event => { event.stopPropagation(); playStation(btn.closest('.station-row').dataset.stationId); }));
}
function playStation(id) {
  const station = state.radio.stations.find(s => s.id === id);
  if (station) safe(() => window.poagit.player.playRadio(station));
}

async function bindSettings() {
  qsa('[data-remove-folder]').forEach(btn => btn.addEventListener('click', () => confirmRemoveFolder(btn.dataset.removeFolder)));
  qs('#theme-select')?.addEventListener('change', async event => { const prefs = await safe(() => window.poagit.prefs.set({ theme: event.target.value })); if (prefs) { state.library.prefs = prefs; applyTheme(); } });
  const select = qs('#output-device');
  if (select && state.player.vlc?.ready) {
    const devices = await safe(() => window.poagit.player.devices());
    if (devices?.length) {
      for (const device of devices) { const option = document.createElement('option'); option.value = device.id; option.textContent = device.name; if (state.library.prefs.outputDevice === device.id) option.selected = true; select.appendChild(option); }
    }
    select.addEventListener('change', () => safe(() => window.poagit.player.setDevice(select.value)));
  }
}

function updatePlayerBar() {
  const p = state.player, c = p.current;
  qs('#play-button').innerHTML = svg(p.playing ? 'pause' : 'play');
  qs('#player-title').textContent = c ? (c.title || c.name || 'Unknown') : 'Nothing playing';
  qs('#player-artist').textContent = c ? (c.type === 'radio' ? (c.country || 'Internet Radio') : c.artist || 'Unknown Artist') : 'Add music or choose a radio station';
  const art = qs('#player-art');
  const artUrl = c?.artworkUrl || c?.favicon || '';
  art.innerHTML = artUrl ? `<img src="${attr(artUrl)}" alt="">` : svg(c?.type === 'radio' ? 'radio' : 'music');
  if (!state.seekDragging) qs('#seek-slider').value = Math.round(Math.max(0, Math.min(1, p.position || 0)) * 1000);
  qs('#seek-slider').disabled = !c || c.type === 'radio' || !(p.length > 0);
  qs('#current-time').textContent = formatTime(p.time || 0);
  qs('#duration-time').textContent = c?.type === 'radio' ? 'LIVE' : formatTime(p.length || c?.duration || 0);
  qs('#volume-slider').value = Number.isFinite(p.volume) ? p.volume : (state.library.prefs.volume ?? 85);
  qs('#shuffle-button').classList.toggle('active', Boolean(p.shuffle));
  qs('#repeat-button').classList.toggle('active', p.repeat !== 'off');
  qs('#repeat-button').title = p.repeat === 'one' ? 'Repeat one' : p.repeat === 'all' ? 'Repeat all' : 'Repeat off';
  qs('#mute-button').innerHTML = svg(p.muted ? 'mute' : 'volume');
  qs('#mute-button').classList.toggle('active', Boolean(p.muted));
  qs('#eq-button').classList.toggle('active', state.drawer === 'eq');
  qs('#queue-button').classList.toggle('active', state.drawer === 'queue');
}

function openDrawer(kind) {
  state.drawer = state.drawer === kind ? null : kind;
  const drawer = qs('#side-drawer');
  if (!state.drawer) { drawer.classList.remove('open'); drawer.setAttribute('aria-hidden','true'); updatePlayerBar(); return; }
  drawer.classList.add('open'); drawer.setAttribute('aria-hidden','false');
  if (kind === 'queue') renderQueueDrawer();
  else renderEqDrawer();
  updatePlayerBar();
}
function closeDrawer() { state.drawer = null; qs('#side-drawer').classList.remove('open'); qs('#side-drawer').setAttribute('aria-hidden','true'); updatePlayerBar(); }

function renderQueueDrawer() {
  qs('#drawer-eyebrow').textContent = 'Player'; qs('#drawer-title').textContent = 'Queue';
  const queue = state.player.queue || [];
  qs('#drawer-content').innerHTML = queue.length ? queue.map((t,i) => `<div class="queue-item ${i === state.player.queueIndex ? 'active' : ''}" data-queue-track="${attr(t.id)}"><div class="queue-number">${i === state.player.queueIndex && state.player.playing ? svg('pause') : i+1}</div>${artwork(t)}<div class="queue-meta"><div class="queue-title">${esc(t.title)}</div><div class="queue-artist">${esc(t.artist)}</div></div></div>`).join('') : `<div class="empty-state" style="min-height:260px"><div class="empty-icon">${svg('queue')}</div><h2>Queue is empty</h2><p>Play a song or playlist to create a queue.</p></div>`;
  hydrateIcons(qs('#drawer-content'));
  qsa('[data-queue-track]', qs('#drawer-content')).forEach(item => item.addEventListener('dblclick', () => safe(() => window.poagit.player.playTrack(item.dataset.queueTrack, queue.map(t=>t.id)))));
}

const EQ_PRESETS = {
  Flat: [0,0,0,0,0,0,0,0,0,0],
  'Bass Boost': [6,6,6,3,1,0,0,0,0,0],
  Classical: [5,5,3,3,0,0,0,0,4,4],
  Dance: [5,7,4,0,2,4,5,4,3,0],
  Electronic: [4,4,3,0,-2,2,1,0,4,5],
  'Hip-Hop': [5,5,3,1,-1,-1,1,0,2,3],
  Jazz: [4,3,1,2,0,0,1,2,3,4],
  Pop: [-2,-1,0,2,4,4,2,0,-1,-2],
  Rock: [5,4,3,2,-1,-1,0,3,4,5],
  'Vocal Boost': [-2,-3,-2,2,5,5,4,2,-1,-2]
};
function eqLabel(freq) { if (!freq) return '—'; return freq >= 1000 ? `${Number((freq/1000).toFixed(freq%1000 ? 1 : 0))}K` : `${Math.round(freq)}`; }
async function renderEqDrawer() {
  qs('#drawer-eyebrow').textContent = 'VLC Audio'; qs('#drawer-title').textContent = 'Equalizer';
  if (!state.player.vlc?.ready) { qs('#drawer-content').innerHTML = `<div class="empty-state" style="min-height:260px"><div class="empty-icon">${svg('sliders')}</div><h2>VLC is unavailable</h2><p>${esc(state.player.vlc?.error || 'The VLC runtime is not loaded.')}</p></div>`; return; }
  if (!state.eqBands.length) state.eqBands = await safe(() => window.poagit.player.eqBands()) || [];
  const eq = state.library.prefs.eq || { enabled:false, preamp:0, gains:[] };
  const gains = Array.from({length:state.eqBands.length || 10}, (_,i) => Number(eq.gains?.[i]) || 0);
  qs('#drawer-content').innerHTML = `<div class="eq-top"><div><div class="setting-label">Enable equalizer</div><div class="setting-description">Processed by libVLC</div></div><button id="eq-toggle" class="switch ${eq.enabled ? 'on' : ''}" aria-label="Toggle equalizer"></button></div><div class="eq-preset-row"><select id="eq-preset" class="select"><option value="">Preset…</option>${Object.keys(EQ_PRESETS).map(name=>`<option>${esc(name)}</option>`).join('')}</select><button id="eq-reset" class="secondary-button">Reset</button></div><div class="setting-row" style="padding:8px 4px 16px"><div class="setting-copy"><div class="setting-label">Preamp</div><div class="setting-description"><span id="preamp-value">${(Number(eq.preamp)||0).toFixed(1)}</span> dB</div></div><input id="eq-preamp" class="range" type="range" min="-12" max="12" step="0.5" value="${Number(eq.preamp)||0}"></div><div class="eq-sliders">${gains.map((g,i)=>`<label class="eq-band"><span class="eq-value" data-eq-value="${i}">${g.toFixed(1)}</span><input data-eq-band="${i}" type="range" min="-12" max="12" step="0.5" value="${g}"><span class="eq-label">${eqLabel(state.eqBands[i])}</span></label>`).join('')}</div>`;
  bindEqControls(gains);
}
function bindEqControls(gains) {
  let eq = { ...(state.library.prefs.eq || {}), gains:[...gains] };
  let timer;
  const apply = () => { clearTimeout(timer); timer = setTimeout(async () => { const saved = await safe(() => window.poagit.player.setEq(eq)); if (saved) { state.library.prefs.eq = saved; updatePlayerBar(); } }, 65); };
  qs('#eq-toggle')?.addEventListener('click', event => { event.currentTarget.classList.toggle('on'); eq.enabled = event.currentTarget.classList.contains('on'); apply(); });
  qs('#eq-preamp')?.addEventListener('input', event => { eq.preamp = Number(event.target.value); qs('#preamp-value').textContent = eq.preamp.toFixed(1); apply(); });
  qsa('[data-eq-band]', qs('#drawer-content')).forEach(input => input.addEventListener('input', event => { const i=Number(event.target.dataset.eqBand), value=Number(event.target.value); eq.gains[i]=value; qs(`[data-eq-value="${i}"]`).textContent=value.toFixed(1); apply(); }));
  qs('#eq-preset')?.addEventListener('change', event => { const p=EQ_PRESETS[event.target.value]; if (!p) return; eq.gains = gains.map((_,i)=>p[i]??0); eq.enabled=true; state.library.prefs.eq=eq; renderEqDrawer(); safe(() => window.poagit.player.setEq(eq)); });
  qs('#eq-reset')?.addEventListener('click', () => { eq={enabled:false,preamp:0,gains:gains.map(()=>0)}; state.library.prefs.eq=eq; renderEqDrawer(); safe(() => window.poagit.player.setEq(eq)); });
}

function showTrackMenu(event, trackId, playlistId = null) {
  const track = state.library.tracks.find(t => t.id === trackId); if (!track) return;
  const menu = qs('#context-menu');
  const playlistItems = state.library.playlists.length ? `<div class="context-separator"></div><div class="context-label">Add to playlist</div>${state.library.playlists.map(p => `<button class="context-item" data-menu-add="${attr(p.id)}">${svg('playlist')} ${esc(p.name)}</button>`).join('')}` : '';
  menu.innerHTML = `<button class="context-item" data-menu-play>${svg('play')} Play</button><button class="context-item" data-menu-show>${svg('external')} Show in Folder</button>${playlistItems}${playlistId ? `<div class="context-separator"></div><button class="context-item danger" data-menu-remove>${svg('trash')} Remove from Playlist</button>` : ''}`;
  menu.hidden = false;
  const rect = menu.getBoundingClientRect();
  const x = Math.min(event.clientX ?? event.currentTarget.getBoundingClientRect().left, innerWidth - rect.width - 8);
  const y = Math.min(event.clientY ?? event.currentTarget.getBoundingClientRect().bottom, innerHeight - rect.height - 8);
  menu.style.left = `${Math.max(6,x)}px`; menu.style.top = `${Math.max(6,y)}px`;
  qs('[data-menu-play]', menu).onclick = () => { closeContextMenu(); safe(() => window.poagit.player.playTrack(trackId, getFilteredTracks().map(t=>t.id))); };
  qs('[data-menu-show]', menu).onclick = () => { closeContextMenu(); safe(() => window.poagit.library.showFile(track.path)); };
  qsa('[data-menu-add]', menu).forEach(btn => btn.onclick = async () => { closeContextMenu(); const p=state.library.playlists.find(x=>x.id===btn.dataset.menuAdd); await safe(() => window.poagit.playlists.add(btn.dataset.menuAdd,[trackId])); if(p) toast(`Added to ${p.name}`); });
  qs('[data-menu-remove]', menu)?.addEventListener('click', async () => { closeContextMenu(); await safe(() => window.poagit.playlists.remove(playlistId,[trackId])); });
}
function closeContextMenu() { qs('#context-menu').hidden = true; }

function openModal(html, onReady) {
  qs('#modal').innerHTML = html; hydrateIcons(qs('#modal')); qs('#modal-backdrop').hidden = false; onReady?.();
}
function closeModal() { qs('#modal-backdrop').hidden = true; qs('#modal').innerHTML = ''; }
function openAddMusicModal() {
  openModal(`<h2 id="modal-title">Add Music</h2><p>Choose a watched folder for an automatically updated library, or add individual audio files.</p><div style="display:grid;gap:9px;margin-top:16px"><button class="primary-button" id="modal-folder">${svg('folder')} Add Music Folder</button><button class="secondary-button" id="modal-files">${svg('file')} Add Audio Files</button></div><div class="modal-actions"><button class="secondary-button" data-modal-cancel>Cancel</button></div>`, () => {
    qs('#modal-folder').onclick=async()=>{closeModal(); await safe(()=>window.poagit.library.addFolders());};
    qs('#modal-files').onclick=async()=>{closeModal(); await safe(()=>window.poagit.library.addFiles());};
    qs('[data-modal-cancel]').onclick=closeModal;
  });
}
function openPlaylistModal(mode='create', playlist=null) {
  const title = mode==='rename' ? 'Rename Playlist' : 'New Playlist';
  openModal(`<h2 id="modal-title">${title}</h2><p>${mode==='rename' ? 'Choose a new name for this playlist.' : 'Create a playlist for songs already in your library.'}</p><input id="playlist-name-field" class="field" maxlength="80" value="${attr(playlist?.name || '')}" placeholder="Playlist name"><div class="modal-actions"><button class="secondary-button" data-modal-cancel>Cancel</button><button class="primary-button" id="playlist-save">${mode==='rename'?'Save':'Create'}</button></div>`, () => {
    const input=qs('#playlist-name-field'); input.focus(); input.select();
    const save=async()=>{const name=input.value.trim(); if(!name) return input.focus(); const result=mode==='rename'?await safe(()=>window.poagit.playlists.rename(playlist.id,name)):await safe(()=>window.poagit.playlists.create(name)); if(result){closeModal(); if(mode==='create') navigate('playlist',result.id);}};
    qs('#playlist-save').onclick=save; input.addEventListener('keydown',e=>{if(e.key==='Enter')save();}); qs('[data-modal-cancel]').onclick=closeModal;
  });
}
function confirmDeletePlaylist(playlist) {
  openModal(`<h2 id="modal-title">Delete “${esc(playlist.name)}”?</h2><p>The playlist will be removed. Your music files and library tracks will not be deleted.</p><div class="modal-actions"><button class="secondary-button" data-modal-cancel>Cancel</button><button class="danger-button" id="confirm-delete">Delete Playlist</button></div>`,()=>{qs('[data-modal-cancel]').onclick=closeModal;qs('#confirm-delete').onclick=async()=>{const ok=await safe(()=>window.poagit.playlists.delete(playlist.id));if(ok){closeModal();navigate('home');}};});
}
function confirmRemoveFolder(folder) {
  openModal(`<h2 id="modal-title">Stop watching this folder?</h2><p><span class="folder-path">${esc(folder)}</span></p><p>The folder’s songs will be removed from poagitMusic’s library index. The files on disk will not be changed.</p><div class="modal-actions"><button class="secondary-button" data-modal-cancel>Cancel</button><button class="danger-button" id="confirm-remove-folder">Remove Folder</button></div>`,()=>{qs('[data-modal-cancel]').onclick=closeModal;qs('#confirm-remove-folder').onclick=async()=>{const ok=await safe(()=>window.poagit.library.removeFolder(folder));if(ok){closeModal();toast('Folder removed from library');}};});
}

function bindChrome() {
  qsa('.nav-item[data-view]:not([data-view="device"])').forEach(btn => btn.addEventListener('click', () => navigate(btn.dataset.view)));
  qs('.brand').addEventListener('click', () => navigate('home'));
  qs('#settings-shortcut').addEventListener('click', () => navigate('settings'));
  qs('#new-playlist').addEventListener('click', () => openPlaylistModal());
  qs('#add-music-sidebar').addEventListener('click', openAddMusicModal);
  qs('#play-button').addEventListener('click', () => safe(() => window.poagit.player.toggle()));
  qs('#previous-button').addEventListener('click', () => safe(() => window.poagit.player.previous()));
  qs('#next-button').addEventListener('click', () => safe(() => window.poagit.player.next()));
  qs('#shuffle-button').addEventListener('click', () => safe(() => window.poagit.player.shuffle(!state.player.shuffle)));
  qs('#repeat-button').addEventListener('click', () => { const next=state.player.repeat==='off'?'all':state.player.repeat==='all'?'one':'off'; safe(()=>window.poagit.player.repeat(next)); });
  qs('#mute-button').addEventListener('click', () => safe(() => window.poagit.player.muted(!state.player.muted)));
  qs('#volume-slider').addEventListener('input', event => safe(() => window.poagit.player.volume(Number(event.target.value))));
  const seek=qs('#seek-slider'); seek.addEventListener('pointerdown',()=>state.seekDragging=true); seek.addEventListener('input',()=>state.seekDragging=true); seek.addEventListener('change',event=>{state.seekDragging=false; const len=state.player.length||0; if(len) safe(()=>window.poagit.player.seek((Number(event.target.value)/1000)*len));});
  qs('#queue-button').addEventListener('click', () => openDrawer('queue'));
  qs('#eq-button').addEventListener('click', () => openDrawer('eq'));
  qs('#close-drawer').addEventListener('click', closeDrawer);
  qs('#now-playing-open').addEventListener('click', () => navigate('now-playing'));

  const search=qs('#global-search');
  search.addEventListener('input', event => { state.search=event.target.value; if (state.search && !['songs','albums','artists'].includes(state.view)) state.view='songs'; renderView(); });
  document.addEventListener('keydown', event => {
    const typing = ['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName);
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase()==='k') { event.preventDefault(); search.focus(); search.select(); return; }
    if (event.key==='Escape') { closeContextMenu(); if(!qs('#modal-backdrop').hidden) closeModal(); else if(state.drawer) closeDrawer(); return; }
    if (!typing && event.code==='Space') { event.preventDefault(); safe(()=>window.poagit.player.toggle()); }
    if (!typing && event.key.toLowerCase()==='m') safe(()=>window.poagit.player.muted(!state.player.muted));
    if (!typing && event.key==='ArrowRight' && state.player.current?.type==='track') safe(()=>window.poagit.player.seek((state.player.time||0)+5));
    if (!typing && event.key==='ArrowLeft' && state.player.current?.type==='track') safe(()=>window.poagit.player.seek(Math.max(0,(state.player.time||0)-5)));
  });
  document.addEventListener('click', event => { if (!event.target.closest('#context-menu') && !event.target.closest('.track-menu-button')) closeContextMenu(); });
  qs('#modal-backdrop').addEventListener('mousedown', event => { if(event.target===event.currentTarget) closeModal(); });

  let dragDepth=0;
  window.addEventListener('dragenter', event => { event.preventDefault(); dragDepth++; qs('#drop-overlay').classList.add('show'); });
  window.addEventListener('dragover', event => event.preventDefault());
  window.addEventListener('dragleave', event => { event.preventDefault(); dragDepth=Math.max(0,dragDepth-1); if(!dragDepth)qs('#drop-overlay').classList.remove('show'); });
  window.addEventListener('drop', async event => { event.preventDefault(); dragDepth=0; qs('#drop-overlay').classList.remove('show'); const paths=[...event.dataTransfer.files].map(f=>f.path).filter(Boolean); if(paths.length){toast(`Adding ${paths.length} item${paths.length===1?'':'s'}…`); await safe(()=>window.poagit.library.addPaths(paths));} });
}

async function bootstrap() {
  hydrateIcons();
  const boot = await safe(() => window.poagit.bootstrap(), 'poagitMusic could not start');
  if (!boot) return;
  state.library = boot.library; state.player = boot.player; state.platform = boot.platform; state.version = boot.version; state.device = boot.device || null;
  document.body.classList.add(`platform-${state.platform}`);
  applyTheme();
  renderSidebar(); renderView(); updatePlayerBar(); bindChrome();

  window.poagit.library.onChanged(snapshot => { state.library = snapshot; applyTheme(); renderSidebar(); renderView(); if(state.drawer==='eq')renderEqDrawer(); });
  window.poagit.player.onState(playerState => { state.player = playerState; updatePlayerBar(); if(state.drawer==='queue')renderQueueDrawer(); if(state.view==='now-playing')renderView(); const playingRows=qsa('.track-row'); for(const row of playingRows) row.classList.toggle('playing', row.dataset.trackId===currentTrackId()); });
  window.poagit.device.onChanged(device => {
    state.device = device || null;
    renderSidebar();
    if (!state.device && state.view === 'device') navigate('home');
    else if (state.view === 'device') renderView();
  });
  window.poagit.device.onProgress(progress => updateDeviceSyncProgress(progress));
  matchMedia('(prefers-color-scheme: light)').addEventListener('change',()=>{if(state.library.prefs.theme==='system')applyTheme();});
}

bootstrap();
