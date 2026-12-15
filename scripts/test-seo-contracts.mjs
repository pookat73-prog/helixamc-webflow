import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateSeoSnippet, SEO_POLICIES } from './check-site-quality.mjs';

let checks = 0;
const origin = 'https://helix-amc.com';
const org = { '@id': origin + '/#org', '@type': 'MedicalOrganization', name: 'Fixture hospital' };
const website = { '@id': origin + '/#website', '@type': 'WebSite', publisher: { '@id': org['@id'] } };
const graph = nodes => ({ '@context': 'https://schema.org', '@graph': nodes });
const script = data => '<script type="application/ld+json">' + JSON.stringify(data) + '</script>';
function valid(label, source, file = 'home.html') {
  assert.doesNotThrow(() => validateSeoSnippet(source, file), label); checks++;
}
function invalid(label, source, error, file = 'home.html') {
  assert.throws(() => validateSeoSnippet(source, file), error, label); checks++;
}

for (const file of Object.keys(SEO_POLICIES)) {
  valid('Current snippet: ' + file, readFileSync(new URL('../seo-snippets/' + file, import.meta.url), 'utf8'), file);
}
valid('Repeated references do not redefine an entity', script(graph([org, website, { '@id': org['@id'] }, { '@id': org['@id'] }])));
valid('Attribute order/case and type arrays', script(graph([{ ...org, '@type': ['MedicalOrganization', 'Organization'] }, website])).replace('type="application/ld+json"', "data-test='fixture' TYPE='APPLICATION/LD+JSON'"));
valid('Commented example is not another script', '<!--' + script(graph([])) + '-->' + script(graph([org, website])));
valid('Comment-like text inside JSON is data', script(graph([{ ...org, description: '<!--example-->' }, website])));
invalid('Missing script', '<p>No schema</p>', /exactly one/);
invalid('Duplicate scripts', script(graph([org, website])).repeat(2), /exactly one/);
invalid('Malformed JSON', '<script type="application/ld+json">{</script>', /JSON|position|property/i);
invalid('Wrong MIME does not masquerade as JSON-LD', script(graph([org, website])).replace('type=', 'data-type='), /exactly one/);
invalid('Root array is not generated graph format', script([org, website]), /nonempty @graph/);
invalid('Missing context', script({ '@graph': [org, website] }), /nonempty @graph/);
invalid('Empty graph', script(graph([])), /nonempty @graph/);
invalid('Null graph node', script(graph([org, website, null])), /entries must be objects/);
invalid('Conflicting ID definitions', script(graph([org, website, { ...org, name: 'Different hospital' }])), /Duplicate definition/);
invalid('Identical definition duplicated', script(graph([org, website, org])), /Duplicate definition/);
invalid('Nested duplicate definition', script(graph([{ ...org, child: { ...org } }, website])), /Duplicate definition/);
invalid('References cannot satisfy required definitions', script(graph([{ '@id': org['@id'] }, website])), /Missing required/);
invalid('Wrong identity host', script(graph([{ ...org, '@id': 'https://www.helix-amc.com/#org' }, website])), /Missing required/);
invalid('Wrong identity type', script(graph([{ ...org, '@type': 'Person' }, website])), /Missing required/);
invalid('Malformed type', script(graph([org, website, { '@type': [] }])), /Invalid @type/);
invalid('Malformed ID', script(graph([org, website, { '@id': 42 }])), /Invalid @id/);
invalid('Native AboutPage must not return to external snippet', script(graph([org, { '@id': origin + '/discover-helix#page', '@type': 'AboutPage' }])), /must remain native/, 'discover-helix.html');
invalid('Unknown page requires an explicit policy', script(graph([org, website])), /No SEO policy/, 'unregistered.html');
console.log('SEO contract fixtures passed: ' + checks + ' cases (9 current snippets, 4 additional valid, 18 rejected).');
