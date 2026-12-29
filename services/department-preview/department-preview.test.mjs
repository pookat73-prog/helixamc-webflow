import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const dir = new URL('.', import.meta.url);
const code = readFileSync(new URL('bootstrap.js', dir), 'utf8');
const sha = 'a'.repeat(40);
const base = 'https://cdn.jsdelivr.net/gh/pookat73-prog/helixamc-webflow@'+sha+'/services/department-preview/bootstrap.js';
for (const [slug, id] of [['ophthalmology','hx-om-page'], ['dentistry','hx-dt-page']]) {
  test(slug+' reviewed fragment has one H1, valid section anchors and no CSS or script', () => {
    const html=readFileSync(new URL(slug+'.html',dir),'utf8');
    assert.match(html,new RegExp('^<main[^>]*id="'+id+'"'));
    assert.equal((html.match(/<h1\b/g)||[]).length,1);
    assert.doesNotMatch(html,/<(?:script|style|link|iframe|object|embed)\b|\sstyle=/i);
    const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(new Set(ids).size,ids.length);
    for(const m of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(m[1]));
    for(const m of html.matchAll(/href="([^"]+)"/g)) assert.ok(m[1].startsWith('#')||['/seocho','/ilsan'].includes(m[1]));
  });
}
function harness(host, path, src=base) {
  let reads=0, fetches=0;
  const context={window:{location:{hostname:host,pathname:path}},document:{currentScript:{src},readyState:'complete',getElementById(){reads++;return null;}},URL,fetch(){fetches++;},console};
  vm.runInNewContext(code,context);
  return {reads,fetches};
}
test('production, unrelated paths, and mutable CDN refs are no-ops',()=>{
  for(const host of ['helix-amc.com','www.helix-amc.com','other.webflow.io'])
    assert.deepEqual(harness(host,'/ophthalmology'),{reads:0,fetches:0});
  assert.deepEqual(harness('helixanimalmedicalcenter.webflow.io','/surgery'),{reads:0,fetches:0});
  assert.deepEqual(harness('helixanimalmedicalcenter.webflow.io','/dentistry',base.replace(sha,'staging')),{reads:0,fetches:0});
});
test('missing native main fails closed without fetching',()=>{
  assert.deepEqual(harness('helixanimalmedicalcenter.webflow.io','/ophthalmology'),{reads:1,fetches:0});
  assert.deepEqual(harness('helixanimalmedicalcenter.webflow.io','/dentistry'),{reads:1,fetches:0});
});
