/* HELIX emergency + menu immutable integration release.
   Load this file with a full 40-character commit SHA, without async/defer.
   Page-specific entry only; no Webflow Site Head/Footer changes required. */
(function () {
  'use strict';
  var source = document.currentScript && document.currentScript.src || '';
  var match = source.match(/@([0-9a-f]{40})\/emergency\/bootstrap\.js(?:[?#]|$)/i);
  if (!match) { console.error('[emergency-release] immutable entry required'); return; }
  if (window.__helixEmergencyFixedBootstrapInit) return;
  window.__helixEmergencyFixedBootstrapInit = true;
  var release = match[1];
  var base = '993a87611f8519a4801739f02616c8f9c17abbcf';
  var root = 'https://cdn.jsdelivr.net/gh/pookat73-prog/helixamc-webflow@';
  var changed = /^(?:emergency\/(?:emergency|modal|branch-cta)|home\/global\/hamburger)\.(?:js|css)$/;
  window.HELIX_EMERGENCY_RELEASE = release;
  // Unchanged symptom data continues to resolve at the original revision.
  window.HELIX_REF = base;

  /* 첫 화면 이미지 우선 로드 — Webflow 가 모든 <img> 에 loading="lazy" 를
     자동으로 박아서 hero/상단 이미지가 늦게 뜨는 문제. */
  (function eagerLoadAboveFold() {
    function upgrade(img) {
      if (!img || img.__helixEager) return;
      var rect;
      try { rect = img.getBoundingClientRect(); } catch (e) { return; }
      var vh = window.innerHeight || 800;
      if (rect.top < vh * 1.5 && rect.bottom > -100) {
        img.loading = 'eager';
        img.setAttribute('fetchpriority', 'high');
        img.decoding = 'async';
        img.__helixEager = true;
      }
    }
    function scan() { document.querySelectorAll('img').forEach(upgrade); }
    if (document.readyState !== 'loading') scan();
    else document.addEventListener('DOMContentLoaded', scan);
    try {
      var mo = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var added = muts[i].addedNodes;
          for (var j = 0; j < added.length; j++) {
            var n = added[j];
            if (!n || n.nodeType !== 1) continue;
            if (n.tagName === 'IMG') upgrade(n);
            else if (n.querySelectorAll) n.querySelectorAll('img').forEach(upgrade);
          }
        }
      });
      mo.observe(document.documentElement, { childList: true, subtree: true });
      setTimeout(function () { mo.disconnect(); }, 5000);
    } catch (e) {}
  })();

  var FILES = [
    /* 기기 오분류 교정 — 화면 폭을 바꾸므로 무엇보다 먼저 */
    'global/viewport-fix.js',
    /* 뷰포트 판정 (window.HelixVP) — 교정된 폭을 봐야 하므로 그 다음 */
    'global/viewport.js',
    'global/accessibility.js',
    /* 운영자 제외 스위치 — ?helix-noga=1 로 켠 브라우저는 측정 안 함.
       gtag 가 만들어지기 전에 가로채야 해서 ga4-base 보다 앞에 둔다. */
    'global/measure-gate.js',
    /* GA4 base loader — gtag.js 본체. 반드시 scroll-depth.js 보다 먼저 로드.
       다른 모든 페이지 모듈의 gtag('event', ...) 호출이 안전하게 큐잉되도록
       FILES 배열의 가장 첫 줄에 둠. */
    'global/ga4-base.js',
    /* 방문 묶음(세션) + 유입 경로 — 모든 이벤트에 자동 부착.
       ga4-base 가 gtag 를 만든 직후에 감싸야 한다. */
    'global/session.js',
    /* GA 측정 점검 오버레이 — ?ga-inspect=1 일 때만 동작 (평소 무해).
       ga4-base 바로 다음에 둬 다른 모듈보다 먼저 gtag 가로채기 설치. */
    'global/ga-inspector.js',
    /* 전 사이트 이벤트 자동 구글시트 로깅 — gtag('event', ...) 를
       가로채 같은 내용을 시트에도 한 줄씩 적재 (GA4 맞춤 측정기준 없이
       바로 확인 가능). 도메인 게이트는 GA4 와 동일(정식 사이트만) */
    'global/sheet-log.js',
    /* 전역 (다른 페이지와 동일 사양) */
    'global/global.css',
    /* 플로팅 상담 CTA — 전 페이지 오른쪽 하단 고정 */
    'global/floating-cta.css',
    'global/floating-cta.js',
    'global/scroll-depth.js',
    /* 페이지 체류시간 — 이 페이지에 실제로 몇 초 있었나 */
    'global/page-time.js',
    'global/popup.css',
    'global/popup.js',
    'global/top-button.css',
    'global/top-button.js',
    /* 헤더/햄버거 + Coming Soon */
    'home/global/coming-soon.css',
    'home/global/coming-soon.js',
    'home/global/hamburger.css',
    'home/global/hamburger.js',
    /* 응급 증상 안내 전용 */
    'emergency/emergency.css',
    'emergency/emergency.js',
    /* 증상 상세 모달 — 페이지에 [data-emergency-open] 이 있을 때만 동작.
       없으면 listen 만 하고 zero overhead. 데이터: emergency/data/<slug>.json */
    'emergency/modal.css',
    'emergency/modal.js',
    /* 리뉴얼 고정 바 — 끔. 파일은 보존, 다음 페이지에서 켜려면:
       1) 두 줄 주석 해제
       2) 페이지 head 에 <script>window.HELIX_RENEWAL_BAR_ENABLE=true;</script>
          를 본 bootstrap 보다 먼저 선언 (안 켜면 스크립트 자체가 no-op). */
    // 'emergency/renewal-bar.css',
    // 'emergency/renewal-bar.js',
    /* 응급 페이지 하단 지점 CTA 접이식 칩 (세로 모바일 전용) */
    'emergency/branch-cta.css',
    'emergency/branch-cta.js',
    /* 푸터 */
    'home/global/footer.css',
    'home/global/footer.js'
  ];

  function cdn(ref, path) { return root + ref + '/' + path; }
  function loadFile(path, ref) {
    var initialized = {
      'global/measure-gate.js': '__helixGateInit',
      'global/ga4-base.js': '__helixGA4Init',
      'global/session.js': '__helixSessionInit',
      'global/sheet-log.js': '__helixSheetLogInit'
    };

    if (path === 'global/ga-inspector.js' && !/[?&](ga-inspect|debug-ga)=1/.test(location.search)) return;
    if (initialized[path] && window[initialized[path]]) return;
    var css = /\.css$/.test(path);
    var node = document.createElement(css ? 'link' : 'script');
    var url = cdn(ref, path);
    if (css) { node.rel = 'stylesheet'; node.href = url; }
    else { node.src = url; node.async = false; }
    node.onerror = function () { console.error('[emergency-release] fixed asset failed:', path); };
    document.head.appendChild(node);
  }
  FILES.forEach(function (path) { loadFile(path, changed.test(path) ? release : base); });

  // Own only this page's shared entry. Its unchanged footer guard then skips
  // branch lookup; the pinned common loader fills only missing UI modules.
  if (!window.__helixSharedUiEntry) {
    window.__helixSharedUiEntry = true;
    loadFile('global/bootstrap.js', base);
  }
})();
