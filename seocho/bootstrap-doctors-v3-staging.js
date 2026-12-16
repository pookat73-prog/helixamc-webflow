/* ================================================================
   HELIX AMC - 서초본원 페이지 BOOTSTRAP LOADER (v1.16 — 커밋 SHA 고정 로딩으로 캐시 stale 원천 차단)
   Webflow 서초본원 페이지 head 에 아래 두 줄만 붙이면 됨:

   <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.2/gsap.min.js"></script>
   <script src="https://cdn.jsdelivr.net/gh/pookat73-prog/helixamc-webflow@main/seocho/bootstrap.js"></script>

   네이버 지도 SDK 는 본 bootstrap 이 NAVER_CLIENT_ID 와 함께 inject.
   ================================================================ */

(function () {
  'use strict';

  /* 시설 사진은 본문을 파싱하기 전에 화면에 충분한 기존 CDN 변형을 선택한다.
     늦게 로드되는 seocho.css 에서 교체하면 원본도 중복 요청될 수 있다.
     1600px 을 넘지 않는 확인 범위에만 적용하고 나머지는 원본을 유지한다. */
  (function prepareFacilityPhotos() {
    var id = 'helix-seocho-facility-responsive-photos';
    if (!document.head ||
        document.documentElement.getAttribute('data-wf-page') !== '69d4224c0ef3c80daa5212e4' ||
        document.getElementById(id)) return;
    var style = document.createElement('style');
    style.id = id;
    style.textContent =
      '@media (max-width:479px) and (max-resolution:3dppx), ' +
      '(min-width:992px) and (max-width:1440px) and (max-resolution:1dppx) {' +
      'html[data-wf-page="69d4224c0ef3c80daa5212e4"] .slide {' +
      'background-image:url("https://cdn.prod.website-files.com/69d090ea69d828e27d16ea29/6a17d99edbfb7df6f03aed2e_%EB%A1%9C%EB%B9%84-p-1600.webp");}' +
      'html[data-wf-page="69d4224c0ef3c80daa5212e4"] .slide-3 {' +
      'background-image:url("https://cdn.prod.website-files.com/69d090ea69d828e27d16ea29/6a17d99f8174a1fa61c87a46_%ED%8C%90%EB%A7%A4%EB%8C%80-p-1600.webp");}' +
      '}';
    document.head.appendChild(style);
  })();

  /* 기본 SVG 크기가 먼저 노출되지 않도록 기존 아이콘 크기만 준비한다. */
  (function prepareHeroIconSizes() {
    if (document.documentElement.getAttribute('data-wf-page') !== '69d4224c0ef3c80daa5212e4' || document.getElementById('helix-seocho-hero-initial-icons')) return;
    var css = document.createElement('style');
    css.id = 'helix-seocho-hero-initial-icons';
    css.textContent = '.helix-copy-btn svg, .helix-map-btn svg { width: 1em; height: 1em; flex: 0 0 auto; }';
    document.head.appendChild(css);
  })();

  /* STAGING SELF-REDIRECT — Webflow head 는 @main 으로 고정이라
     새 파일을 FILES 에 추가하는 변경은 main 머지 전엔 staging 에
     안 들어왔던 문제. 스테이징 도메인이면 @staging bootstrap 을
     재로드해서 그쪽 FILES 로 실행한다. 2회차는 flag 보고 skip. */
  if (!window.__helixSeochoBootstrapRedirected &&
      /\.webflow\.io$/i.test(location.hostname)) {
    window.__helixSeochoBootstrapRedirected = true;
    var __s = document.createElement('script');
    __s.src = 'https://cdn.jsdelivr.net/gh/pookat73-prog/helixamc-webflow@staging/seocho/bootstrap.js?t=' +
              Math.floor(Date.now() / 60000);
    __s.async = false;
    document.head.appendChild(__s);
    return;
  }

  /* 첫 화면 이미지 우선 로드 — Webflow 가 모든 <img> 에 loading="lazy" 를
     자동으로 박아서 hero/상단 이미지가 늦게 뜨는 문제. 첫 ~1.5 화면 분량
     안에 들어오는 이미지만 eager + fetchpriority:high 로 승격. */
  (function eagerLoadAboveFold() {
    function upgrade(img) {
      if (!img || img.__helixEager) return;
      var rect;
      try { rect = img.getBoundingClientRect(); } catch (e) { return; }
      var vh = window.innerHeight || 800;
      if (rect.width > 0 && rect.height > 0 && rect.top < vh * 1.5 && rect.bottom > -100) {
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

  /* ⚠️ 네이버 클라우드 플랫폼에서 발급받은 Web Dynamic Map Client ID.
     도메인 화이트리스트(helixamc.com, *.webflow.io 등)로 보호되므로
     코드 노출 자체는 안전. 발급 후 아래 값만 교체. */
  var NAVER_CLIENT_ID = 'nt1rlbecwi';

  var OWNER  = 'pookat73-prog';
  var REPO   = 'helixamc-webflow';
  var BRANCH = /\.webflow\.io$/i.test(location.hostname) ? 'staging' : 'main';
  var candidateRoot = new URL('../', document.currentScript.src).href;
  var candidateFiles = [
    'seocho/seocho.js',
    'seocho/doctors/modal.css',
    'seocho/doctors/modal.js',
    'seocho/doctors/card-render.js'
  ];

  /* Claim only Seocho's menu path before the asynchronous revision lookup.
     The non-JavaScript type reserves ownership without fetching/executing it;
     the shared loader already respects script[src] paths across revisions.
     Replace the marker at the original FILES slot, preserving execution order. */
  var SEOCHO_MENU = /^\/seocho\/?$/.test(location.pathname) ?
    cdn('0afe2dae3e9a54be82b2ef715ccbb5650d4a3e19', 'home/global/hamburger.js') : null;
  var menuReservation = null;
  if (SEOCHO_MENU) {
    menuReservation = document.createElement('script');
    menuReservation.type = 'application/x-helix-menu-reservation';
    menuReservation.src = SEOCHO_MENU;
    document.head.appendChild(menuReservation);
  }

  var FILES = [
    /* 기기 오분류 교정 — 화면 폭을 바꾸므로 무엇보다 먼저 */
    'global/viewport-fix.js',
    /* 뷰포트 판정 (window.HelixVP) — 교정된 폭을 봐야 하므로 그 다음 */
    'global/viewport.js',
    'global/accessibility.js',
    /* 운영자 제외 스위치 — ?helix-noga=1 로 켠 브라우저는 측정 안 함.
       gtag 가 만들어지기 전에 가로채야 해서 ga4-base 보다 앞에 둔다. */
    'global/measure-gate.js',
    /* GA4 base loader — gtag.js 본체. 반드시 scroll-depth.js / seocho.js 보다
       먼저 로드. 다른 모든 모듈의 gtag('event', ...) 호출이 안전하게 큐잉되도록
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
    /* 전역 + 헤더 + 햄버거 (다른 페이지와 동일 사양) */
    'global/global.css',
    /* 플로팅 상담 CTA — 전 페이지 오른쪽 하단 고정 */
    'global/floating-cta.css',
    'global/floating-cta.js',
    /* 전역 GA4 분석 (페이지 뷰 + 스크롤 깊이 25/50/75/100%) */
    'global/scroll-depth.js',
    /* 페이지 체류시간 — 이 페이지에 실제로 몇 초 있었나 */
    'global/page-time.js',
    /* 전역 GA4 분석 (섹션 도달 — 어느 파트까지 봤나) */
    'global/section-reach.js',
    /* 전역 공지 팝업 (중앙 모달, 매 방문 노출) */
    'global/popup.css',
    'global/popup.js',
    /* 전역 위로가기 버튼 — body 주입 + 푸터 위 1.5vw 클램프 */
    'global/top-button.css',
    'global/top-button.js',
    'home/global/coming-soon.css',
    'home/global/coming-soon.js',
    'home/global/hamburger.css',
    'home/global/hamburger.js',
    /* 일산 분원 전용 — 굳어버린 px 글자 크기를 원래 화면 비례로 되돌린다.
       :has() 로 일산 페이지에서만 적용되므로 서초에서는 무해. */
    'global/ilsan-type.css',
    /* 서초본원 전용 */
    'seocho/seocho.css',
    'seocho/seocho.js',
    /* 여기 있던 서초용 renewal-bar (css/js) 등록은 리포에 만들어진 적이 없는
       파일이라 제거했다(응급 페이지의 같은 이름 파일에서 옮겨 적힌 흔적).
       등록만 돼 있으니 서초 페이지를 열 때마다 없는 주소로 요청이 나가고,
       실패하면 폴백까지 한 번 더 나가서 매번 4번을 헛되이 요청했다.
       나중에 서초용 리뉴얼 바를 실제로 만들면 그때 파일과 함께 다시 등록. */
    /* 의료진 상세 모달 — 페이지에 [data-doctor-open] 이 있을 때만 동작.
       없으면 listen 만 하고 zero overhead. 카드 컴포넌트 자체와 무관.
       데이터: seocho/doctors/data/<group>/<slug>.json */
    'seocho/doctors/modal.css',
    'seocho/doctors/modal.js',
    /* 의료진 카드 JSON 렌더러 — 페이지에 [data-doctor-group] 컨테이너가
       있을 때만 동작. Phase 1 (인프라) 시점엔 컨테이너 없어 no-op.
       데이터: seocho/doctors/data/<group>/_index.json + <slug>.json */
    'seocho/doctors/card-render.js',
    /* 푸터 (홈/about 과 동일) */
    'home/global/footer.css',
    'home/global/footer.js'
  ];

  /* @<SHA> 주소는 그 자체로 "이 커밋의 이 파일" 이라 내용이 절대 안 바뀐다.
     여기에 분 단위 ?t= 를 붙이면 1분마다 주소가 새것이 돼 브라우저/CDN 캐시가
     통째로 무효화됨 → 방문자가 페이지를 옮길 때마다 파일 전체를 매번 다시
     내려받게 되고, jsDelivr 도 매번 원본을 새로 떠오는 게 됨(트래픽 폭증).
     배포하면 SHA 자체가 바뀌므로 버스터 없이도 새 코드는 항상 즉시 반영된다.
     내용이 바뀔 수 있는 @branch 폴백일 때만 버스터를 붙인다. */
  function cdn(ref, path) {
    var q = /^[0-9a-f]{7,40}$/i.test(ref) ? '' : ('?t=' + Math.floor(Date.now() / 60000));
    return 'https://cdn.jsdelivr.net/gh/' + OWNER + '/' + REPO + '@' + ref + '/' + path + q;
  }

  function injectCss(url, onerr) {
    var link = document.createElement('link');
    link.rel  = 'stylesheet';
    link.href = url;
    if (onerr) link.onerror = onerr;
    document.head.appendChild(link);
    return link;
  }

  function injectJs(url, onload, onerr) {
    var s = document.createElement('script');
    s.src   = url;
    s.async = false;
    if (onload) s.onload = onload;
    if (onerr)  s.onerror = onerr;
    document.head.appendChild(s);
    return s;
  }

function helixMeasurementFlights() {
  'use strict';
  if (!/^\/seocho\/?$/.test(location.pathname) ||
      document.documentElement.getAttribute('data-wf-page') !== '69d4224c0ef3c80daa5212e4' ||
      window.__helixNoMeasure || /\.webflow\.io$/i.test(location.hostname)) return null;
  var previous = window.__helixMeasurementFlights;
  if (previous) return previous.version === 1 ? previous : null;
  var flags = {
    'global/scroll-depth.js': '__helixScrollDepthInit',
    'global/page-time.js': '__helixPageTimeInit'
  };
  var entries = Object.create(null);
  var api = { version: 1, entries: entries, timeoutMs: 5000, executionTimeoutMs: 10000, load: load };
  window.__helixMeasurementFlights = api;
  return api;

  function load(path, url, retry) {
    var flag = flags[path];
    if (!flag) return null;
    if (window[flag]) return Promise.resolve(true);
    var existing = entries[path];
    if (existing && existing.state === 'pending') {
      if (retry && !existing.retry) existing.retry = retry;
      return existing.promise;
    }
    var resolve;
    var entry = { state: 'pending', url: url, retry: retry || null, script: null };
    entry.promise = new Promise(function (done) { resolve = done; });
    entries[path] = entry;
    var script = document.createElement('script');
    entry.script = script;
    script.src = url;
    /* These optional measurements may already load asynchronously in SiteHead.
       Keep them independent of the remaining ordered page modules. */
    script.async = true;
    var started = typeof performance !== 'undefined' ? performance.now() : Date.now();
    var timer = setTimeout(expired, api.timeoutMs);
    function expired() {
      var now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      var completed = false;
      try {
        completed = performance.getEntriesByName(url).some(function (resource) {
          return resource.initiatorType === 'script' && resource.startTime >= started - 1 && resource.responseEnd > 0;
        });
      } catch (_) {}
      /* A completed response can wait behind parser/main-thread work. Do not
         classify that as a network stall and download the same body again. */
      var remaining = api.executionTimeoutMs - (now - started);
      if (completed && remaining > 0) {
        timer = setTimeout(function () { finish(false, 'execution-timeout'); }, remaining);
      } else finish(false, completed ? 'execution-timeout' : 'timeout');
    }
    script.onload = function () { finish(!!window[flag], 'load'); };
    script.onerror = function () { finish(false, 'error'); };
    function finish(ok, reason) {
      if (entry.state !== 'pending') return;
      clearTimeout(timer);
      script.onload = script.onerror = null;
      entry.state = ok ? 'loaded' : 'failed';
      entry.reason = reason;
      if (!ok && entries[path] === entry) delete entries[path];
      resolve(ok);
      if (!ok && entry.retry) {
        var recover = entry.retry;
        entry.retry = null;
        recover();
      }
    }
    try { document.head.appendChild(script); }
    catch (_) { finish(false, 'append'); }
    return entry.promise;
  }
}

  function loadFile(path, ref) {
    /* This verified stylesheet has no matching rules on the Seocho page.
       Keep Ilsan, other pages, unknown revisions and branch fallbacks intact. */
    if (path === 'global/ilsan-type.css' && /^\/seocho\/?$/.test(location.pathname) &&
        document.documentElement.getAttribute('data-wf-page') === '69d4224c0ef3c80daa5212e4' &&
        ['66d9faada2', '66d9faada240427d45ccf231bb7126e8edb1acbf',
         '18ae6c8b58', '18ae6c8b5857e9d9d9cf09611dd9b69b3b42155c'].indexOf(ref) !== -1) return;
    /* Ordinary visits never execute the inspector; avoid requesting it. */
    if (path === 'global/ga-inspector.js' && !/[?&](ga-inspect|debug-ga)=1/.test(location.search)) {
      return;
    }
    /* Retry if initial setup did not succeed. */
    var initialized = {
      'global/measure-gate.js': '__helixGateInit',
      'global/ga4-base.js': '__helixGA4Init',
      'global/session.js': '__helixSessionInit',
      'global/sheet-log.js': '__helixSheetLogInit'
    };
    if (initialized[path] && window[initialized[path]]) return;
    /* Only Seocho selects the already-verified GSAP-safe menu revision.
       Leave every other module and its revision/fallback unchanged. */
    var pinnedMenu = /^\/seocho\/?$/.test(location.pathname) &&
      path === 'home/global/hamburger.js';
    var candidate = candidateFiles.indexOf(path) !== -1;
    var url = candidate ? candidateRoot + path : pinnedMenu ? SEOCHO_MENU : cdn(ref, path);
    var ext = path.split('.').pop();
    var fallback = function () {
      if (candidate) {
        console.error('[seocho-bootstrap] doctors staging asset failed:', url);
        return;
      }
      /* Retrying @main would either request this same pin again or silently
         restore the unsafe menu. Keep a failed pin bounded and observable. */
      if (pinnedMenu) {
        console.warn('[seocho-bootstrap] fixed menu load failed:', url);
        return;
      }
      if (ref === BRANCH) {
        console.warn('[seocho-bootstrap] failed even from @' + BRANCH + ':', path);
        return;
      }
      console.warn('[seocho-bootstrap] SHA load failed for ' + path + ', retrying @' + BRANCH);
      loadFile(path, BRANCH);
    };
    if ((path === 'global/scroll-depth.js' || path === 'global/page-time.js') &&
        ["66d9faada2", "66d9faada240427d45ccf231bb7126e8edb1acbf", "47e9f06011", "47e9f06011049d12dabd065b32bbea440e01b252", "f961c204e8", "f961c204e80caf9bd61603e94c679a90a7a61e63"].indexOf(ref) !== -1) {
      var flights = helixMeasurementFlights();
      if (flights) {
        var prior = flights.entries[path];
        var recover = prior && prior.state === 'pending' && prior.url !== url
          ? function () { loadFile(path, ref); } : fallback;
        flights.load(path, url, recover);
        return;
      }
    }
    if (ext === 'css') injectCss(url, fallback);
    else if (ext === 'js') {
      if (pinnedMenu && menuReservation) {
        menuReservation.remove();
        menuReservation = null;
      }
      injectJs(url, null, fallback);
    }
  }

  function injectAll(ref) {
    FILES.forEach(function (path) { loadFile(path, ref); });
  }

  /* 네이버 지도 SDK — Client ID 없으면 경고만 띄우고 스킵 */
  if (NAVER_CLIENT_ID && NAVER_CLIENT_ID !== 'REPLACE_WITH_YOUR_NCP_CLIENT_ID') {
    injectJs(
      'https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=' +
        encodeURIComponent(NAVER_CLIENT_ID) +
        '&ncpClientId=' + encodeURIComponent(NAVER_CLIENT_ID) +
        '&submodules=geocoder',
      function () { console.log('[seocho-bootstrap] naver maps SDK loaded'); },
      function () { console.warn('[seocho-bootstrap] naver maps SDK load failed'); }
    );
  } else {
    console.warn('[seocho-bootstrap] NAVER_CLIENT_ID 미설정 — seocho/bootstrap.js 의 상수를 교체하세요.');
  }

  /* 의료진 카드 번들 선제 fetch — card-render.js 가 로드될 때쯤 이미 도착해
     있도록. card-render 는 window.HELIX_DOCTOR_BUNDLE_PROMISE 가 있으면 우선 await.
     ref(SHA 또는 branch) 를 받아 그 주소로 프리페치. */
  function startBundlePrefetch(ref) {
    try {
      /* @<SHA> 면 불변이라 버스터·no-store 불필요 (매 방문 25KB 재다운로드였음) */
      window.HELIX_DOCTOR_BUNDLE_PROMISE = fetch(candidateRoot + 'seocho/doctors/data/_all.json')
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; });
    } catch (e) {}
  }

  /* 실제 로드 진입 — ref 로 모든 파일/번들 로드. HELIX_REF 도 같은 ref 로
     맞춰 card-render.js 등이 동일 커밋의 데이터를 가져오게 함. */
  function boot(ref) {
    window.HELIX_REF = ref;
    injectAll(ref);
    startBundlePrefetch(ref);
  }

  /* 근본 캐시 수정 — 최신 커밋 SHA 를 GitHub API 로 조회해 그 SHA 의
     immutable jsDelivr 주소로 로드. @branch 는 jsDelivr 엣지 캐시가 최대
     수시간 stale 이라 배포가 즉시 반영 안 되던 문제 → SHA 는 매 배포마다
     새 주소라 캐시가 낄 수 없어 즉시 반영. (홈 로더와 동일 전략.)
     API 실패 / 파일 404 시엔 loadFile 이 알아서 @branch 로 폴백. */
  /* ── 커밋 SHA 조회 (트래픽 절감) ───────────────────────────────
     예전: 페이지를 열 때마다 /commits/<branch> 를 불렀다. 이 응답엔 그 커밋에서
     바뀐 파일의 diff 가 통째로 실려 있어 한 번에 수 KB~수십 KB 다. 우리가 필요한
     건 40자짜리 SHA 하나뿐인데 그 값 하나 얻자고 매번 그만큼을 받아왔다.
     지금: SHA 만 들어 있는 /git/ref/heads/<branch>(수백 바이트) 를 쓰고, 받은
     SHA 를 브라우저에 10분 보관해 재사용한다(아래 SHA_TTL). 방문자가 여러
     페이지를 둘러봐도 조회는 사실상 1회. 배포 직후 즉시 확인이 필요하면
     주소에 ?fresh=1 을 붙여 보관분을 건너뛴다. */
  var SHA_KEY = 'helix.sha.' + BRANCH;
  var SHA_TTL = 600000;             /* 10분 — 보관분 재사용(조회 횟수를 크게 줄임) */
  var SHA_FALLBACK_MAX = 43200000;  /* 12시간 — 이보다 오래된 보관분은 @BRANCH 가 더 최신 */
  var FRESH = /[?&]fresh=1\b/.test(location.search);

  /* sessionStorage(탭 하나) → localStorage(브라우저 전체). 탭·방문이 바뀌어도
     같은 SHA 를 재사용해 GitHub 조회(비로그인 시간당 60회 제한)에 걸릴 일이
     크게 준다. 배포 직후 바로 확인하려면 주소에 ?fresh=1 을 붙인다. */
  function readSha() {
    try { return JSON.parse(localStorage.getItem(SHA_KEY) || 'null'); } catch (e) { return null; }
  }

  function resolveSha(done, fail) {
    var cached = readSha();
    if (!FRESH && cached && cached.sha && (Date.now() - cached.t) < SHA_TTL) { done(cached.sha); return; }
    var api = 'https://api.github.com/repos/' + OWNER + '/' + REPO +
              '/git/ref/heads/' + BRANCH + '?t=' + Math.floor(Date.now() / 60000);
    fetch(api, { headers: { 'Accept': 'application/vnd.github+json' }, cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (d) {
        var sha = ((d.object && d.object.sha) || d.sha || '').substring(0, 10);
        if (!sha) throw new Error('no sha in response');
        try { localStorage.setItem(SHA_KEY, JSON.stringify({ sha: sha, t: Date.now() })); } catch (e) {}
        done(sha);
      })
      .catch(function (err) {
        /* ⚠ 조회 실패 시 곧장 @BRANCH 로 가면 jsDelivr 엣지 캐시가 최대 12시간
           묵은 파일을 내줘 "고쳤는데 화면에 안 나온다" 가 반복된다(2026-08-27 사고).
           마지막으로 알던 커밋(고정 주소 = 캐시가 꼬일 수 없음)이 12시간 안쪽이면
           그걸 먼저 쓰고, 그보다 오래됐을 때만 @BRANCH 로 넘긴다. */
        if (cached && cached.sha && (Date.now() - cached.t) < SHA_FALLBACK_MAX) { done(cached.sha); return; }
        fail(err);
      });
  }

  if (window.__helixCommitSha) {
    boot(window.__helixCommitSha.substring(0, 10));
  } else {
    resolveSha(function (sha) {
      console.log('[seocho-bootstrap] loading commit', sha);
      boot(sha);
    }, function (err) {
      console.warn('[seocho-bootstrap] SHA 조회 실패, @' + BRANCH + ' 로 폴백', err);
      boot(BRANCH);
    });
  }
})();
