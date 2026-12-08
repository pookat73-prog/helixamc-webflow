'use strict';

const {createHash} = require('node:crypto');
const ORIGIN = 'https://helix-amc.com';
const LABELS = [
  ['education', '학력'], ['career', '경력'], ['specialty', '세부 진료'],
  ['memberships', '학회 / 자격'], ['activities', '학술 활동'],
  ['lectures', '강의'], ['publications', '논문 / 저서']
];

function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function sourceLinks(citation) {
  const doi = citation.match(/\b10\.\d{4,9}\/[-._;()/:A-Z0-9]+/i)?.[0].replace(/[.,;]+$/, '');
  const pmid = citation.match(/\bPMID:\s*(\d+)/i)?.[1];
  return [
    ...(doi ? [{kind:'DOI', value:doi, url:'https://doi.org/' + doi}] : []),
    ...(pmid ? [{kind:'PMID', value:pmid, url:'https://pubmed.ncbi.nlm.nih.gov/' + pmid + '/'}] : [])
  ];
}
function publicationHtml(citation) {
  let html = escape(citation);
  for (const link of sourceLinks(citation)) {
    html = html.replace(escape(link.value), `<a href="${escape(link.url)}" rel="noopener noreferrer">${escape(link.value)}</a>`);
  }
  return html;
}
function publications(doctor, origin = ORIGIN) {
  return (doctor.publications || []).filter(citation => citation.trim() && !/^외\s*다수$/.test(citation)).map(citation => {
    const links = sourceLinks(citation);
    const formal = citation.match(/^([^.]+)\.\s+(.+)$/);
    const hasAuthors = formal && formal[1].split(/,\s*/).every(author => /^[A-Z][A-Za-z'’-]+\s+[A-Z]{1,4}$/.test(author));
    const title = hasAuthors ? formal[2].split(/\.\s+/)[0] : citation;
    const id = `${origin}/doctors/${doctor.slug}#publication-${createHash('sha256').update(citation).digest('hex').slice(0,16)}`;
    return {
      '@type': hasAuthors || links.length ? 'ScholarlyArticle' : 'CreativeWork',
      '@id': id,
      name: title,
      description: citation,
      ...(links.length ? {
        url: links[0].url,
        sameAs: links.map(link => link.url),
        identifier: links.map(link => ({'@type':'PropertyValue', propertyID:link.kind, value:link.value}))
      } : {})
    };
  });
}
function person(doctor, department, origin = ORIGIN) {
  const institutions = [...new Set((doctor.education || []).map(value => value.match(/^(.+?대학교)/)?.[1]).filter(Boolean))];
  return {
    '@type':'Person',
    '@id':`${origin}/seocho#doctor-${doctor.slug}`,
    name:doctor.name,
    jobTitle:doctor.title,
    url:`${origin}/doctors/${doctor.slug}`,
    mainEntityOfPage:{'@id':`${origin}/doctors/${doctor.slug}#webpage`},
    worksFor:{'@id':`${origin}/#org`},
    affiliation:{'@id':`${origin}/seocho#branch`},
    hasOccupation:{'@type':'Occupation', name:/방사선사/.test(doctor.title || '') ? '방사선사' : '수의사'},
    ...(doctor.photo ? {image:doctor.photo} : {}),
    ...(department ? {knowsAbout:department} : {}),
    ...(institutions.length ? {alumniOf:institutions.map(name => ({'@type':'CollegeOrUniversity', name}))} : {}),
    ...(doctor.memberships?.length ? {memberOf:doctor.memberships.map(name => ({'@type':'Organization', name}))} : {}),
    description:LABELS.filter(([key]) => doctor[key]?.length).map(([key,label]) => label + ': ' + doctor[key].join(' · ')).join(' / ')
  };
}
function profileSchema(doctor, department, origin = ORIGIN) {
  const profile = person(doctor, department, origin);
  const works = publications(doctor, origin);
  const url = `${origin}/doctors/${doctor.slug}`;
  const breadcrumb = {'@type':'BreadcrumbList', '@id':url+'#breadcrumb', itemListElement:[
    {'@type':'ListItem',position:1,name:'헬릭스동물메디컬센터',item:{'@id':origin+'/'}},
    {'@type':'ListItem',position:2,name:'서초 본원 의료진',item:{'@id':origin+'/seocho#medical-team'}},
    {'@type':'ListItem',position:3,name:doctor.name,item:{'@id':url}}
  ]};
  return {'@context':'https://schema.org','@graph':[
    {'@type':'ProfilePage','@id':url+'#webpage',url,
      name:`${doctor.name}${doctor.title ? ' '+doctor.title : ''} · ${department}`,
      inLanguage:'ko-KR',mainEntity:{'@id':profile['@id']},
      breadcrumb:{'@id':breadcrumb['@id']},
      ...(works.length ? {citation:works.map(work => ({'@id':work['@id']}))} : {})},
    profile, ...works, breadcrumb
  ]};
}
function jsonLd(schema, id = 'helix-doctor-profile-schema') {
  // Inline JSON must never terminate its script element through source content.
  return `<script id="${id}" type="application/ld+json">${JSON.stringify(schema).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')}</script>`;
}
function searchDirectory(doctors, origin = ORIGIN) {
  const schema = {'@context':'https://schema.org','@type':'ItemList','@id':origin+'/seocho#medical-team-directory',
    name:'서초 본원 의료진',numberOfItems:doctors.length,
    itemListElement:doctors.map(({doctor},index) => ({'@type':'ListItem',position:index+1,name:doctor.name,url:origin+'/doctors/'+doctor.slug}))};
  const links = doctors.map(({doctor,department,path}) => `<li><a href="${escape(path)}" style="color:#0075d6;font-size:14px;line-height:1.6;text-underline-offset:3px">${escape(doctor.name)} ${escape(doctor.title || '')} · ${escape(department)}</a></li>`).join('\n');
  return `<!-- HELIX doctor search directory: generated from public profile data. -->\n<nav id="medical-team" aria-label="의료진 상세 이력" style="max-width:1100px;margin:32px auto;padding:16px 24px;font-size:16px;line-height:1.7;color:#1a2230;background:#f4f7fb;scroll-margin-top:100px"><details><summary style="cursor:pointer;font-size:16px;line-height:1.6;font-weight:600;color:#0075d6">의료진 학력·경력·학술 이력 전체 보기</summary><ul style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px 24px;margin:16px 0;padding-left:20px">${links}</ul></details></nav>\n${jsonLd(schema,'helix-doctor-directory-schema')}\n<!-- /HELIX doctor search directory -->`;
}

module.exports = {person, publications, profileSchema, publicationHtml, sourceLinks, jsonLd, searchDirectory};
