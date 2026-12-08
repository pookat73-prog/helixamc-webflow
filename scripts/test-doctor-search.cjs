const assert = require('node:assert/strict');
const {readFileSync, mkdtempSync, rmSync} = require('node:fs');
const {join} = require('node:path');
const {tmpdir} = require('node:os');
const {sourceLinks, publicationHtml, profileSchema, jsonLd} = require('./doctor-search.cjs');

(async function () {
  const {build, readDoctors, ROOT, SECTIONS} = await import('./build-doctor-pages.mjs');
  const out = mkdtempSync(join(tmpdir(),'helix-search-contract-'));
  try {
    const {doctors} = readDoctors();
    const manifest = build({outDir:out});
    let citations = 0;
    for (const item of doctors) {
      const {doctor:d} = item;
      const page = manifest.pages.find(p=>p.slug===d.slug);
      const html = readFileSync(join(out,page.path.slice(1)+'.html'),'utf8');
      const native = JSON.parse(html.match(/<script id="helix-doctor-profile-schema" type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
      const person = native['@graph'].find(n=>n['@type']==='Person');
      const profile = native['@graph'].find(n=>n['@type']==='ProfilePage');
      assert.equal(profile.mainEntity['@id'],person['@id']);
      assert.equal(person.url,page.canonical);
      assert.equal(profile.url,page.canonical);
      assert(!native['@graph'].some(n=>n['@type']==='Physician'));
      for (const [key] of SECTIONS) for (const text of d[key] || []) assert(person.description.includes(text),d.slug+'/'+key);
      const ids = new Set(native['@graph'].map(n=>n['@id']));
      assert.equal(ids.size,native['@graph'].length);
      const works = native['@graph'].filter(n=>['CreativeWork','ScholarlyArticle'].includes(n['@type']));
      for (const citation of profile.citation || []) assert(ids.has(citation['@id']));
      for (const work of works) {
        assert(d.publications.includes(work.description));
        for (const source of sourceLinks(work.description)) {
          assert(work.sameAs.includes(source.url));
          assert(html.includes('href="'+source.url+'"'));
          assert(work.identifier.some(id=>id.propertyID===source.kind && id.value===source.value));
        }
      }
      citations += works.length;
    }
    const jeong = manifest.pages.find(p=>p.slug==='jeongjeongyun');
    const paper = jeong.schema['@graph'].find(n=>n['@type']==='ScholarlyArticle' && n.description?.includes('PMID: 42870581.'));
    assert(paper.sameAs.includes('https://doi.org/10.1111/vru.70237'));
    assert(paper.sameAs.includes('https://pubmed.ncbi.nlm.nih.gov/42870581/'));
    assert.equal(paper.name,'Computed Tomographic Findings of Hepatic Rupture Associated With Amyloidosis in a Young Siamese Cat');
    assert.deepEqual(sourceLinks('제목만 있는 원문 (2025)'),[]);
    assert.equal(publicationHtml('10.1111/vru.70237.'),'<a href="https://doi.org/10.1111/vru.70237" rel="noopener noreferrer">10.1111/vru.70237</a>.');
    const hostile = {slug:'safe',name:'</script><script>alert(1)</script>',publications:['"quoted" <img src=x>']};
    const safe = jsonLd(profileSchema(hostile,'진료과'));
    assert.equal((safe.match(/<script/g)||[]).length,1);
    assert.equal((safe.match(/<\/script>/g)||[]).length,1);
    assert(JSON.parse(safe.match(/>([\s\S]*)<\/script>/)[1])['@graph'].some(n=>n.name===hostile.name));
    const directory = readFileSync(join(out,'fragments/seocho-search-links.html'),'utf8');
    for (const item of doctors) assert(directory.includes('href="'+item.path+'"'));
    assert(!directory.includes('hidden'));
    assert(!directory.includes('data-doctor-open'));
    const aggregate = JSON.parse(readFileSync(join(ROOT,'seo-snippets/seocho.html'),'utf8').match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    for (const item of doctors) {
      const node = aggregate['@graph'].find(n=>n['@id']==='https://helix-amc.com/seocho#doctor-'+item.doctor.slug);
      assert.equal(node['@type'],'Person');
      assert.equal(node.url,'https://helix-amc.com'+item.path);
    }
    console.log(`Doctor search checks passed: ${doctors.length} native profiles, ${citations} cited works, identifiers, internal links, escaping and shared identities.`);
  } finally { rmSync(out,{recursive:true,force:true}); }
})().catch(error=>{ console.error(error);process.exitCode=1; });
