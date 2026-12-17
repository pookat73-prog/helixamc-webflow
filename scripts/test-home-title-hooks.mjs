import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const paths=['home/global/coming-soon.js','home/releases/hx-home-title-info/home/global/coming-soon.js'];
for(const path of paths){
 const source=read(path), start=source.indexOf('  function prepareHomeViewport() {'), end=source.indexOf("  if (document.readyState === 'loading')",start);
 assert.ok(start>=0&&end>start);
 const headings=[{hooks:[]},{hooks:[]},{hooks:[]}]; headings.forEach(h=>h.classList={add:k=>h.hooks.push(k)});
 const sections=['.home_background_2 h2[data-hx-home-title]','.home_background_3 h2[data-hx-home-title]','.home_background_3-mobile h2[data-hx-home-title]'];
 const specialty={}, hero={nextElementSibling:specialty,attrs:{},setAttribute(k,v){this.attrs[k]=v}};
 const document={querySelectorAll(sel){assert.ok(sections.includes(sel));return [headings[sections.indexOf(sel)]]},querySelector(sel){return sel==='.blackframe_image-hero'?hero:sel==='.home_background_2'?specialty:null}};
 vm.runInNewContext(source.slice(start,end)+'\nprepareHomeViewport();',{document});
 assert.deepEqual(headings.map(h=>h.hooks),Array.from({length:3},()=>['section2-heading']));
 assert.equal(hero.attrs['data-hx-home-viewport'],'');
 console.log('PASS initial visible/hidden hooks and viewport marker: '+path);
}
const animation=read('home/global/sections-animations.js');
const fallback=animation.slice(animation.indexOf("var headings = document.querySelectorAll('.section2-heading')"),animation.indexOf("log('headings fallback to [data-hx-home-title]:'")+60);
assert.ok(fallback.includes('.home_background_2 [data-hx-home-title]')&&fallback.includes('.home_background_3 [data-hx-home-title]')&&fallback.includes('.home_background_3-mobile [data-hx-home-title]'));
for(const path of ['global/section-reach.js','home/global/sections-animations.js',...paths])assert.ok(!read(path).includes('.home_title'),path);
console.log('PASS animation fallback selector contract; no network');
