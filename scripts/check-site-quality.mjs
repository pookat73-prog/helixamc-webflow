import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
let passed = 0;

function read(relativePath) {
  return readFileSync(resolve(repoRoot, relativePath), 'utf8');
}

function check(label, condition, detail) {
  if (condition) {
    passed += 1;
    console.log(`✓ ${label}`);
    return;
  }

  failures.push(detail ? `${label}: ${detail}` : label);
  console.error(`✗ ${label}`);
}

function includesAll(source, values) {
  return values.every((value) => source.includes(value));
}

function checkJavaScriptSyntax() {
  const output = execFileSync('git', ['ls-files', '-z', '--', '*.js', '*.mjs', '*.cjs'], {
    cwd: repoRoot,
    encoding: 'utf8'
  });
  const files = output.split('\0').filter(Boolean);
  const invalid = [];

  for (const file of files) {
    const result = spawnSync(process.execPath, ['--check', file], {
      cwd: repoRoot,
      encoding: 'utf8'
    });
    if (result.status !== 0) {
      invalid.push(`${file}\n${(result.stderr || result.stdout || '').trim()}`);
    }
  }

  check(
    `추적 중인 JavaScript 문법 (${files.length}개)`,
    invalid.length === 0,
    invalid.join('\n')
  );
}

function checkAccessibilityLoaders() {
  const bootstraps = [
    'home/bootstrap.js',
    'about/bootstrap.js',
    'global/bootstrap.js',
    'seocho/bootstrap.js',
    'emergency/bootstrap.js',
    'services/bootstrap.js',
    'faq/bootstrap.js',
    'specialty/bootstrap.js'
  ];
  const missing = bootstraps.filter(
    (file) => !read(file).includes("'global/accessibility.js'")
  );

  check(
    '지원 페이지 bootstrap의 접근성 모듈 연결',
    missing.length === 0,
    `누락: ${missing.join(', ')}`
  );

  const hamburger = read('home/global/hamburger.js');
  check(
    '기존 방문자용 접근성 캐시 안전망',
    includesAll(hamburger, [
      'loadAccessibilityFallback',
      '/global/accessibility.js',
      'window.__helixAccessibilityInit'
    ])
  );

  const workflow = read('.github/workflows/webflow-deploy.yml');
  const workflowReferences = workflow.match(/global\/accessibility\.js/g) || [];
  check(
    '배포 워크플로의 접근성 파일 퍼지·예열 등록',
    workflowReferences.length >= 2,
    `등록 횟수: ${workflowReferences.length}`
  );
}

function checkAccessibilityContracts() {
  const accessibility = read('global/accessibility.js');

  check(
    '접근성 모듈 중복 실행 방지',
    includesAll(accessibility, [
      'if (window.__helixAccessibilityInit) return;',
      'window.__helixAccessibilityInit = true;'
    ])
  );

  check(
    '페이지별 제목 구조 보정 규칙',
    includesAll(accessibility, [
      "path === '/services'",
      "heading.textContent = '진료과목'",
      "path === '/specialty-care'",
      "replaceTag(document.querySelector('h2.spec-title'), 'h1')",
      "path === '/discover-helix'",
      "replaceTag(duplicateTitles[i], 'h2')"
    ])
  );

  check(
    '서초·일산 인증 이미지 대체 텍스트 규칙',
    includesAll(accessibility, [
      "src.indexOf('Facility%20Cert')",
      '응급·중환자 진료 시설 인증 배지',
      "src.indexOf('Cat-Friendly-Clinic')",
      '고양이 친화 병원 골드 등급 인증 배지',
      "path === '/ilsan'",
      "document.querySelector('img.hero15y-logo')",
      '헬릭스동물메디컬센터 일산 분원 15주년 로고'
    ])
  );

  const hamburger = read('home/global/hamburger.js');
  check(
    '햄버거 메뉴 dialog·버튼 ARIA 규칙',
    includesAll(hamburger, [
      'role="dialog" aria-modal="true" aria-hidden="true"',
      "btn.setAttribute('role', 'button')",
      "btn.setAttribute('tabindex', '0')",
      "btn.setAttribute('aria-label', '메뉴 열기')",
      "btn.setAttribute('aria-controls', 'hx-menu-overlay')",
      "btn.setAttribute('aria-expanded', 'false')",
      "overlay.setAttribute('aria-hidden', 'false')",
      "overlay.setAttribute('aria-hidden', 'true')"
    ])
  );
}

function checkDepartmentOutroWeightContract() {
  const globalCss = read('global/global.css');
  const surgeryCss = read('services/surgery-card-stack.css');
  const selector = '.hx-sg-dept-mark-light';

  check(
    '공통 CSS의 진료과 아웃트로 기본 굵기 규칙',
    /\.hx-sg-dept-mark-light\s*\{\s*font-weight:\s*400;\s*\}/.test(globalCss)
      && !surgeryCss.includes(selector)
  );
}

// Per-page external snippets only. Native Webflow schema is a separate input.
export const SEO_POLICIES = {
  'home.html': [['/#org', 'MedicalOrganization'], ['/#website', 'WebSite']],
  'discover-helix.html': [['/#org', 'MedicalOrganization']],
  'seocho.html': [['/seocho#branch', 'VeterinaryCare'], ['/#org', 'MedicalOrganization']],
  'ilsan.html': [['/ilsan#branch', 'VeterinaryCare'], ['/#org', 'MedicalOrganization']],
  'symptoms.html': [['/symptoms#page', 'MedicalWebPage'], ['/symptoms#emergency', 'EmergencyService']],
  'faq.html': [['/faq#faqpage', 'FAQPage'], ['/#org', 'MedicalOrganization']],
  'services.html': [['/services#page', 'MedicalWebPage'], ['/services#dept-list', 'ItemList']],
  'surgery.html': [['/surgery#page', 'MedicalWebPage'], ['/surgery#service', 'Service'], ['/surgery#breadcrumb', 'BreadcrumbList']],
  'diagnostic-imaging.html': [['/diagnostic-imaging#page', 'WebPage'], ['/diagnostic-imaging#service', 'Service'], ['/diagnostic-imaging#breadcrumb', 'BreadcrumbList']]
};

export function validateSeoSnippet(source, filename) {
  const required = SEO_POLICIES[filename];
  if (!required) throw new Error('No SEO policy for ' + filename);
  const scripts = [];
  // Consume whole script blocks before looking for comments inside their text.
  for (const match of source.matchAll(/<!--[\s\S]*?-->|<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (match[1] !== undefined && /(?:^|\s)type\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json'|application\/ld\+json(?=\s|$))/i.test(match[1])) scripts.push(match[2]);
  }
  if (scripts.length !== 1) throw new Error('Expected exactly one JSON-LD script');
  const document = JSON.parse(scripts[0]);
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  if (!object(document) || document['@context'] !== 'https://schema.org' || !Array.isArray(document['@graph']) || !document['@graph'].length) {
    throw new Error('Expected schema.org context and a nonempty @graph');
  }
  const definitions = new Map();
  function visit(node) {
    if (Array.isArray(node)) { node.forEach(visit); return; }
    if (!object(node)) return;
    if ('@type' in node) {
      const types = Array.isArray(node['@type']) ? node['@type'] : [node['@type']];
      if (!types.length || types.some(type => typeof type !== 'string' || !type.trim())) throw new Error('Invalid @type');
      // AboutPage is supplied natively; keep the approved external deduplication.
      if (filename === 'discover-helix.html' && types.includes('AboutPage')) throw new Error('AboutPage must remain native on discover-helix');
    }
    if ('@id' in node) {
      if (typeof node['@id'] !== 'string' || !node['@id'].trim()) throw new Error('Invalid @id');
      // Repeated {"@id": ...} references are valid and are not definitions.
      if (Object.keys(node).some(key => key !== '@id')) {
        if (definitions.has(node['@id'])) throw new Error('Duplicate definition for ' + node['@id']);
        definitions.set(node['@id'], node);
      }
    }
    Object.values(node).forEach(visit);
  }
  for (const node of document['@graph']) {
    if (!object(node)) throw new Error('@graph entries must be objects');
    visit(node);
  }
  for (const [path, type] of required) {
    const id = 'https://helix-amc.com' + path;
    const node = definitions.get(id);
    if (!node || ![node['@type']].flat().includes(type)) throw new Error('Missing required ' + type + ' definition: ' + id);
  }
}

function checkSeoSnippets() {
  const files = readdirSync(resolve(repoRoot, 'seo-snippets')).filter(file => file.endsWith('.html'));
  check('SEO snippet policy coverage', files.every(file => Object.hasOwn(SEO_POLICIES, file)), 'Unregistered snippet file');
  for (const file of Object.keys(SEO_POLICIES)) {
    try {
      const source = read('seo-snippets/' + file);
      validateSeoSnippet(source, file);
      const hash = createHash('sha256').update(source).digest('hex');
      check('SEO JSON-LD ' + file + ' sha256=' + hash, true);
    } catch (error) {
      check('SEO JSON-LD ' + file, false, error.message);
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const seoOnly = process.argv.includes('--seo-only');
  if (process.argv.slice(2).some(arg => arg !== '--seo-only')) throw new Error('Unknown quality-check option');
  console.log(seoOnly ? 'Helix generated SEO contract checks\n' : 'Helix site quality checks\n');
  if (!seoOnly) {
    checkJavaScriptSyntax();
    checkAccessibilityLoaders();
    checkAccessibilityContracts();
    checkDepartmentOutroWeightContract();
  }
  checkSeoSnippets();
  if (failures.length > 0) {
    console.error(`\n${failures.length}개 검사 실패:`);
    for (const failure of failures) console.error(`- ${failure}`);
    process.exit(1);
  }
  console.log(`\n모든 검사 통과 (${passed}개)`);
}
