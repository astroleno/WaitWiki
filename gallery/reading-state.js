(function (root, factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; else root.GalleryReading = api; })(globalThis, function () {
  'use strict';
  const empty = () => ({ version: 2, current: null, recent: [], favorites: [], positions: {} });
  const text = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
  function item(v) {
    if (!v || typeof v !== 'object') return null;
    const out = Object.fromEntries(['id', 'type', 'title', 'artist', 'source', 'summary', 'content', 'image', 'url', 'license', 'notice'].map(k => [k, text(v[k], k === 'content' ? 20000 : k === 'image' || k === 'url' ? 2048 : 400)]));
    if (!out.id || !out.title) return null;
    for (const k of ['url', 'image']) { try { if (out[k] && !['https:', 'http:'].includes(new URL(out[k]).protocol)) out[k] = ''; } catch { out[k] = ''; } }
    return out;
  }
  function normalize(value = {}) {
    const result = empty();
    for (const key of ['recent', 'favorites']) result[key] = [...new Map((Array.isArray(value[key]) ? value[key] : []).map(item).filter(Boolean).map(v => [v.id, v])).values()].slice(0, key === 'favorites' ? 100 : 50);
    if (value.current?.item) result.current = { item: item(value.current.item), sceneID: text(value.current.sceneID, 30), locked: value.current.locked === true };
    if (!result.current?.item) result.current = null;
    const known = new Set([...result.recent, ...result.favorites, result.current?.item].filter(Boolean).map(v => v.id));
    for (const id of known) if (Number.isFinite(value.positions?.[id])) result.positions[id] = Math.max(0, Math.min(1000000, value.positions[id]));
    return result;
  }
  function reduce(value, command) {
    const state = normalize(value);
    if (command.operation === 'clear') return empty();
    if (command.operation === 'record') {
      const content = item(command.item); if (!content) throw new Error('Invalid content');
      state.current = { item: content, sceneID: text(command.sceneID, 30), locked: command.locked === true };
      state.recent = [content, ...state.recent.filter(v => v.id !== content.id)].slice(0, 50);
    } else if (command.operation === 'favorite') {
      const content = item(command.item); if (!content) throw new Error('Invalid content');
      state.favorites = state.favorites.some(v => v.id === content.id) ? state.favorites.filter(v => v.id !== content.id) : [content, ...state.favorites].slice(0, 100);
    } else if (command.operation === 'progress') {
      if (state.recent.some(v => v.id === command.id) && Number.isFinite(command.offset)) state.positions[command.id] = Math.max(0, Math.min(1000000, command.offset));
    }
    return normalize(state);
  }
  // A round survives service worker suspension and tab changes.
  function draw(pool, history, current, random = Math.random) {
    if (!pool.length) throw new Error('Empty collection');
    const seen = new Set(Array.isArray(history) ? history : []);
    if (current) seen.add(current);
    let choices = pool.filter(row => !seen.has(row.id));
    if (!choices.length) {
      seen.clear();
      choices = pool.length === 1 ? pool : pool.filter(row => row.id !== current);
    }
    const row = choices[Math.floor(random() * choices.length)];
    seen.add(row.id);
    return { row, history: pool.filter(x => seen.has(x.id)).map(x => x.id) };
  }
  function curated(row, kind) {
    if (kind === 'art') return {
      id: 'local:' + row.id, type: 'art', title: row.title, artist: [row.artist, row.date].filter(Boolean).join(' · '),
      url: row.objectURL, source: row.collection, license: row.rights, theme: row.theme, file: row.localImageName,
      summary: row.reading.title, content: row.reading.body
    };
    return {
      id: 'local:' + row.id, type: 'curated', artOrder: row.artOrder, title: row.title, summary: row.summary, content: row.body,
      source: row.sourceTitle, url: row.sourceURL,
      theme: row.id.startsWith('sg-') ? '数据看世界' : row.id.startsWith('look-') || row.id === 'met-ukiyoe-printmaking' ? '观画笔记' : '科学与人文'
    };
  }
  return { empty, item, normalize, reduce, draw, curated };
});
