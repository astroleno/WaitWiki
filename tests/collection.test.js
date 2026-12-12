const { test } = require('node:test');
const assert = require('node:assert/strict');
const G = require('../gallery/experience.js');
const R = require('../gallery/reading-state.js');
const art = require('../manifest.json').name.includes('ArtBreeze');
const kind = art ? 'art' : 'reading';
const rows = require(art ? '../collection/works.json' : '../collection/cards.json');
const pool = rows.map(r => R.curated(r, kind));

test('sourced local items round-trip through reading storage', () => {
  assert.equal(rows.length, art ? 100 : 305);
  for (const row of pool) {
    const item = R.item(row);
    assert.ok(item.url.startsWith('https://') && item.summary && item.source && item.content);
    assert.equal(item.summary, row.summary);
    assert.equal(item.type, art ? 'art' : 'curated');
    assert.equal(G.preferences({collection: row.theme}, kind).collection, row.theme);
  }
});
test('round survives a worker restart and avoids repeating across the boundary', () => {
  let current, history;
  for (let i = 0; i < 2; i++) {
    const seen = new Set();
    for (let n = 0; n < rows.length; n++) {
      const result = R.draw(pool, history, current, () => 0.5);
      assert.notEqual(current, result.row.id);
      current = result.row.id;
      seen.add(current);
      history = JSON.parse(JSON.stringify(result.history));
    }
    assert.equal(seen.size, pool.length);
  }
  assert.equal(R.draw([pool[0]], [], pool[0].id).row.id, pool[0].id);
});
test('curation controls retain existing preferences', () => {
  const p = G.preferences({ collection: 'bogus', contentTypes: ['gathas'], darkMode: true }, kind);
  assert.equal(p.collection, 'auto');
  assert.equal(p.appearance, 'dark');
  assert.deepEqual(p.contentTypes, ['gathas']);
  for (const [choice] of G.collections(kind)) assert.equal(G.preferences({...p, collection:choice}, kind).collection, choice);
});
