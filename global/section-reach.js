/* ================================================================
   HELIX AMC — 섹션 도달 + 체류시간 측정 (GA4 + 구글 시트 병행)
   ================================================================
   "몇 % 스크롤했나"(global/scroll-depth.js) 와 별개로, "페이지의 어느
   파트까지 실제로 봤나(도달)" 와 "그 파트를 몇 초나 보고 있었나(체류)"
   를 섹션 단위로 측정한다.

   ① 도달 : `<page>_sec_<key>`   — 섹션 진입 시 1회
   ② 체류 : `<page>_dwell_<key>` — 페이지를 떠날 때 누적 초 전송

   ▸ 이벤트 이름 자체를 섹션별로 분리
     GA4 맞춤 측정기준(custom dimension) 등록 없이도 이벤트 보고서에서
     바로 섹션별로 갈라져 보이게 하려는 의도. 파라미터로만 구분하면
     등록 + 탐색 리포트 설정이 필요해져 사용자가 바로 확인 못 함.
     (체류 '초' 값은 GA4 보고서에서 바로 안 보이므로 구글 시트에서 확인)
   ▸ gtag 로 보내므로 global/sheet-log.js 가 자동으로 가로채
     구글 시트에도 같이 쌓인다 (별도 배선 불필요).

   대상 페이지: home / about / seocho
   - faq  : 탭+필터로 콘텐츠가 교체되는 구조라 "섹션 도달" 무의미
            (탭 전환·필터·펼침은 faq/faq-ga.js 가 이미 측정 중)
   - emergency : 카드 11개가 한 화면에 들어가는 단일 섹션 구조
            (카드 클릭은 emergency 모듈이 이미 측정 중)

   디버그: URL 에 ?debug-ga=1
   ================================================================ */
(function () {
  'use strict';

  if (window.__helixSectionReachInit) return;
  window.__helixSectionReachInit = true;

  /* ⚠️ 측정은 정식 사이트(main)에서만 — 스테이징(*.webflow.io) 은 원천 skip
     (CLAUDE.md GA4 도메인 게이트 정책과 동일) */
  if (/\.webflow\.io$/i.test(location.hostname)) return;
  /* 운영자 제외 — global/measure-gate.js 가 켜 둔 표시가 있으면 측정 안 함
     (?helix-noga=1 로 켠 브라우저) */
  if (window.__helixNoMeasure) return;


  var DEBUG = /[?&]debug-ga=1/.test(location.search);
  function log() {
    if (!DEBUG) return;
    console.log.apply(console, ['[helix-sec]'].concat([].slice.call(arguments)));
  }

  /* 페이지 식별 — scroll-depth.js 와 동일 판정 (두 측정의 page 값 일치 보장) */
  function pageKey() {
    var p = (location.pathname || '/').toLowerCase();
    if (/discover/.test(p)) return 'discover';
    if (/(^|\/)surgery(\/|$)/.test(p)) return 'surgery';
    if (/^\/internal-medicine\/?$/.test(p)) return 'internal_medicine';
    /* 진료과목 페이지 — 이 분기가 없으면 방문이 home 으로 잘못 집계된다
       (응급증상이 겪었던 것과 같은 문제). */
    if (/(^|\/)services(\/|$)/.test(p) ||
        document.querySelector('[class*="dept-card_"]')) return 'services';
    /* 특화진료 페이지 — 이 분기가 없으면 방문·스크롤·체류가 전부 home 으로
       잘못 집계된다 (진료과목·응급증상이 겪었던 것과 같은 문제).
       판정은 floating-cta.js 와 동일하게 맞춘다 — 한 페이지의 page 값이
       모듈마다 달라지면 시트에서 합산이 안 된다. */
    if (/(^|\/)specialty(-care)?(\/|$)/.test(p) ||
        document.querySelector('.hst_grid, .hst-item-wrap')) return 'specialty';
    /* 응급증상은 슬러그가 /symptoms — scroll-depth.js 와 동일 판정 유지 */
    if (/(^|\/)(symptoms|emergency)(\/|$)/.test(p) ||
        document.querySelector('.em_card, [data-emergency-open]')) return 'emergency';
    if (/faq/.test(p) || document.querySelector('.faq_tab-name, [class*="faq-list" i]')) return 'faq';
    /* 일산 분원 — 서초 페이지를 복제해 만든 페이지라 .map_naver 를 그대로
       갖고 있다. 아래 서초 판정보다 먼저 걸러내지 않으면 일산 방문·전화·
       스크롤이 통째로 서초 실적에 합산된다. URL 우선, 지도 컨테이너에
       박아둔 data-map-name 을 폴백으로 본다(슬러그가 바뀌어도 살아남게). */
    var mapName = document.querySelector('[data-map-name]');
    if (/(^|\/)ilsan(\/|$)/.test(p) ||
        (mapName && /일산/.test(mapName.getAttribute('data-map-name') || ''))) return 'ilsan';
    if (document.querySelector('.map_naver, #map_naver')) return 'seocho';
    if (document.querySelector('.about-heading, .about_three_contents-box')) return 'about';
    if (/seocho|서초/.test(p)) return 'seocho';
    if (/about/.test(p)) return 'about';
    return 'home';
  }

  /* 섹션 정의 — 위→아래 순서. key 는 GA4 이벤트 이름에 들어가므로 ASCII.
     sel 은 "그 섹션을 대표하는 요소" 셀렉터. 요소 자체가 <section> 이
     아니면 가장 가까운 조상 section 으로 승격해 관측한다(아래 resolve).
     label 은 시트에서 사람이 읽을 한국어 이름. */
  var SECTIONS = {
    home: [
      { key: 'hero',   label: '메인 첫화면',   sel: '.home_slogan, [class*="lackFrame_Image"]' },
      { key: 'sec2',   label: '섹션2',         sel: '.home_background_2 h2.home_title', fallbackSel: '.section2-heading', fallbackNth: 0 },
      { key: 'sec3',   label: '섹션3',         sel: '.home_background_3 h2.home_title, .home_background_3-mobile h2.home_title', fallbackSel: '.section2-heading', fallbackNth: 1 },
      { key: 'branch', label: '지점 카드',     sel: '.home_branch-card' },
      { key: 'svicc',  label: 'SVICC',        sel: '.home_background_svicc' }
    ],
    /* 키는 pageKey() 가 돌려주는 값과 정확히 같아야 한다. 소개 페이지는
       주소가 /discover-helix 라 판정이 'discover' 인데 여기 키가 'about'
       이어서 목록을 못 찾고 섹션 측정이 통째로 안 돌고 있었다(로그 시트에서
       소개 방문 28건 대비 섹션 도달 0건으로 발각). 이벤트 이름도
       discover_page_view 와 같은 계열(discover_sec_*)로 맞춰진다. */
    discover: [
      { key: 'hero',      label: '첫화면',        sel: '.about-heading' },
      { key: 'contents',  label: '본문 3박스',    sel: '.about_three_contents-box' },
      /* .clearframe 는 제외 — #hybrid-operation-room 이 ClearFrame 콤보
         클래스를 함께 물고 있어 장비 섹션이 하이브리드실에서 오발사됨 */
      { key: 'equipment', label: '핵심 장비',     sel: 'section.blackframe_image-he' },
      { key: 'hybrid',    label: '하이브리드실',  sel: '#hybrid-operation-room' },
      { key: 'history',   label: '연혁',          sel: '#helix-history' },
      { key: 'family',    label: '보호자',        sel: '#helix-for-family' },
      { key: 'cert',      label: '인증',          sel: '#cert' }
    ],
    /* 진료과목 — 페이지 본문이 진료과 카드 5장이라, 카드 자체를 섹션으로 본다.
       (클래스는 dept-border.js / dept-nav.js 가 쓰는 것과 동일) */
    services: [
      { key: 'im', label: '내과',       sel: '.dept-card_im' },
      { key: 'sg', label: '외과',       sel: '.dept-card_sg' },
      { key: 'di', label: '영상의학과', sel: '.dept-card_di' },
      { key: 'oc', label: '안과',       sel: '.dept-card_oc' },
      { key: 'dt', label: '치과',       sel: '.dept-card_dt' }
    ],
    /* 특화진료 — 페이지 전체가 <section> 하나뿐이고, 그 안에 첫화면(제목)과
       그룹 열 4개가 들어 있다. 그래서 다섯 파트 모두 self:true 로 승격을 끄고
       요소 자체를 본다 — 하나라도 승격하면 그 파트가 페이지 전체를 차지해,
       열자마자 도달이 찍히고 체류가 '페이지 전체 시간'이 되어 버린다.
       열 순서 = 화면상 왼쪽→오른쪽, 좁은 화면에서는 위→아래. */
    specialty: [
      { key: 'hero',  label: '첫화면(특화진료 제목)', sel: '.spec-header-wrap', self: true },
      { key: 'g1',    label: '통합 종양 진료',        sel: '.hst_col', nth: 0, self: true },
      { key: 'g2',    label: '인터벤션',              sel: '.hst_col', nth: 1, self: true },
      { key: 'g3',    label: '고난도 수술',           sel: '.hst_col', nth: 2, self: true },
      { key: 'g4',    label: '특수 전문 치료',        sel: '.hst_col', nth: 3, self: true }
    ],
    internal_medicine: [
      { key: 'hero', label: '첫화면', sel: '#hx-im-hero', self: true },
      { key: 'intro', label: '진료 방향', sel: '#hx-im-intro', self: true },
      { key: 'insight', label: '심도 있는 통찰', sel: '#hx-im-insight', self: true },
      { key: 'partnership', label: '러닝 메이트', sel: '#hx-im-partnership', self: true },
      { key: 'process', label: '진료 프로세스', sel: '#hx-im-process', self: true },
      { key: 'areas', label: '진료 영역', sel: '#hx-im-areas', self: true },
      { key: 'outro', label: '지점 선택', sel: '#hx-im-outro', self: true }
    ],
    surgery: [
      /* 페이지 판정은 이미 /surgery로 제한된다. 없어진 .hx-sg-page에
         의존하면 본문을 읽거나 지점 버튼을 눌러도 기록이 남지 않는다.
         장비는 현재 같은 section 안의 카드 5개이므로 카드 자체를 관측한다.
         옛 section 구조는 폴백으로 유지한다. */
      { key: 'hero',       label: '첫화면',               sel: '.sj_intro_frame', fallbackSel: 'section.hx-sg-responsive-frame1' },
      { key: 'expertise',  label: '진료 분야와 재수술',    sel: 'section.hx-sg-responsive-frame2' },
      { key: 'equipment1', label: '핵심 장비 1',          sel: '#hx-sg-equipment .hx-sg-equipment-card', nth: 0, self: true, fallbackSel: 'section.hx-sg-responsive-frame3' },
      { key: 'equipment2', label: '핵심 장비 2',          sel: '#hx-sg-equipment .hx-sg-equipment-card', nth: 1, self: true, fallbackSel: 'section.hx-sg-responsive-frame4' },
      { key: 'equipment3', label: '핵심 장비 3',          sel: '#hx-sg-equipment .hx-sg-equipment-card', nth: 2, self: true, fallbackSel: 'section.hx-sg-responsive-frame5' },
      { key: 'safety',     label: '안전 시스템',          sel: '#hx-sg-safety' },
      { key: 'principle',  label: '수술 철학과 진료 기준', sel: '#hx-sg-principles' },
      { key: 'pain',       label: '통증 관리',            sel: '.hx-sg-pain-oval' },
      { key: 'daily',      label: '일상 회복 메시지',     sel: 'section.hx-sg-daily-comfort-banner' },
      { key: 'aftercare',  label: '예후 관리',            sel: '#hx-sg-aftercare' },
      { key: 'outro',      label: '지점 선택',            sel: '.hx-sg-cta-row' },
      /* 기존 section_index는 보존하고 추가 장비는 뒤에 붙인다. */
      { key: 'equipment4', label: '핵심 장비 4',          sel: '#hx-sg-equipment .hx-sg-equipment-card', nth: 3, self: true },
      { key: 'equipment5', label: '핵심 장비 5',          sel: '#hx-sg-equipment .hx-sg-equipment-card', nth: 4, self: true }
    ],
    seocho: [
      { key: 'hero',  label: '첫화면',   sel: 'section[class*="intro_backgra"]' },
      { key: 'map',   label: '지도',     sel: '#map_naver, .map_naver' },
      { key: 'vets',  label: '의료진',   sel: '#vets, #vets_M' },
      { key: 'phone', label: '전화문의', sel: '#phone' },
      { key: 'photo', label: '공간사진', sel: '#photo' }
    ],
    /* 일산 분원 — 파트 구성은 서초와 같지만 첫화면 섹션 클래스가 다르다
       (서초 intro_backgra / 일산 intro(ilsan)_backgra). 클래스 대신 앵커
       id 를 먼저 본다. 이 목록이 없으면 DEFS 가 비어 일산은 파트 도달이
       통째로 측정되지 않는다. */
    ilsan: [
      { key: 'hero',  label: '첫화면',   sel: '#intro, #intro_M, section[class*="intro_backgra"]' },
      { key: 'map',   label: '지도',     sel: '#map_naver, .map_naver' },
      { key: 'vets',  label: '의료진',   sel: '#vets, #vets_M' },
      { key: 'phone', label: '전화문의', sel: '#phone' },
      { key: 'photo', label: '공간사진', sel: '#photo' }
    ]
  };

  var PAGE = pageKey();
  var DEFS = SECTIONS[PAGE];
  if (!DEFS) { log('no section map for page =', PAGE, '- skip'); return; }

  function device() { return window.HelixVP ? HelixVP.device() : (window.innerWidth <= 767 ? 'mobile' : 'desktop'); }

  /* One page entry keeps the same identity/device through responsive changes.
     The page bootstrap creates this before requesting this shared tracker. */
  var internalContext = PAGE === 'internal_medicine' ? window.__helixInternalMedicineMeasure : null;
  function sectionContext(params, def) {
    if (!internalContext) return params;
    params.device = internalContext.device;
    params.content_type = 'section';
    params.content_id = 'hx-im-' + def.key;
    params.content_view_id = internalContext.viewId;
    return params;
  }

  /* 데스크탑/모바일 듀얼 마크업 — 같은 셀렉터가 2벌 존재하고 한쪽만 보인다.
     숨은 쪽이 관측되면 스크롤과 무관하게 오발사되므로 반드시 걸러낸다. */
  function isVisible(el) {
    if (!el || el.offsetParent === null) return false;
    var r = el.getClientRects();
    return !!(r && r.length);
  }

  /* 대표 요소 → 실제 관측 대상. 요소가 section 안에 있으면 그 section 을
     쓴다(섹션 전체 진입을 재려는 의도). section 이 없으면 요소 자체.
     ⚠ 정의에 self:true 를 주면 승격하지 않고 요소 자체를 본다. 페이지 전체가
       <section> 하나뿐인 곳(특화진료)에서 첫 파트가 그 하나를 차지해 버리면
       도달이 페이지 열자마자 발사되고 체류가 사실상 '페이지 전체 시간'이
       되어 page-time 과 같은 값이 된다 — 그 자리를 막는 스위치. */
  function resolve(el) {
    if (!el) return null;
    if (el.tagName && el.tagName.toLowerCase() === 'section') return el;
    return (el.closest && el.closest('section')) || el;
  }

  var fired = {};

  /* ── 그 파트가 페이지의 어디쯤에 있나 ────────────────────────────
     도달률은 아래로 갈수록 자연히 떨어진다. 그래서 "도달률이 낮다" 만으로는
     콘텐츠가 약한 건지 그냥 아래에 있어서 그런 건지 못 가린다(측정 보고서
     3-2). 파트의 위치를 같이 남겨두면 같은 깊이의 다른 파트끼리 비교할 수
     있어 그 구분이 가능해진다.
       depth_px   문서 맨 위에서 그 파트 상단까지 (픽셀)
       depth_vh   화면 몇 개쯤 내려가야 나오나 (소수 첫째자리)
       page_h     그 시점의 문서 전체 높이 — 페이지 길이가 바뀌어도 비교 가능
       depth_pct  문서 전체 중 몇 % 지점인가 */
  function depthOf(els) {
    var out = { depth_px: null, depth_vh: null, page_h: null, depth_pct: null };
    try {
      var el = null;
      for (var i = 0; i < (els || []).length; i++) {
        if (isVisible(els[i])) { el = els[i]; break; }
      }
      if (!el) el = (els || [])[0];
      if (!el || !el.getBoundingClientRect) return out;
      var top = el.getBoundingClientRect().top +
                (window.pageYOffset || document.documentElement.scrollTop || 0);
      var vh  = window.innerHeight || 1;
      var ph  = Math.max(
        document.documentElement.scrollHeight || 0,
        document.body ? document.body.scrollHeight : 0
      ) || 1;
      out.depth_px  = Math.round(top);
      out.depth_vh  = Math.round((top / vh) * 10) / 10;
      out.page_h    = Math.round(ph);
      out.depth_pct = Math.round((top / ph) * 100);
    } catch (e) {}
    return out;
  }

  function send(def) {
    if (internalContext && window.__helixNoMeasure) return;
    if (fired[def.key]) return;
    fired[def.key] = true;
    var name = PAGE + '_sec_' + def.key;
    var d = depthOf(def.els);
    var params = {
      item_type: 'section_reach',
      page: PAGE,
      device: device(),
      section_key: def.key,
      section_name: def.label,
      section_index: def.index,
      depth_px: d.depth_px,
      depth_vh: d.depth_vh,
      depth_pct: d.depth_pct,
      page_h: d.page_h,
      value: def.index
    };
    try {
      if (typeof window.gtag === 'function') {
        params.transport_type = 'beacon';
        window.gtag('event', name, sectionContext(params, def));
      } else if (window.dataLayer && typeof window.dataLayer.push === 'function') {
        params.event = name;
        window.dataLayer.push(params);
      }
      log('reached', name, params);
    } catch (e) { log('send error', e); }
  }

  /* ================================================================
     ② 체류시간 — 그 파트를 실제로 몇 초 보고 있었나
     ================================================================
     판정: 섹션이 화면의 40% 이상을 덮거나, 섹션 자신의 50% 이상이
     보이면 "보는 중". 두 조건을 OR 로 둔 이유 — 화면보다 긴 섹션은
     자신의 50% 가 절대 안 차고, 짧은 섹션은 화면 40% 를 못 채운다.

     자리 비움 제외: 탭을 다른 창으로 돌리거나(document.hidden),
     60초간 아무 조작이 없으면 타이머를 멈춘다. 안 그러면 창만 띄워두고
     자리를 뜬 시간이 통째로 체류로 잡혀 데이터가 무의미해진다.

     전송 시점: 페이지를 떠날 때(pagehide). 모바일에선 pagehide 가 안
     뜨는 경우가 많아 화면 숨김(visibilitychange) 에서도 보내되, 이미
     보낸 만큼을 뺀 '증가분' 만 보낸다 → 시트에서 그냥 합계 내면 총 체류.
     ================================================================ */
  var DWELL_MIN_MS = 1000;   /* 1초 미만은 '지나감' 으로 보고 기록 안 함 */
  var IDLE_MS      = 60000;  /* 60초간 조작 없으면 자리 비움으로 간주 */
  var TICK_MS      = 5000;   /* 주기 점검 — 가만히 있어도 자리 비움 감지 */

  /* [{ def, els: [...], total: 누적ms, since: 시작ts|null, sent: 전송한ms }] */
  var tracked = [];
  var dwellStarted = false;
  var lastActivity = Date.now();
  var docHidden = false;

  /* els 중 하나라도 '보는 중' 이면 true (데스크탑/모바일 듀얼 마크업 대응 —
     숨은 쪽은 rect 높이가 0 이라 자연히 탈락) */
  function viewing(els) {
    /* A mobile detail dialog covers the background and fixes body position.
       Its reading time must not accrue to whichever section moved behind it. */
    if (internalContext && document.querySelector('#hx-im-care-dialog[open]')) return false;
    var vh = window.innerHeight || document.documentElement.clientHeight || 0;
    if (!vh) return false;
    for (var i = 0; i < els.length; i++) {
      var r = els[i].getBoundingClientRect();
      if (!r.height || (internalContext && !isVisible(els[i]))) continue;
      var vis = Math.min(vh, r.bottom) - Math.max(0, r.top);
      if (vis <= 0) continue;
      if (vis / vh >= 0.4 || vis / r.height >= 0.5) return true;
    }
    return false;
  }

  /* 타이머 상태 재계산. forceOff 면 열린 타이머를 모두 닫는다. */
  function recompute(forceOff) {
    var t = Date.now();
    var idleAt = lastActivity + IDLE_MS;
    var awake = !(internalContext && window.__helixNoMeasure) && !docHidden && t < idleAt;
    /* 자리 비움으로 끊는 경우, '마지막 조작 + 60초' 까지만 체류로 인정 */
    var endMark = (!docHidden && t >= idleAt) ? Math.min(t, idleAt) : t;

    for (var i = 0; i < tracked.length; i++) {
      var d = tracked[i];
      /* For internal medicine, a dwell visit is always a reached visit. */
      var live = !forceOff && awake && (!internalContext || fired[d.def.key]) && viewing(d.els);
      if (live) {
        if (d.since === null) d.since = t;
      } else if (d.since !== null) {
        d.total += Math.max(0, endMark - d.since);
        d.since = null;
      }
    }
  }

  function sendDwell(def, ms) {
    if (internalContext && window.__helixNoMeasure) return;
    var name = PAGE + '_dwell_' + def.key;
    var sec = Math.round(ms / 1000);
    var d = depthOf(def.els);
    var params = {
      item_type: 'section_dwell',
      page: PAGE,
      device: device(),
      section_key: def.key,
      section_name: def.label,
      section_index: def.index,
      depth_px: d.depth_px,
      depth_vh: d.depth_vh,
      depth_pct: d.depth_pct,
      page_h: d.page_h,
      dwell_sec: sec,
      value: sec
    };
    try {
      if (typeof window.gtag === 'function') {
        params.transport_type = 'beacon';
        window.gtag('event', name, sectionContext(params, def));
      } else if (window.dataLayer && typeof window.dataLayer.push === 'function') {
        params.event = name;
        window.dataLayer.push(params);
      }
      log('dwell', name, sec + 's');
    } catch (e) { log('dwell send error', e); }
  }

  /* 누적분 중 아직 안 보낸 증가분만 전송 */
  function flush() {
    recompute(true);
    for (var i = 0; i < tracked.length; i++) {
      var d = tracked[i];
      var delta = d.total - d.sent;
      if (delta < DWELL_MIN_MS) continue;
      d.sent = d.total;
      sendDwell(d.def, delta);
    }
  }

  function initDwell() {
    if (!tracked.length || dwellStarted) return;
    dwellStarted = true;
    docHidden = !!document.hidden;

    var ticking = false;
    function onScroll() {
      lastActivity = Date.now();
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { ticking = false; recompute(false); });
    }
    function bump() { lastActivity = Date.now(); }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    var acts = ['mousemove', 'keydown', 'touchstart', 'click', 'wheel'];
    for (var i = 0; i < acts.length; i++) {
      window.addEventListener(acts[i], bump, { passive: true });
    }
    if (internalContext) {
      /* Recompute after the dialog handler has changed open/body/scroll state. */
      window.addEventListener('click', function () { requestAnimationFrame(function () { recompute(false); }); });
      document.addEventListener('close', function () { requestAnimationFrame(function () { recompute(false); }); }, true);
    }

    document.addEventListener('visibilitychange', function () {
      docHidden = !!document.hidden;
      if (docHidden) {
        flush();                    /* 모바일 이탈은 대개 여기서 잡힌다 */
      } else {
        lastActivity = Date.now();  /* 돌아왔으면 다시 켜기 */
        recompute(false);
      }
    });
    window.addEventListener('pagehide', flush);

    setInterval(function () { recompute(false); }, TICK_MS);
    recompute(false);               /* 첫 화면에 이미 걸쳐 있는 섹션 시작 */
    log('dwell tracking on for', tracked.length, 'sections');
  }

  function init() {
    /* 섹션 상단이 화면 아래 25% 선을 넘어오는 순간 = "이 파트를 봤다".
       화면에 살짝 걸치기만 한 상태에서 오발사되는 것을 막는 여유값. */
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        var e = entries[i];
        if (!e.isIntersecting) continue;
        if (internalContext && (document.hidden || document.querySelector('#hx-im-care-dialog[open]'))) continue;
        var def = e.target.__helixSecDef;
        if (!def || !isVisible(e.target)) continue;
        send(def);
        io.unobserve(e.target);
      }
      if (internalContext) recompute(false);
    }, { rootMargin: '0px 0px -25% 0px', threshold: 0 });

    function refreshTargets() {
      var changed = false;
      for (var i = 0; i < DEFS.length; i++) {
        var def = DEFS[i];
        def.index = i + 1;
        var nodes = document.querySelectorAll(def.sel);
        var nth = def.nth;
        if (!nodes.length && def.fallbackSel) {
          nodes = document.querySelectorAll(def.fallbackSel);
          nth = def.fallbackNth;
        }

        /* 옛 홈 heading 폴백 및 순서로 구분하는 기존 페이지 정의 */
        var picked = [];
        if (typeof nth === 'number') {
          if (nodes[nth]) picked.push(nodes[nth]);
        } else {
          picked = [].slice.call(nodes);
        }

        /* 듀얼 마크업이면 후보를 모두 관측해두고, 실제로 보이는 쪽이
           먼저 교차할 때 1회만 발사한다(fired 가드로 중복 차단). */
        var els = [];
        for (var j = 0; j < picked.length; j++) {
          var target = def.self ? picked[j] : resolve(picked[j]);
          /* ⚠️ 한 <section> 안에 여러 파트가 들어 있는 경우(홈: 지점 카드 +
             SVICC 배너 / 진료과목: 진료과 카드 5장) 승격하면 전부 같은
             section 을 가리킨다. 먼저 온 파트가 그 section 을 차지해 버려
             뒤 파트는 관측 대상이 0개가 되고, 도달·체류가 통째로 안 잡혔다.
             (실측: home_sec_svicc 0건 / services_sec_sg·di·oc·dt 전부 0건,
              반면 같은 기간 svicc 버튼 클릭은 22건 — 클릭은 있는데 도달이
              0인 모순으로 발각)
             그럴 땐 승격을 포기하고 요소 자체를 관측한다. 섹션 상단 대신
             그 파트 상단 기준이 되어 오히려 정확하다. */
          if (target && target.__helixSecDef && target.__helixSecDef !== def) {
            target = picked[j];
          }
          if (!target || (target.__helixSecDef && target.__helixSecDef !== def)) continue;
          target.__helixSecDef = def;
          if (els.indexOf(target) < 0) els.push(target);
        }
        var previous = def.els || [];
        if (previous.length === els.length && previous.every(function (el, index) { return el === els[index]; })) continue;
        /* 새 DOM으로 바꾸기 전에 기존 체류 증가분을 닫아 중복·유실을 막는다. */
        if (!changed) recompute(true);
        changed = true;
        for (var k = 0; k < previous.length; k++) if (els.indexOf(previous[k]) < 0) io.unobserve(previous[k]);
        for (var k = 0; k < els.length; k++) if (previous.indexOf(els[k]) < 0 && !fired[def.key]) io.observe(els[k]);
        def.els = els;
        var entry = null;
        for (var k = 0; k < tracked.length; k++) if (tracked[k].def === def) { entry = tracked[k]; break; }
        if (entry) entry.els = els;
        else if (els.length) tracked.push({ def: def, els: els, total: 0, since: null, sent: 0 });
      }
      initDwell();
      recompute(false);
      log('page =', PAGE, '| sections tracked =', tracked.length, '/', DEFS.length);
    }
    /* 클래스 후처리·지연 삽입·모바일 DOM 교체를 같은 정의에 연결한다.
       fired/total/sent는 재탐색 때 초기화하지 않고 타이머도 하나만 유지한다. */
    var pending = false;
    function scheduleRefresh() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; refreshTargets(); });
    }
    var mutations = typeof MutationObserver === 'function' ? new MutationObserver(scheduleRefresh) : null;
    function watch() {
      if (mutations) mutations.observe(document.body || document.documentElement, {
        childList: true, subtree: true, attributes: true, attributeFilter: ['class']
      });
    }
    refreshTargets();
    watch();
    if (internalContext) {
      function resumeReach() {
        requestAnimationFrame(function () {
          if (document.hidden || document.querySelector('#hx-im-care-dialog[open]')) return;
          DEFS.forEach(function (def) {
            if (fired[def.key]) return;
            (def.els || []).forEach(function (el) { io.unobserve(el); io.observe(el); });
          });
        });
      }
      document.addEventListener('close', resumeReach, true);
      document.addEventListener('visibilitychange', resumeReach);
    }
    window.addEventListener('load', scheduleRefresh, { once: true });
    window.addEventListener('resize', scheduleRefresh, { passive: true });
    window.addEventListener('pagehide', function () { if (mutations) mutations.disconnect(); });
    window.addEventListener('pageshow', function (event) {
      if (!event.persisted) return;
      docHidden = !!document.hidden;
      lastActivity = Date.now();
      watch();
      recompute(false);
      scheduleRefresh();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
