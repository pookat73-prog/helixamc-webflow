/* ================================================================
   COMING SOON TOAST

   동작:
   - data-coming-soon="1" (또는 단순 data-coming-soon) 어트리뷰트 가진
     모든 클릭 가능한 요소(앵커/버튼/래퍼)에 대해
   - 클릭 시 페이지 이동/기본동작 차단
   - PC: 마우스 커서 우하단에 "준비중입니다" 토스트 노출 → 0.9s 풀 노출 → 0.3s 페이드아웃
   - 모바일/터치: 화면 하단 중앙에 같은 토스트 (커서 없음)

   캡처 단계 리스너 사용 → Webflow가 붙인 다른 핸들러나 a[href] 기본 이동을
   확실히 가로챔. 마킹 요소 자체뿐 아니라 그 자손까지 click이 버블해도 동작.
   ================================================================ */

(function () {
  'use strict';

  if (window.__helixComingSoonToastInit) return;
  window.__helixComingSoonToastInit = true;

  var ATTR        = 'data-coming-soon';
  var EXEMPT_ATTR = 'data-coming-soon-exempt';
  var TEXT = '준비중입니다';
  var SHOW_MS = 900;   /* 풀 노출 시간 */
  var FADE_MS = 300;   /* 페이드아웃 시간 (CSS transition과 일치) */
  var CURSOR_OFFSET_X = 14;  /* 커서 우측 오프셋 */
  var CURSOR_OFFSET_Y = 18;  /* 커서 하단 오프셋 */

  var toast = null;
  var hideTimer = null;
  var fadeTimer = null;

  /* 터치 환경 감지 — 마지막 입력이 touch였으면 모바일 토스트로,
     아니면 mouse 좌표 기준 토스트 */
  var lastInputType = 'mouse';
  function markPointerType(e) {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      lastInputType = 'touch';
    } else if (e.pointerType === 'mouse') {
      lastInputType = 'mouse';
    }
  }

  function ensureToast() {
    if (toast && toast.isConnected) return toast;
    toast = document.createElement('div');
    toast.className = 'helix-coming-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.textContent = TEXT;
    document.body.appendChild(toast);
    return toast;
  }

  function clampToViewport(x, y, w, h) {
    var pad = 6;
    var maxX = window.innerWidth  - w - pad;
    var maxY = window.innerHeight - h - pad;
    if (x > maxX) x = maxX;
    if (y > maxY) y = maxY;
    if (x < pad) x = pad;
    if (y < pad) y = pad;
    return { x: x, y: y };
  }

  function showAt(clientX, clientY, useCursor) {
    var t = ensureToast();

    /* 이전 타이머 클리어 — 빠르게 여러 번 누르면 위치만 갱신 */
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    if (fadeTimer) { clearTimeout(fadeTimer); fadeTimer = null; }

    if (useCursor) {
      t.classList.remove('is-mobile');
      t.classList.add('is-cursor');
      /* 측정용으로 잠깐 보이게 (clipped to bottom-right corner first) */
      t.style.left = '-9999px';
      t.style.top  = '-9999px';
      t.classList.add('is-visible');
      var rect = t.getBoundingClientRect();
      var pos  = clampToViewport(
        clientX + CURSOR_OFFSET_X,
        clientY + CURSOR_OFFSET_Y,
        rect.width,
        rect.height
      );
      t.style.left = pos.x + 'px';
      t.style.top  = pos.y + 'px';
    } else {
      t.classList.remove('is-cursor');
      t.classList.add('is-mobile');
      t.style.left = '';
      t.style.top  = '';
      /* 다음 frame에 visible 클래스 적용 → transform/opacity 트랜지션 동작 */
      requestAnimationFrame(function () { t.classList.add('is-visible'); });
    }

    /* 풀 노출 후 페이드아웃, 페이드아웃 끝나면 토스트는 DOM에 남기지만 invisible */
    hideTimer = setTimeout(function () {
      t.classList.remove('is-visible');
      fadeTimer = setTimeout(function () {
        /* 정리: 위치 리셋 (다음 등장 시 깜빡임 방지) */
        t.style.left = '-9999px';
        t.style.top  = '-9999px';
      }, FADE_MS);
    }, SHOW_MS);
  }

  /* 라이브 지점 패턴 — 마킹 레이스/셀렉터 미스매치 폴백.
     클릭 시점에 카드 텍스트가 이 패턴을 포함하면 토스트 차단 (페이지 이동 전용). */
  var LIVE_BRANCH_PATTERN = /서초|2135-9119|일산|고양시|덕양구|978-7575/;
  var LIVE_BRANCH_CARD_SEL = '.home_branch-card, .flex-block-22 > .div-block-151';

  /* 이미 열려 있는 페이지로 가는 링크는 토스트로 막지 않는다.

     배경: 버튼 컴포넌트("메인페이지 버튼")에 data-coming-soon="1" 이
     컴포넌트 수준으로 박혀 있어 그 버튼을 쓰는 모든 자리가 한꺼번에 막힌다.
     Webflow 컴포넌트 인스턴스는 속성을 따로 덮어쓸 수 없어서
     (set_attributes → "does not support attributes"), 버튼마다 끄고 켜는 게
     불가능하다. 그래서 "무슨 버튼인가" 대신 "어디로 가는 링크인가"로 판정.

     아직 비공개인 페이지는 아래 목록에 없으므로 그대로 토스트가 뜬다.
     페이지를 열 때마다 여기 한 줄 추가. */
  var LIVE_PATHS = ['/symptoms', '/specialty-care', '/seocho', '/ilsan'];

  function isLivePathLink(node) {
    if (!node || !node.closest) return false;
    var a = node.closest('a[href]');
    if (!a) return false;
    var u;
    try { u = new URL(a.getAttribute('href'), location.href); } catch (_) { return false; }
    if (u.origin !== location.origin) return false;
    return LIVE_PATHS.indexOf(u.pathname.replace(/\/$/, '')) !== -1;
  }

  function findBlockedTarget(node) {
    /* 업프론트: 클릭 타겟에서 가장 가까운 라이브 지점 카드 조상이 있고
       텍스트가 라이브 패턴이면 즉시 토스트 차단 (마킹 레이스 무관). */
    if (node && node.closest) {
      var liveCard = node.closest(LIVE_BRANCH_CARD_SEL);
      if (liveCard && LIVE_BRANCH_PATTERN.test(liveCard.textContent || '')) return null;
    }
    /* 열려 있는 페이지로 가는 링크면 컴포넌트 마킹과 무관하게 이동시킨다 */
    if (isLivePathLink(node)) return null;
    /* click target에서 위로 올라가며 data-coming-soon 마킹된 조상 찾기.
       단, 더 가까운 조상이 data-coming-soon-exempt 면 차단 안 함
       (예: branch-card 의 copy 버튼 / tel 링크는 카드 자체 마킹과 무관하게 동작) */
    var el = node;
    while (el && el !== document.body && el.nodeType === 1) {
      if (el.hasAttribute && el.hasAttribute(EXEMPT_ATTR)) return null;
      /* 라이브 지점 카드(서초 등 data-helix-link) 는 페이지 이동 전용 —
         마킹 레이스로 data-coming-soon 이 남아도 토스트는 띄우지 않음 */
      if (el.hasAttribute && el.hasAttribute('data-helix-link')) return null;
      /* 폴백: 마킹이 안 됐어도 라이브 지점 카드 텍스트면 토스트 차단 */
      if (el.matches && el.matches(LIVE_BRANCH_CARD_SEL) &&
          LIVE_BRANCH_PATTERN.test(el.textContent || '')) return null;
      if (el.hasAttribute && el.hasAttribute(ATTR)) {
        var v = el.getAttribute(ATTR);
        /* 빈 값/"1"/"true"는 활성화로 간주, "0"/"false"는 비활성 */
        if (v === null || v === '' || v === '1' || v === 'true') return el;
        if (v !== '0' && v !== 'false') return el;  /* 그 외 값도 활성 */
        return null;
      }
      el = el.parentElement;
    }
    return null;
  }

  /* ── 준비중 클릭 측정 ────────────────────────────────────────────
     여태 토스트만 뜨고 기록이 한 줄도 안 남던 자리. "아직 안 연 기능인데도
     눌러본 수요" 를 잡으려고 클릭마다 GA4 이벤트를 쏜다. window.gtag
     (ga4-base) 에 편승 → 스테이징(*.webflow.io)에선 no-op stub 이라
     자동으로 아무 것도 안 나감(별도 도메인 게이트 불필요).

     ⚠️ 햄버거 메뉴 항목은 hamburger.js 가 menu_nav_click(coming_soon:1) 도
        따로 쏜다. 두 이벤트는 묻는 게 달라(메뉴에서 어디로 갔나 / 준비중인데
        눌린 수요) 일부러 둘 다 남기되, 시트에서 두 표를 더하면 메뉴 클릭이
        두 번 세어진다. 합산할 땐 area='menu' 를 한쪽에서 빼고 더할 것. */
  function csPage() {
    var p = (location.pathname || '/').toLowerCase();
    if (/discover/.test(p))            return 'discover';
    if (/seocho|seoco/.test(p))        return 'seocho';
    if (/emergency|symptoms/.test(p))  return 'emergency';
    if (/specialty/.test(p))           return 'specialty';
    if (/services/.test(p))            return 'services';
    if (/faq/.test(p))                 return 'faq';
    return 'home';
  }
  var CS_PAGE = csPage();

  function csText(el) {
    return ((el && (el.innerText || el.textContent)) || '').replace(/\s+/g, ' ').trim();
  }

  /* 어느 자리에서 눌렀나 — 시트에서 사람이 바로 읽히게 굵직하게만 나눔 */
  function csArea(el) {
    if (!el || !el.closest) return 'other';
    if (el.closest('.hx-menu-overlay'))          return 'menu';
    if (el.closest('.bt-box-2'))                 return 'home_specialty_cta';
    if (el.closest(LIVE_BRANCH_CARD_SEL))        return 'branch_card';
    if (el.closest('.just-box_qqqqqqq'))         return 'deck_card';
    if (el.closest('header, .header, nav, [class*="navbar" i]')) return 'header';
    if (el.closest('footer, .footer'))           return 'footer';
    return 'other';
  }

  /* 라벨 — 마킹된 요소가 사진 링크라 글자가 없을 수 있어(지점 카드의 이미지
     링크 등) 가까운 카드/버튼까지 올라가 글자를 줍는다. 지점 카드는 카드 전체
     글이 딸려와 라벨이 길어지므로 지점 이름으로 갈음. */
  function csLabel(el) {
    var s = csText(el);
    if (!s && el && el.closest) {
      var host = el.closest(LIVE_BRANCH_CARD_SEL + ', .just-box_qqqqqqq, .bt-box-2, [class*="button" i]');
      if (host) s = csText(host);
    }
    if (/일산|고양시|덕양구|978-7575/.test(s)) return '일산 분원';
    if (/서초|2135-9119/.test(s))              return '서초 본원';
    return s.slice(0, 40);
  }

  function trackComingSoon(el) {
    try {
      var d = window.HelixVP ? HelixVP.device() : (window.innerWidth <= 767 ? 'mobile' : 'desktop');
      var label = csLabel(el);
      var p = {
        item_type: 'coming_soon_click',
        page: CS_PAGE,
        device: d,
        area: csArea(el),
        label: label,
        value: label
      };
      var name = 'coming_soon_click_' + d;
      if (typeof window.gtag === 'function') {
        p.transport_type = 'beacon';
        window.gtag('event', name, p);
      } else if (window.dataLayer && typeof window.dataLayer.push === 'function') {
        p.event = name;
        window.dataLayer.push(p);
      }
    } catch (err) {}
  }

  function handleClick(e) {
    var target = findBlockedTarget(e.target);
    if (!target) return;

    /* preventDefault 만으로 a[href] 기본 이동 차단 충분.
       stopPropagation 은 일부러 호출하지 않음 — 헤더 햄버거 메뉴처럼
       링크 click 시 자체 닫기 핸들러가 필요한 경우(hamburger.js 의 closeMenu)
       가 정상 동작하도록 이벤트 버블을 살려둠. */
    e.preventDefault();

    /* 토스트가 실제로 뜨는 클릭만 측정 (라이브로 푼 링크는 위에서 이미 return) */
    trackComingSoon(target);

    /* 마지막 입력이 mouse면 커서 옆 토스트, 아니면(터치/펜) 화면 하단 토스트 */
    var useCursor = (lastInputType === 'mouse');

    showAt(e.clientX, e.clientY, useCursor);
  }

  function init() {
    /* pointer 종류 추적 (mouse/touch/pen 구분) */
    if (window.PointerEvent) {
      document.addEventListener('pointerdown', markPointerType, true);
    } else {
      document.addEventListener('touchstart', function () { lastInputType = 'touch'; }, true);
      document.addEventListener('mousedown',  function () { lastInputType = 'mouse'; }, true);
    }

    /* capture 단계로 등록 → Webflow의 다른 click 핸들러보다 먼저 가로챔 */
    document.addEventListener('click', handleClick, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();


/* ================================================================
   COMING SOON MARKER — 준비중 토스트 대상 요소 자동 마킹
   대상 (홈):
     · .bt-box-2 / .bt-box-3 / .bt-box-4 — 특화진료 / 응급 / SVIC CTA
     · .home_branch-card / .flex-block-22 > .div-block-151
       — 지점 카드 (서초/일산/SVICC, legacy + 현재 Webflow DOM)
     · .just-box_qqqqqqq — 섹션3 카드덱 카드들 ("+" 버튼 포함)
   면제 (마커가 박혀도 기존 동작 유지):
     · .copy-text-button — 주소 복사
     · a[href^="tel:"] — 전화 링크
     · a[href^="mailto:"] — 메일 링크 (footer.js 가 별도 처리)
   ================================================================ */
(function () {
  'use strict';

  if (window.__helixComingSoonMarkerInit) return;
  window.__helixComingSoonMarkerInit = true;

  var COMING_SELECTORS = [
    /* .bt-box-2 (특화진료 CTA) — /specialty-care 연결 완료, 준비중 해제 (FORCE_RELEASE_SELECTORS) */
    /* .bt-box-3 (응급내원이 필요한 증상 CTA) — 사용자 지시로 준비중 해제, Webflow href 그대로 사용 */
    /* .bt-box-4 (SVIC CTA) — 사용자 지시로 준비중 해제, Webflow href 그대로 사용 */
    '.home_branch-card',
    '.flex-block-22 > .div-block-151',
    '.just-box_qqqqqqq'
  ];
  var EXEMPT_SELECTORS = [
    '.copy-text-button',
    'a[href^="tel:"]',
    'a[href^="mailto:"]'
  ];
  /* 지점 카드 중 "라이브" 처리할 카드 (준비중 해제 + 클릭 시 페이지 이동).
     식별: 카드 텍스트에 매칭 패턴 포함 시 해당 URL 로 이동. */
  var LIVE_BRANCH_CARDS = [
    { match: /서초|2135-9119/, url: '/seocho', label: '서초본원' },
    { match: /일산|고양시|덕양구|978-7575/, url: '/ilsan', label: '일산분원' }
  ];
  var BRANCH_CARD_SEL = '.home_branch-card, .flex-block-22 > .div-block-151';
  var LIVE_ATTR = 'data-helix-link';

  function detectLiveBranch(card) {
    var txt = (card.textContent || '').replace(/\s+/g, ' ');
    for (var i = 0; i < LIVE_BRANCH_CARDS.length; i++) {
      if (LIVE_BRANCH_CARDS[i].match.test(txt)) return LIVE_BRANCH_CARDS[i];
    }
    return null;
  }

  function markLiveBranchCards() {
    document.querySelectorAll(BRANCH_CARD_SEL).forEach(function (card) {
      var live = detectLiveBranch(card);
      if (!live) return;
      /* 준비중 마킹 해제 (혹시 박혔어도 제거) */
      if (card.hasAttribute('data-coming-soon')) card.removeAttribute('data-coming-soon');
      /* 라이브 링크 어트리뷰트 + 커서 + 클릭 가능 표시 */
      if (card.getAttribute(LIVE_ATTR) !== live.url) {
        card.setAttribute(LIVE_ATTR, live.url);
        card.style.cursor = 'pointer';
      }
    });
  }

  /* 헤더 1차 네비 탭 라이브 링크 — 텍스트 정확 매칭.
     헤더의 "진료과목" 같은 Webflow 네이티브 링크는 컴포넌트에 data-coming-soon 이
     박혀 준비중 토스트만 떴음. 텍스트가 정확히 일치하면 data-coming-soon 을 떼고
     data-helix-link 를 걸어 클릭 시 해당 페이지로 이동(handleLiveCardClick 가 처리). */
  var LIVE_NAV = [
    { text: '진료과목', url: '/services' },
    /* 헤더와 햄버거 메뉴 양쪽 모두 텍스트가 '특화진료' 라 이 한 줄로 둘 다 열린다. */
    { text: '특화진료', url: '/specialty-care' },
    /* 일산 분원 — 페이지 개설 완료. 헤더·햄버거·소개 페이지 CTA 등 글자가
       '일산 분원'/'일산분원' 인 링크를 모두 /ilsan 로 연다 (띄어쓰기 두 형태 모두). */
    { text: '일산 분원', url: '/ilsan' },
    { text: '일산분원', url: '/ilsan' }
  ];

  /* 이미 그 페이지로 가는 "살아있는" 링크인가 (예: 햄버거 메뉴의 '일산 분원'
     href="/ilsan"). 이런 링크는 승격하지 않는다 — 승격하면 아래
     handleLiveCardClick 이 stopPropagation 을 불러, 링크 자체에 붙은 핸들러
     (햄버거 메뉴의 GA 전송·메뉴 닫기 등)가 실행되지 않기 때문. */
  function pointsToSamePage(el, url) {
    if (!el || el.tagName !== 'A') return false;
    if (el.hasAttribute('data-coming-soon')) return false;
    var href = el.getAttribute('href');
    if (!href || href === '#') return false;
    try {
      var u = new URL(href, location.href);
      if (u.origin !== location.origin) return false;
      return u.pathname.replace(/\/$/, '') === url.replace(/\/$/, '');
    } catch (_) { return false; }
  }

  /* 글자만 같아도 승격되면 곤란한 자리 — "여기는 계속 준비중으로 둬라" 표식.
     (예: 소개 페이지 원장 의료진 카드의 '일산 분원' 라벨. 헤더·햄버거의
      같은 글자 링크는 그대로 /ilsan 로 열리고, 이 자리만 안내가 뜬다.) */
  var LOCK_ATTR = 'data-coming-soon-lock';

  function markLiveNav() {
    var cands = document.querySelectorAll('a,[data-coming-soon]');
    Array.prototype.forEach.call(cands, function (el) {
      if (el.hasAttribute(LOCK_ATTR)) return;
      var txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      for (var i = 0; i < LIVE_NAV.length; i++) {
        if (txt !== LIVE_NAV[i].text) continue;
        if (pointsToSamePage(el, LIVE_NAV[i].url)) continue;
        if (el.hasAttribute('data-coming-soon')) el.removeAttribute('data-coming-soon');
        if (el.getAttribute(LIVE_ATTR) !== LIVE_NAV[i].url) {
          el.setAttribute(LIVE_ATTR, LIVE_NAV[i].url);
          el.style.cursor = 'pointer';
        }
      }
    });
  }

  /* 헤더 '지점안내' 탭 → 홈 맨 밑 지점 카드 섹션으로 이동.
     - 홈이면 부드럽게 스크롤, 다른 페이지면 홈(?to=branches)으로 이동 후 로드 시 스크롤.
     - 텍스트 공백 무시 매칭('지점 안내'/'지점안내' 모두). */
  var BRANCH_SCROLL_ATTR = 'data-helix-scroll';
  function isHomePath() { return /^\/(index\.html)?$/i.test(location.pathname); }
  function markBranchNav() {
    document.querySelectorAll('a,[data-coming-soon]').forEach(function (el) {
      if ((el.textContent || '').replace(/\s+/g, '') !== '지점안내') return;
      if (el.hasAttribute('data-coming-soon')) el.removeAttribute('data-coming-soon');
      if (!el.hasAttribute(BRANCH_SCROLL_ATTR)) {
        el.setAttribute(BRANCH_SCROLL_ATTR, '1');
        el.style.cursor = 'pointer';
      }
      /* 측정 점검 오버레이(?ga-inspect=1)가 네모를 그릴 자리 표시 */
      if (!el.getAttribute(HDR_GA_ATTR)) el.setAttribute(HDR_GA_ATTR, 'branch');
    });
  }
  function scrollToBranchSection() {
    var t = document.querySelector(BRANCH_CARD_SEL);
    if (!t) return false;
    var sec = (t.closest && t.closest('section')) || t;
    sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return true;
  }
  function handleBranchNavClick(e) {
    var el = e.target;
    while (el && el !== document.body && el.nodeType === 1) {
      if (el.hasAttribute && el.hasAttribute(BRANCH_SCROLL_ATTR)) {
        e.preventDefault();
        e.stopPropagation();
        /* 측정 — 이 탭만 여태 이벤트가 아예 없어서, 지점을 찾으러 누른
           사람이 한 명도 기록되지 않았다. 여기서 직접 쏜다(아래 document
           리스너에 맡기지 않는 이유: 바로 위에서 stopPropagation 을 부르고,
           홈에서는 페이지 이동 없이 스크롤만 하기 때문). */
        hxHeaderGa('header_branch_click', el, '지점안내');
        if (isHomePath()) scrollToBranchSection();
        else window.location.href = '/?to=branches';
        return;
      }
      el = el.parentElement;
    }
  }
  document.addEventListener('click', handleBranchNavClick, true);
  function maybeScrollBranchOnLoad() {
    if (!isHomePath() || !/[?&]to=branches/.test(location.search)) return;
    var n = 0;
    var iv = setInterval(function () {
      if (scrollToBranchSection() || ++n >= 40) {
        clearInterval(iv);
        try { history.replaceState(null, '', location.pathname); } catch (e) {}
      }
    }, 150);
  }

  /* ── 헤더 GA 측정 (전 페이지 공통 헤더) ──
     홈 로고 / 진료과목 / 특화진료 탭 클릭에 전용 GA 이벤트를 붙인다.
     window.gtag(ga4-base) 에 편승 → 스테이징(*.webflow.io)에선 no-op stub 이라
     자동 비활성(측정 안 감). 실제 발사는 아래 document 캡처 리스너가 담당하고,
     여기선 인스펙터 네모용 마커(data-hx-hdr-ga)만 부여한다.
       - 로고: 헤더 안에서 홈(/)으로 가는, 이미지 품은 링크
       - 진료과목: markLiveNav 가 승격한 data-helix-link="/services" 요소
       - 특화진료: 같은 방식으로 승격된 data-helix-link="/specialty-care" 요소.
         이 탭만 여태 빠져 있어 헤더에서 특화진료로 들어간 사람이 한 명도
         기록되지 않았다(로고·진료과목은 잡히는데 특화진료만 0건).
         ⚠ 햄버거 메뉴의 '특화진료' 는 이미 href="/specialty-care" 인 진짜
           링크라 markLiveNav 가 승격하지 않는다(pointsToSamePage) → 여기
           마커가 안 붙고 hamburger.js 의 menu_specialty_click 만 발사된다.
           헤더 탭과 메뉴 항목이 이중으로 세어질 일이 없다. */
  /* 예전엔 이 두 이벤트를 빈 객체 {} 로 쏴서, 헤더 클릭이 기록은 남는데
     "어느 페이지에서 / 무엇을 / 어느 기기로" 눌렀는지가 하나도 안 남았다.
     다른 클릭 이벤트와 같은 칸(page·device·link_text·link_url·value)을 채운다.
     헤더 링크는 누르는 즉시 페이지가 넘어가므로 beacon 으로 보내 유실 방지. */
  /* ⚠️ 이 덩어리는 위 준비중 토스트와 다른 IIFE 안에 있다 → 그쪽의 csText /
     CS_PAGE 를 그대로 부르면 ReferenceError 로 죽는다. 실제로 그렇게 돼 있어
     헤더 클릭 이벤트(로고·진료과목)가 gtag 에 닿기 전에 매번 예외로 끊겼고,
     기록이 한 줄도 남지 않았다. 여기 쓸 helper 를 이 IIFE 안에 따로 둔다.
     (판정 규칙은 위쪽 csText/csPage 와 동일하게 유지 — page 값이 갈리면
      시트에서 합산이 안 된다.) */
  function hxText(el) {
    return ((el && (el.innerText || el.textContent)) || '').replace(/\s+/g, ' ').trim();
  }
  function hxPage() {
    var p = (location.pathname || '/').toLowerCase();
    if (/discover/.test(p))            return 'discover';
    if (/seocho|seoco/.test(p))        return 'seocho';
    if (/emergency|symptoms/.test(p))  return 'emergency';
    if (/specialty/.test(p))           return 'specialty';
    if (/services/.test(p))            return 'services';
    if (/faq/.test(p))                 return 'faq';
    return 'home';
  }
  var HX_PAGE = hxPage();

  function hxHeaderGa(name, el, fallbackLabel) {
    if (typeof window.gtag !== 'function') return;
    var a = (el && el.closest) ? (el.closest('a') || el) : null;
    /* 로고는 이미지 링크라 글자가 없다 → fallbackLabel 로 갈음 */
    var label = hxText(a) || fallbackLabel || '';
    window.gtag('event', name, {
      item_type: 'header_nav',
      page: HX_PAGE,
      device: window.HelixVP ? HelixVP.device() : (window.innerWidth <= 767 ? 'mobile' : 'desktop'),
      link_text: label,
      link_url: (a && a.getAttribute && a.getAttribute('href')) || '',
      value: label,
      transport_type: 'beacon'
    });
  }
  /* 헤더는 한 페이지에 둘 이상 있다 — 데스크톱용 <header.header> 와 모바일용
     <header.header_mobile> 가 둘 다 DOM 에 들어 있고 화면 폭으로 한쪽만 보인다.
     예전엔 '첫 번째 하나'만 훑어서, 나머지 한쪽(주로 모바일)의 로고 클릭은
     영영 기록되지 않았다. 전부 훑는다. */
  function hxHeaderRoots() {
    var found = document.querySelectorAll('header, .navbar1_component, [class*="navbar" i], nav');
    return [].slice.call(found);
  }

  /* 로고인가 — href 로 판정하지 않는다.
     실제 헤더의 로고 링크는 Webflow 에서 링크가 비어 있고(linkType none),
     모바일 로고 이미지는 alt 도 클래스도 'logo' 와 무관하다. 그래서 예전
     조건('홈으로 가는 href' + 이미지)에 한 번도 걸리지 않아 로고 클릭이
     통째로 기록되지 않았다.
     대신 생김새로 가린다 — 헤더 안에서 '이미지만 있고 글자가 없는 링크'.
     메뉴 탭(진료과목·특화진료)은 글자뿐이고, 지점안내는 핀 아이콘이 있지만
     '지점안내' 글자가 있어 자연히 걸러진다. 그래도 헤더마다 첫 번째 하나만
     로고로 인정해, 아이콘 링크가 더 있어도 오인하지 않는다. */
  function hxIsLogoLink(a) {
    if (!a || a.tagName !== 'A') return false;
    if (a.hasAttribute('data-coming-soon')) return false;
    if (a.hasAttribute(LIVE_ATTR) || a.hasAttribute(BRANCH_SCROLL_ATTR)) return false;
    if (!a.querySelector('img, svg')) return false;
    if (hxText(a)) return false;                 /* 글자가 있으면 로고가 아니다 */
    return true;
  }
  function hxIsHomeHref(a) {
    var href = a.getAttribute('href');
    if (href == null) return false;
    if (href === '/' || /^\/(index\.html)?$/i.test(href)) return true;
    try {
      var u = new URL(a.href, location.href);
      return u.origin === location.origin && /^\/(index\.html)?$/i.test(u.pathname);
    } catch (e) { return false; }
  }
  var HDR_GA_ATTR = 'data-hx-hdr-ga';
  /* 로고 → 홈. Webflow 헤더의 로고 링크는 주소가 비어 있어(linkType none)
     눌러도 아무 일도 안 났다. 로고는 홈으로 가는 게 관례라 사용자 지시로 붙인다.
     Designer 에서 고치면 Publish 가 필요해 손대지 않은 다른 작업까지 함께
     나가므로, 헤더 탭을 실제 링크로 승격하는 markLiveNav 와 같은 방식으로
     여기서 붙인다.
     ⚠ 이미 주소가 있는 로고는 건드리지 않는다 — 나중에 Designer 에서 링크를
       넣으면 그쪽이 이긴다. */
  function ensureLogoHome(a) {
    var href = a.getAttribute('href');
    if (href && href !== '#') return;
    a.setAttribute('href', '/');
    a.style.cursor = 'pointer';
  }

  function markHeaderGa() {
    hxHeaderRoots().forEach(function (header) {
      /* 헤더 안에 또 다른 네비 컨테이너(.navbar1_component 등)가 들어 있으면
         같은 헤더를 두 번 훑게 된다. 이미 이 안에서 로고를 찾았으면 건너뛴다
         — 안 그러면 두 번째 훑기에서 엉뚱한 아이콘 링크가 로고로 찍힌다. */
      if (header.querySelector('[' + HDR_GA_ATTR + '="logo"]')) return;
      var anchors = header.querySelectorAll('a');
      var claimed = false;                        /* 헤더당 로고 하나만 */
      Array.prototype.forEach.call(anchors, function (a) {
        if (claimed || a.getAttribute(HDR_GA_ATTR)) return;
        var byHref = hxIsHomeHref(a) && (a.querySelector('img,svg') || /logo/i.test(a.className || ''));
        if (byHref || hxIsLogoLink(a)) {
          a.setAttribute(HDR_GA_ATTR, 'logo');
          ensureLogoHome(a);
          claimed = true;
        }
      });
    });
    /* 진료과목 링크는 data-helix-link="/services" 로 유일 식별(헤더 스코프 불필요) */
    var svc = document.querySelectorAll('[' + LIVE_ATTR + '="/services"]');
    Array.prototype.forEach.call(svc, function (el) {
      if (!el.getAttribute(HDR_GA_ATTR)) el.setAttribute(HDR_GA_ATTR, 'services');
    });
    /* 특화진료 탭도 같은 방식 — data-helix-link="/specialty-care" 로 식별 */
    var spc = document.querySelectorAll('[' + LIVE_ATTR + '="/specialty-care"]');
    Array.prototype.forEach.call(spc, function (el) {
      if (!el.getAttribute(HDR_GA_ATTR)) el.setAttribute(HDR_GA_ATTR, 'specialty');
    });
  }
  /* 발사 리스너 — document 캡처. handleLiveCardClick 이 진료과목 클릭에서
     stopPropagation 을 부르지만, 그건 "다른 타깃으로의 전파"만 막을 뿐
     document 에 걸린 형제 캡처 리스너는 그대로 실행되므로 여기서 안전하게 발사. */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var hdrLogo = t.closest('[' + HDR_GA_ATTR + '="logo"]');
    if (hdrLogo) { hxHeaderGa('header_logo_home', hdrLogo, '로고'); return; }
    var hdrSvc = t.closest('[' + HDR_GA_ATTR + '="services"]');
    if (hdrSvc) { hxHeaderGa('header_services_click', hdrSvc, '진료과목'); return; }
    var hdrSpc = t.closest('[' + HDR_GA_ATTR + '="specialty"]');
    if (hdrSpc) hxHeaderGa('header_specialty_click', hdrSpc, '특화진료');
  }, true);

  /* Webflow Designer 컴포넌트 정의/인스턴스에 custom attribute 로 박혀 있는
     data-coming-soon 을 떼어내야 하는 라이브 셀렉터.
     셀렉터에 매칭되는 element 와 그 자손 anchor 의 data-coming-soon 제거. */
  var FORCE_RELEASE_SELECTORS = [
    '.bt-box-2',  /* 특화진료 CTA — /specialty-care 연결 완료 */
    '.bt-box-3',  /* 응급내원이 필요한 증상 CTA — 컴포넌트 정의에 박힌 attr */
    '.bt-box-4'   /* SVIC CTA — 동일 컴포넌트 사용 */
  ];

  function forceRelease() {
    FORCE_RELEASE_SELECTORS.forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (el) {
        if (el.hasAttribute('data-coming-soon')) el.removeAttribute('data-coming-soon');
        el.querySelectorAll('[data-coming-soon]').forEach(function (sub) {
          sub.removeAttribute('data-coming-soon');
        });
      });
    });
  }

  function mark() {
    COMING_SELECTORS.forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (el) {
        if (!el.hasAttribute('data-coming-soon')) {
          el.setAttribute('data-coming-soon', '1');
        }
      });
    });
    /* Webflow Designer 에서 박은 attribute 강제 해제 (mark 뒤에 실행) */
    forceRelease();
    EXEMPT_SELECTORS.forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (el) {
        if (!el.hasAttribute('data-coming-soon-exempt')) {
          el.setAttribute('data-coming-soon-exempt', '1');
        }
      });
    });
    /* 라이브 지점 카드는 마킹 직후 해제 (mark 가 박은 data-coming-soon 제거) */
    markLiveBranchCards();
    /* 헤더 "진료과목" 등 1차 네비 탭 → 실제 페이지 링크로 승격 */
    markLiveNav();
    /* 헤더 "지점안내" 탭 → 홈 지점 카드 섹션 스크롤 이동으로 승격 */
    markBranchNav();
    /* 헤더 홈 로고 / 진료과목 탭 → GA 측정 마커 부여 */
    markHeaderGa();
  }

  /* 라이브 지점 카드 클릭 → 페이지 이동.
     capture 단계로 등록해 Webflow IX2 click 보다 먼저 처리.
     단, 카드 내부 exempt 요소(주소 복사 버튼 / tel 링크 / mailto) 는 자기 동작 유지. */
  function handleLiveCardClick(e) {
    /* 업프론트 폴백: 가장 가까운 지점 카드 조상 + 라이브 패턴 일치 시 즉시 이동 */
    if (e.target && e.target.closest) {
      if (e.target.closest('[data-coming-soon-exempt]')) return;
      var liveCard = e.target.closest(BRANCH_CARD_SEL);
      if (liveCard) {
        var live = detectLiveBranch(liveCard);
        if (live) {
          e.preventDefault();
          e.stopPropagation();
          window.location.href = live.url;
          return;
        }
      }
    }
    var el = e.target;
    while (el && el !== document.body && el.nodeType === 1) {
      if (el.hasAttribute && el.hasAttribute('data-coming-soon-exempt')) return;
      if (el.hasAttribute && el.hasAttribute(LIVE_ATTR)) {
        var url = el.getAttribute(LIVE_ATTR);
        if (url) {
          e.preventDefault();
          e.stopPropagation();
          window.location.href = url;
        }
        return;
      }
      /* 폴백: 마킹이 안 됐어도 라이브 지점 카드 텍스트면 직접 이동 */
      if (el.matches && el.matches(BRANCH_CARD_SEL)) {
        var live = detectLiveBranch(el);
        if (live) {
          e.preventDefault();
          e.stopPropagation();
          window.location.href = live.url;
          return;
        }
      }
      el = el.parentElement;
    }
  }
  document.addEventListener('click', handleLiveCardClick, true);

  function start() {
    mark();
    /* 카드덱은 card-stack.js 가 DOM 을 옮긴 후 다시 마킹 필요 */
    var n = 0;
    var iv = setInterval(function () {
      mark();
      if (++n >= 20) clearInterval(iv);
    }, 250);
    /* 홈 진입 시 ?to=branches 면 지점 카드 섹션으로 스크롤 */
    maybeScrollBranchOnLoad();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
  window.addEventListener('load', start);
})();

/* Home branch quick access. Preserve the existing SVG / animation algorithms. */
(function () {
  'use strict';
  if (!/^\/(index\.html)?$/i.test(location.pathname)) return;

  /* Loaded before section1 / divider / sections-animations by home/bootstrap.
     Keep Webflow's visual classes and restore only their animation hooks. */
  function prepareHomeViewport() {
    /* Section animation hooks do not depend on the Hero viewport layout. */
    [
      '.home_background_2 h2.home_title',
      '.home_background_3 h2.home_title',
      '.home_background_3-mobile h2.home_title'
    ].forEach(function (selector) {
      /* Mark every consumer; a hidden copy must not take the visible one's hook.
         Sections owns visibility and first-exposure initialization. */
      document.querySelectorAll(selector).forEach(function (heading) {
        heading.classList.add('section2-heading');
      });
    });
    var hero = document.querySelector('.blackframe_image-hero');
    var specialty = document.querySelector('.home_background_2');
    if (!hero || !specialty || hero.nextElementSibling !== specialty) return;
    hero.setAttribute('data-hx-home-viewport', '');
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', prepareHomeViewport, { once: true });
  } else {
    prepareHomeViewport();
  }

  var PHONE_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" d="M6.62 10.79a15.46 15.46 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2Z"></path></svg>';
  var BRANCHES = [
    { key: 'seocho', name: '서초 본원', url: '/seocho', tel: '0221359119', number: '02-2135-9119', role: '중증·응급 및 전문 진료' },
    { key: 'ilsan', name: '일산 분원', url: '/ilsan', tel: '0319787575', number: '031-978-7575', role: '지역 기반 종합 진료' }
  ];
  var heroReady = false;

  function desktopBranch(branch) {
    return '<article class="hx-qb__cell">' +
      '<h3 class="hx-qb__name">' + branch.name + '</h3>' +
      '<a class="hx-qb__cta" data-qb-branch="' + branch.key + '" data-qb-action="detail" href="' + branch.url + '" aria-label="' + branch.name + ' 지점 안내">지점 안내 <span aria-hidden="true">→</span></a></article>';
  }

  function mobileBranch(branch) {
    return '<div class="hx-qb__clinic-row">' +
      '<a class="hx-qb__branch-main" data-qb-branch="' + branch.key + '" data-qb-action="detail" href="' + branch.url + '" aria-label="' + branch.name + ' 지점 안내">' +
      '<span class="hx-qb__mobile-name">' + branch.name + '</span>' +
      '<span class="hx-qb__mobile-guide">지점 안내 <b aria-hidden="true">→</b></span></a>' +
      '<span aria-hidden="true"></span>' +
      '<a class="hx-qb__mobile-call-touch" data-qb-branch="' + branch.key + '" data-qb-action="phone_call" href="tel:' + branch.tel + '" aria-label="' + branch.name + ' 전화 연결">' +
      '<span class="hx-qb__mobile-call-pill">' + PHONE_ICON + '전화</span></a></div>';
  }

  /* Quickbar measurement only. The existing gtag wrapper decorates the same
     event for GA4 and the raw sheet; never send a second sheet request here. */
  function measureQuickbar(bar) {
    if (bar.__hxQbMeasured) return;
    bar.__hxQbMeasured = true;
    var enabled = !/\.webflow\.io$/i.test(location.hostname) && !window.__helixNoMeasure;
    if (!enabled) return;
    var qa = /[?&]qb-qa=(desktop|mobile)(?:&|$)/.exec(location.search);
    var labels = { seocho: '서초 본원', ilsan: '일산 분원', svicc: '서울동물영상종양센터' };

    function layout() {
      var compact = bar.querySelector('.hx-qb__mobile');
      return compact && compact.getClientRects().length ? 'compact' : 'wide';
    }
    function send(name, extra, context) {
      if (!enabled || window.__helixNoMeasure || typeof window.gtag !== 'function') return false;
      var params = {
        page: 'home', section_key: 'quickbar',
        device: window.HelixVP ? window.HelixVP.device() : (window.innerWidth <= 767 ? 'mobile' : 'desktop'),
        layout: context || layout(), transport_type: 'beacon'
      };
      Object.keys(extra || {}).forEach(function (key) { params[key] = extra[key]; });
      /* Bounded QA label, never arbitrary URL/user text. Existing exclusions
         still apply. DebugView can identify these intentional test events. */
      if (qa) { params.qa_test = qa[1]; params.debug_mode = true; }
      try { window.gtag('event', name, params); return true; } catch (e) { return false; }
    }

    Array.prototype.forEach.call(bar.querySelectorAll('a[data-qb-action]'), function (link) {
      var action = link.getAttribute('data-qb-action');
      var branch = link.getAttribute('data-qb-branch');
      link.addEventListener('click', function (event) {
        /* A legacy one-time tel scan may run before OR after this late mount.
           Own only quickbar tel targets in capture phase: preserve native tel
           default, but do not let the lower-card copy handler emit a second
           event / replace the phone icon. No protected animation file changes. */
        if (action === 'phone_call') event.stopImmediatePropagation();
        var target = event.target && event.target.nodeType === 1 ? event.target : link;
        send('home_quickbar_' + action + '_' + branch, {
          branch: labels[branch], item_type: action,
          click_area: target.closest('svg') ? 'icon' : (target === link ? 'surface' : 'label'),
          link_url: link.getAttribute('href')
        });
      }, true);
    });
    /* At least half the bar must be visible for 1 continuous second. Dwell
       counts only visible, foreground, non-idle time. Header clipping is read,
       never changed. Resize splits dwell by the actually rendered layout. */
    var IDLE_MS = 60000;
    var lastActivity = Date.now();
    var lastTick = lastActivity;
    var active = false;
    var visibleSince = 0;
    var viewed = false;
    var pendingMs = 0;
    var context = layout();
    var device = window.HelixVP ? window.HelixVP.device() : (window.innerWidth <= 767 ? 'mobile' : 'desktop');
    var paused = false;

    function visible() {
      if (paused || document.hidden || !bar.isConnected || window.__helixNoMeasure) return false;
      var rect = bar.getBoundingClientRect();
      var style = getComputedStyle(bar);
      if (!rect.width || !rect.height || style.display === 'none' || style.visibility === 'hidden' || +style.opacity === 0) return false;
      var clip = parseFloat(style.getPropertyValue('--hx-qb-header-clip')) || 0;
      var width = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(0, rect.left));
      var height = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(0, rect.top + clip));
      return width * height >= rect.width * rect.height * 0.5;
    }
    function flush() {
      if (pendingMs < 1) return;
      var seconds = Math.round(pendingMs) / 1000;
      if (send('home_quickbar_dwell', { value: seconds, dwell_sec: seconds, device: device }, context)) pendingMs = 0;
    }
    function tick(flushNow) {
      var now = Date.now();
      var until = Math.min(now, lastActivity + IDLE_MS);
      if (active) {
        pendingMs += Math.max(0, until - lastTick);
        if (!viewed && until - visibleSince >= 1000) {
          viewed = send('home_quickbar_view', { device: device }, context);
        }
      }
      var nextLayout = layout();
      var nextDevice = window.HelixVP ? window.HelixVP.device() : (window.innerWidth <= 767 ? 'mobile' : 'desktop');
      var next = visible() && now < lastActivity + IDLE_MS;
      if ((active && !next) || nextLayout !== context || nextDevice !== device || flushNow === true) flush();
      if (next && !active) visibleSince = now;
      active = next;
      context = nextLayout;
      device = nextDevice;
      lastTick = now;
    }
    function activity() { tick(); lastActivity = Date.now(); tick(); }
    ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(function (name) {
      window.addEventListener(name, activity, { passive: true });
    });
    window.addEventListener('pointermove', function () {
      if (Date.now() - lastTick >= 250) activity();
      else lastActivity = Date.now();
    }, { passive: true });
    window.addEventListener('resize', activity, { passive: true });
    document.addEventListener('visibilitychange', function () {
      tick(true);
      if (!document.hidden) { lastActivity = Date.now(); tick(); }
    });
    window.addEventListener('pagehide', function () { paused = true; tick(true); });
    window.addEventListener('pageshow', function () { paused = false; activity(); });
    tick();
    setInterval(tick, 1000);
  }

  function mountHeroMilestones() {
    if (document.getElementById('hx-home-actions')) return;
    var slogan = document.querySelector('.home_slogan');
    var button = document.querySelector('.bt-box-1');
    if (!slogan || !button || slogan.parentElement !== button.parentElement) return;

    var summary = document.createElement('p');
    summary.id = 'hx-home-hero-info';
    summary.innerHTML = '<span class="hx-home-hero-info__availability">서초·일산 24시 응급 · 연중무휴</span>';
    slogan.insertAdjacentElement('afterend', summary);

    var actions = document.createElement('nav');
    actions.id = 'hx-home-actions';
    actions.setAttribute('aria-label', '주요 진료 안내');
    actions.setAttribute('data-measure-section', 'hero');
    button.parentNode.insertBefore(actions, button);
    actions.appendChild(button);
    var emergency = button.querySelector('a');
    emergency.setAttribute('href', '/symptoms');
    emergency.querySelector('.div-block-13').textContent = '지금 응급인가요';
    actions.insertAdjacentHTML('beforeend',
      '<a class="hx-home-action" href="/services">진료과목 안내</a>' +
      '<details class="hx-home-branches"><summary class="hx-home-action" aria-expanded="false">예약·오시는 길 <span aria-hidden="true">⌄</span></summary>' +
      '<div class="hx-home-branches__list"><a href="/seocho">서초 본원 <span aria-hidden="true">→</span></a><a href="/ilsan">일산 분원 <span aria-hidden="true">→</span></a></div></details>');
    var branches = actions.querySelector('details');
    var toggle = branches.querySelector('summary');
    branches.addEventListener('toggle', function () { toggle.setAttribute('aria-expanded', String(branches.open)); });
    branches.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && branches.open) { branches.open = false; toggle.focus(); }
    });
    document.addEventListener('click', function (event) {
      if (branches.open && !branches.contains(event.target)) branches.open = false;
    });
  }

  function mountHomeInfrastructure(bar) {
    if (document.getElementById('hx-home-infrastructure')) return;
    var section = document.createElement('section');
    section.id = 'hx-home-infrastructure';
    section.setAttribute('aria-labelledby', 'hx-home-infrastructure-title');
    section.innerHTML = '<div class="hx-infra__inner"><div class="hx-infra__equipment">' +
      '<h2 id="hx-home-infrastructure-title">헬릭스의 의료 인프라</h2>' +
      '<ul id="hx-hero-milestones" aria-label="의료 인프라 도입 연혁">' +
      '<li><time datetime="2012">2012</time><span>1.5T MRI · 16ch MDCT</span></li>' +
      '<li><time datetime="2018">2018</time><span>160-slice CT</span></li>' +
      '<li><time datetime="2026">2026</time><span>Hybrid OR</span></li></ul></div>' +
      '<div class="hx-infra__credential"><p>서초 본원</p><a href="/aaha-cert">AAHA 인증 <span aria-hidden="true">↗</span></a>' +
      '<a class="hx-infra__discover" href="/discover-helix">헬릭스 소개 보기 <span aria-hidden="true">→</span></a></div></div>';
    bar.insertAdjacentElement('afterend', section);
  }

  function revealHeroWhenReady() {
    if (!heroReady || !document.getElementById('hx-hero-milestones') ||
        !document.getElementById('hx-branch-quickbar')) return;
    if (typeof window.__hxHomeFirstpaintReveal === 'function') {
      window.__hxHomeFirstpaintReveal();
    } else {
      document.documentElement.classList.add('hx-home-ready');
    }
  }

  function mountQuickbar() {
    /* A preload has no .sheet, even after its download completes. Also ignore
       failed stylesheets when a retry has already supplied a parsed sheet. */
    var stylesheets = document.querySelectorAll('link[rel="stylesheet"][href*="home/global/coming-soon.css"]');
    if (!Array.prototype.some.call(stylesheets, function (link) { return !!link.sheet; })) {
      Array.prototype.forEach.call(stylesheets, function (link) {
        link.addEventListener('load', mountQuickbar, { once: true });
      });
      return;
    }
    var hero = document.querySelector('.blackframe_image-hero');
    var specialty = document.querySelector('.home_background_2');
    var existingBar = document.getElementById('hx-branch-quickbar');
    if (existingBar) { mountHomeInfrastructure(existingBar); return; }
    if (!hero || !specialty || hero.nextElementSibling !== specialty) return;

    var bar = document.createElement('section');
    bar.id = 'hx-branch-quickbar';
    bar.setAttribute('aria-label', '진료지점 빠른 선택');
    bar.innerHTML = '<div class="hx-qb__inner">' +
      '<div class="hx-qb__cell hx-qb__intro"><p class="hx-qb__eyebrow">QUICK ACCESS</p>' +
      '<h2 class="hx-qb__intro-title">진료지점 선택</h2></div>' +
      BRANCHES.map(desktopBranch).join('') +
      '<article class="hx-qb__cell"><h3 class="hx-qb__name hx-qb__name--center">서울동물<wbr>영상종양센터</h3>' +
      '<a class="hx-qb__cta hx-qb__cta--guide" data-qb-branch="svicc" data-qb-action="detail" href="https://www.svicc.co.kr/" aria-label="서울동물영상종양센터 안내">센터 안내 <span aria-hidden="true">→</span></a></article></div>' +
      '<div class="hx-qb__mobile" aria-label="모바일 빠른 지점 안내"><div class="hx-qb__mobile-layout"><div class="hx-qb__clinic-group">' +
      BRANCHES.map(mobileBranch).join('') + '</div><span aria-hidden="true"></span>' +
      '<a class="hx-qb__svicc-box" data-qb-branch="svicc" data-qb-action="detail" href="https://www.svicc.co.kr/" aria-label="서울동물영상종양센터 안내"><span class="hx-qb__mobile-name">서울동물<wbr>영상종양센터</span><span class="hx-qb__mobile-guide">센터 안내 <b aria-hidden="true">→</b></span></a></div></div>';
    hero.insertAdjacentElement('afterend', bar);
    mountHomeInfrastructure(bar);

    /* The line is behind this surface, while the existing fixed header must
       stay visible above it. Clip only this bar where it meets that header. */
    var headers = document.querySelectorAll('.header, .header_mobile');
    var clipFrame = 0;
    function updateHeaderClip() {
      clipFrame = 0;
      var headerBottom = 0;
      Array.prototype.forEach.call(headers, function (header) {
        var rect = header.getBoundingClientRect();
        if (rect.width && rect.height && rect.top <= 0) {
          headerBottom = Math.max(headerBottom, rect.bottom);
        }
      });
      var barRect = bar.getBoundingClientRect();
      var clip = Math.min(barRect.height, Math.max(0, headerBottom - barRect.top));
      bar.style.setProperty('--hx-qb-header-clip', clip + 'px');
      var infrastructure = document.getElementById('hx-home-infrastructure');
      if (infrastructure) {
        var infraRect = infrastructure.getBoundingClientRect();
        infrastructure.style.setProperty('--hx-infra-header-clip', Math.min(infraRect.height, Math.max(0, headerBottom - infraRect.top)) + 'px');
      }
    }
    function scheduleHeaderClip() {
      if (!clipFrame) clipFrame = requestAnimationFrame(updateHeaderClip);
    }
    updateHeaderClip();
    measureQuickbar(bar);
    window.addEventListener('scroll', scheduleHeaderClip, { passive: true });
    window.addEventListener('resize', scheduleHeaderClip);
    revealHeroWhenReady();
  }

  /* Build the final layout before section1 measures or detaches its children.
     Keep the first-paint cover until its font and layout checks have passed;
     the existing fade should then be visible, rather than play behind a cover. */
  function prepareHeroLayout() {
    mountHeroMilestones();
    mountQuickbar();
  }
  function afterHero() {
    heroReady = true;
    prepareHeroLayout();
    revealHeroWhenReady();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', prepareHeroLayout, { once: true });
  } else {
    prepareHeroLayout();
  }
  window.addEventListener('helix-s1-ready', afterHero, { once: true });
  window.addEventListener('helix-s1-done', afterHero, { once: true });
  if (document.querySelector('.bt-box-1.is-looping') && !document.querySelector('[data-s1-ghost]')) {
    afterHero();
  }
  setTimeout(afterHero, 6500);
})();

