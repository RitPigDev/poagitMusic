'use strict';

const https = require('node:https');

function getJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        'User-Agent': 'poagitMusic/3.0 (desktop music player)',
        'Accept': 'application/json'
      }
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return getJson(new URL(res.headers.location, url).href).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`Radio Browser returned HTTP ${res.statusCode}`));
      }
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { if (body.length < 8_000_000) body += chunk; });
      res.on('end', () => {
        try { resolve(JSON.parse(body)); }
        catch (error) { reject(error); }
      });
    });
    req.setTimeout(8000, () => req.destroy(new Error('Radio Browser request timed out')));
    req.on('error', reject);
  });
}

async function searchRadio(query = '') {
  const params = new URLSearchParams({
    hidebroken: 'true',
    order: query ? 'clickcount' : 'clickcount',
    reverse: 'true',
    limit: '80'
  });
  if (query.trim()) params.set('name', query.trim());
  const endpoints = [
    `https://all.api.radio-browser.info/json/stations/search?${params}`,
    `https://de1.api.radio-browser.info/json/stations/search?${params}`
  ];
  let lastError;
  for (const endpoint of endpoints) {
    try {
      const rows = await getJson(endpoint);
      return rows.filter(s => s.url_resolved || s.url).map(s => ({
        id: s.stationuuid,
        name: s.name?.trim() || 'Unnamed station',
        url: s.url_resolved || s.url,
        favicon: /^https?:\/\//i.test(s.favicon || '') ? s.favicon : '',
        country: s.country || s.countrycode || '',
        tags: (s.tags || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 4),
        codec: s.codec || '',
        bitrate: Number(s.bitrate) || 0,
        votes: Number(s.votes) || 0
      }));
    } catch (error) { lastError = error; }
  }
  throw lastError || new Error('Could not reach Radio Browser');
}

module.exports = { searchRadio };
