/* ================================================================
   HELIX AMC — 외과(/surgery) 공통 기능 BOOTSTRAP LOADER  v1.2

   외과 페이지의 Webflow 네이티브 본문은 그대로 두고, 다른 공개 페이지와
   동일한 전역 화면·내비게이션 기능만 연결한다.

   측정 모듈은 포함하지 않는다. 측정 변경은 staging이 아니라 main에서
   별도로 검증·반영하는 프로젝트 규칙을 따른다. 다만 화면 기능 모듈이
   자체적으로 gtag를 호출할 수 있으므로 webflow.io에서는 이를 no-op으로
   바꿔 스테이징 테스트 이벤트가 정식 속성에 섞이지 않게 한다.
   ================================================================ */

(function () {
  'use strict';

  if (window.__helixSurgeryBootstrapInit) return;
  window.__helixSurgeryBootstrapInit = true;

  document.documentElement.classList.add('hx-sg-mobile-cta-bar');

  var OWNER  = 'pookat73-prog';
  var REPO   = 'helixamc-webflow';
  var BRANCH = /\.webflow\.io$/i.test(location.hostname) ? 'staging' : 'main';

  if (BRANCH === 'staging') {
    window.gtag = function () {};
  }

  var FILES = [
    'global/viewport-fix.js',
    'global/viewport.js',
    'global/accessibility.js',
    'global/global.css',
    'services/surgery-card-stack.css',
    'global/floating-cta.css',
    'global/floating-cta.js',
    'global/popup.css',
    'global/popup.js',
    'global/top-button.css',
    'global/top-button.js',
    'home/global/coming-soon.css',
    'home/global/coming-soon.js',
    'home/global/hamburger.css',
    'home/global/hamburger.js',
    'home/global/footer.css',
    'home/global/footer.js'
  ];

  function cdn(ref, path) {
    return 'https://cdn.jsdelivr.net/gh/' + OWNER + '/' + REPO + '@' + ref + '/' + path;
  }

  function loadFile(path, ref) {
    /* Ordinary visits never execute the inspector; avoid requesting it. */
    if (path === 'global/ga-inspector.js' && !/[?&](ga-inspect|debug-ga)=1/.test(location.search)) {
      return;
    }
    /* Match the modules' own guards; retry if initial setup did not succeed. */
    var initialized = {
      'global/measure-gate.js': '__helixGateInit',
      'global/ga4-base.js': '__helixGA4Init',
      'global/session.js': '__helixSessionInit',
      'global/sheet-log.js': '__helixSheetLogInit'
    };
    if (initialized[path] && window[initialized[path]]) return;
    var url = cdn(ref, path);
    var ext = path.split('.').pop();
    if (ext === 'css') {
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = url;
      link.onerror = function () { console.warn('[surgery-bootstrap] load failed:', path); };
      document.head.appendChild(link);
      return;
    }
    if (ext === 'js') {
      var script = document.createElement('script');
      script.src = url;
      script.async = false;
      script.onerror = function () { console.warn('[surgery-bootstrap] load failed:', path); };
      document.head.appendChild(script);
    }
  }

  function currentRef() {
    var src = '';
    try {
      if (document.currentScript && document.currentScript.src) src = document.currentScript.src;
    } catch (e) {}
    if (!src) {
      var scripts = document.querySelectorAll('script[src*="/services/surgery-bootstrap.js"]');
      if (scripts.length) src = scripts[scripts.length - 1].src;
    }
    var match = src.match(/@([^/]+)\/services\/surgery-bootstrap\.js/);
    return match && match[1] ? match[1] : BRANCH;
  }

  var REF = currentRef();
  window.HELIX_REF = REF;
  console.log('[surgery-bootstrap] ref', REF);
  FILES.forEach(function (path) { loadFile(path, REF); });

  /* 외과 구조화 데이터도 화면 파일과 동일한 커밋 SHA에서 불러온다. */
  fetch(cdn(REF, 'seo-snippets/surgery.html'))
    .then(function (response) { return response.ok ? response.text() : ''; })
    .then(function (html) {
      if (!html) return;
      var source = document.createElement('div');
      source.innerHTML = html;
      var nodes = source.querySelectorAll('script[type="application/ld+json"]');
      for (var i = 0; i < nodes.length; i += 1) {
        var schema = document.createElement('script');
        schema.type = 'application/ld+json';
        schema.setAttribute('data-helix-schema', 'surgery');
        schema.textContent = nodes[i].textContent;
        document.head.appendChild(schema);
      }
    }).catch(function () {});

})();

/* 외과 인트로: 두 원의 선은 고정하고, 충분히 진입한 뒤 오른쪽 원 후광만 드러낸다. */
(function () {
  'use strict';

  if (window.__HELIX_SURGERY_INTRO_RING_DRAW__) return;
  window.__HELIX_SURGERY_INTRO_RING_DRAW__ = true;

  var RING_SELECTOR = '.hx-sg-rings > .hx-sg-ring';
  var HOST_CLASS = 'hx-sg-ring-draw-host';
  var READY_CLASS = 'hx-sg-ring-draw-ready';
  var GLOW_CLASS = 'hx-sg-ring-draw-right-glow';
  var GLOW_VISIBLE_CLASS = 'hx-sg-ring-draw-glow-visible';
  var OVERLAP_SHIELD_CLASS = 'hx-sg-ring-overlap-shield';
  var OVERLAP_SHIELD_PADDING = 34;
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function isVisible(element) {
    var rect = element.getBoundingClientRect();
    var style = window.getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 &&
      style.display !== 'none' && style.visibility !== 'hidden';
  }

  function createOutline(ring, startFromRight) {
    var svg = document.createElementNS(SVG_NS, 'svg');
    var arcPaths = startFromRight
      ? [
        'M 100 50 A 50 50 0 0 0 0 50',
        'M 100 50 A 50 50 0 0 1 0 50'
      ]
      : [
        'M 0 50 A 50 50 0 0 1 100 50',
        'M 0 50 A 50 50 0 0 0 100 50'
      ];

    svg.classList.add('hx-sg-ring-draw');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    ring.appendChild(svg);

    /* 겹침 경계는 마스크로 비우고, 선 자체는 처음부터 완성된 상태로 둔다. */
    arcPaths.forEach(function (arcPath) {
      var path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', arcPath);
      path.classList.add('hx-sg-ring-draw-path');
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', '#0075d6');
      path.setAttribute('stroke-width', '1');
      path.setAttribute('stroke-linecap', 'round');
      svg.appendChild(path);
    });
    ring.classList.add(HOST_CLASS);
    ring.classList.add(READY_CLASS);
  }

  function createOverlapShield(firstRing, secondRing) {
    var shield = document.createElement('span');

    shield.className = OVERLAP_SHIELD_CLASS;
    shield.setAttribute('aria-hidden', 'true');
    secondRing.appendChild(shield);

    function positionShield() {
      var firstBounds = firstRing.getBoundingClientRect();
      var secondBounds = secondRing.getBoundingClientRect();

      shield.style.left = (firstBounds.left - secondBounds.left - OVERLAP_SHIELD_PADDING) + 'px';
      shield.style.top = (firstBounds.top - secondBounds.top - OVERLAP_SHIELD_PADDING) + 'px';
      shield.style.width = (firstBounds.width + (OVERLAP_SHIELD_PADDING * 2)) + 'px';
      shield.style.height = (firstBounds.height + (OVERLAP_SHIELD_PADDING * 2)) + 'px';
    }

    positionShield();

    if ('ResizeObserver' in window) {
      var resizeObserver = new ResizeObserver(positionShield);
      resizeObserver.observe(firstRing);
      resizeObserver.observe(secondRing);
    } else {
      window.addEventListener('resize', positionShield, { passive: true });
    }
  }

  function restoreNativeIntroRingClasses() {
    var groups = document.querySelectorAll('.hx-sg-responsive-frame2 .sg_rings');
    for (var i = 0; i < groups.length; i += 1) {
      groups[i].classList.add('hx-sg-rings');
      var rings = groups[i].querySelectorAll('.sg_ring');
      for (var j = 0; j < rings.length; j += 1) {
        rings[j].classList.add('hx-sg-ring');
        /* 기존 원 크기 클래스를 복원해, 새 별칭의 자동 높이 규칙과 충돌하지 않게 한다. */
        if (rings[j].classList.contains('sg_ring_small')) {
          rings[j].classList.remove('sg_ring_small');
          rings[j].classList.add('hx-sg-ring-small');
        }
        if (rings[j].classList.contains('sg_ring_large')) {
          rings[j].classList.remove('sg_ring_large');
          rings[j].classList.add('hx-sg-ring-large');
        }
      }
      var labels = groups[i].querySelectorAll('.sg_ring_note_label');
      for (var k = 0; k < labels.length; k += 1) {
        labels[k].classList.add('hx-sg-ring-note-label');
      }
    }
  }

  function initIntroRingDraw() {
    restoreNativeIntroRingClasses();
    var rings = Array.prototype.slice.call(document.querySelectorAll(RING_SELECTOR))
      .filter(isVisible);
    if (rings.length < 2) return;

    /* 데스크톱은 좌우, 모바일 세로 스택은 위아래 순으로 기준을 고른다. */
    rings.sort(function (a, b) {
      var rectA = a.getBoundingClientRect();
      var rectB = b.getBoundingClientRect();
      var horizontal = Math.abs(rectB.left - rectA.left) >=
        Math.abs(rectB.top - rectA.top);
      return horizontal ? rectA.left - rectB.left : rectA.top - rectB.top;
    });

    var firstRing = rings[0];
    var secondRing = rings[1];

    /* dash 전개 방향과 맞춰, 화면 바깥쪽 점에서 위·아래 호가 드러나게 한다. */
    createOutline(firstRing, true);
    createOutline(secondRing, false);
    var directionClasses = [
      'hx-sg-ring-draw-inner-right',
      'hx-sg-ring-draw-inner-left',
      'hx-sg-ring-draw-inner-bottom',
      'hx-sg-ring-draw-inner-top'
    ];

    function updateOverlapDirection() {
      var firstBounds = firstRing.getBoundingClientRect();
      var secondBounds = secondRing.getBoundingClientRect();
      var horizontal = Math.abs(secondBounds.left - firstBounds.left) >=
        Math.abs(secondBounds.top - firstBounds.top);

      directionClasses.forEach(function (className) {
        firstRing.classList.remove(className);
        secondRing.classList.remove(className);
      });
      firstRing.classList.add(horizontal ? directionClasses[0] : directionClasses[2]);
      secondRing.classList.add(horizontal ? directionClasses[1] : directionClasses[3]);
    }

    /* 겹치는 경계의 방향에 맞춰 안쪽 선을 숨긴다. */
    updateOverlapDirection();
    window.addEventListener('resize', updateOverlapDirection, { passive: true });
    secondRing.classList.add(GLOW_CLASS);
    createOverlapShield(firstRing, secondRing);

    var mobileStack = window.matchMedia('(max-width: 991px)');
    var halo = null;

    function positionLowerHalo() {
      if (!halo || !mobileStack.matches) return;
      var parentBounds = firstRing.closest('.hx-sg-rings').getBoundingClientRect();
      var lowerBounds = secondRing.getBoundingClientRect();
      halo.style.left = (lowerBounds.left - parentBounds.left) + 'px';
      halo.style.top = (lowerBounds.top - parentBounds.top) + 'px';
      halo.style.width = lowerBounds.width + 'px';
      halo.style.height = lowerBounds.height + 'px';
    }

    function ensureLowerHalo() {
      if (!mobileStack.matches) return;
      if (!halo) {
        halo = document.createElement('span');
        halo.className = 'hx-sg-ring-lower-halo';
        halo.setAttribute('aria-hidden', 'true');
        secondRing.parentElement.insertBefore(halo, secondRing);
      }
      positionLowerHalo();
    }

    ensureLowerHalo();
    window.addEventListener('resize', positionLowerHalo, { passive: true });
    if ('ResizeObserver' in window) {
      new ResizeObserver(positionLowerHalo).observe(secondRing);
    }

    function revealGlow() {
      if (mobileStack.matches) {
        ensureLowerHalo();
        halo.classList.add('is-active');
      } else {
        secondRing.classList.add(GLOW_VISIBLE_CLASS);
      }
    }

    if (reduceMotion) {
      revealGlow();
      return;
    }

    if (!('IntersectionObserver' in window)) {
      revealGlow();
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      if (!entries.some(function (entry) { return entry.isIntersecting; })) return;
      observer.disconnect();
      revealGlow();
    }, {
      root: null,
      rootMargin: '0px 0px -22% 0px',
      threshold: .2
    });

    observer.observe(firstRing.closest('.hx-sg-rings'));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initIntroRingDraw, { once: true });
  } else {
    initIntroRingDraw();
  }
})();

/* 통증 관리: 첫 진입 시 코랄에서 블루로 전환하고, 두 궤도를 유지한다. */
(function () {
  'use strict';

  function initPainOrbit() {
    var grid = document.querySelector('.hx-sg-pain-grid');
    var section = grid && grid.closest('section');
    var oval = section && section.querySelector('.hx-sg-pain-oval');
    if (!oval || section.hasAttribute('data-hx-sg-pain-orbit')) return;

    var effects = document.createElement('div');
    effects.className = 'hx-sg-pain-effects';
    effects.setAttribute('aria-hidden', 'true');
    effects.innerHTML = [
      '<span class="hx-sg-pain-rim"></span>',
      '<span class="hx-sg-pain-release"></span>',
      '<div class="hx-sg-pain-track hx-sg-pain-track-inner">',
      '<svg viewBox="0 0 100 100" focusable="false"><path vector-effect="non-scaling-stroke" d="M50 0A50 50 0 0 1 96.4 31.3 M28.1 94.94A50 50 0 0 1 7.6 76.5"/></svg>',
      '<span class="hx-sg-pain-dot"></span>',
      '</div>',
      '<div class="hx-sg-pain-track hx-sg-pain-track-outer">',
      '<svg viewBox="0 0 100 100" focusable="false"><path vector-effect="non-scaling-stroke" d="M89.4 19.2A50 50 0 0 1 93.3 75 M15.3 86A50 50 0 0 1 1.7 37.1"/></svg>',
      '</div>'
    ].join('');
    oval.prepend(effects);
    section.setAttribute('data-hx-sg-pain-orbit', 'ready');

    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    function play() {
      section.setAttribute('data-hx-sg-pain-orbit', reduced.matches ? 'steady' : 'playing');
    }

    if ('IntersectionObserver' in window) {
      var observer = new IntersectionObserver(function (entries) {
        if (!entries.some(function (entry) { return entry.isIntersecting && entry.intersectionRatio >= .12; })) return;
        observer.disconnect();
        play();
      }, { threshold: .12 });
      observer.observe(oval);
    } else {
      play();
    }

    reduced.addEventListener('change', function () {
      if (reduced.matches && section.getAttribute('data-hx-sg-pain-orbit') === 'playing') {
        section.setAttribute('data-hx-sg-pain-orbit', 'steady');
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPainOrbit, { once: true });
  } else {
    initPainOrbit();
  }
})();

/* 외과 전문성 문구: Webflow 원문이 일치할 때만 지정한 두 지점에서 줄을 나눈다. */
(function () {
  'use strict';

  function initExpertiseStatement() {
    var heading = document.querySelector(
      '.hx-sg-expertise-copy .hx-sg-readable-statement-white'
    );
    if (!heading) return;

    var desktopLines = [
      '수만 건의 임상 데이터와 경험을 바탕으로',
      '수술 중 발생할 수 있는 돌발 상황에',
      '신속하게 대응합니다.'
    ];
    var mobileLines = [
      '수만 건의 임상 데이터와',
      '경험을 바탕으로',
      '수술 중 발생할 수 있는',
      '돌발 상황에 신속하게 대응합니다.'
    ];
    var sourceCopy = [
      '수만 건의 임상 데이터와 경험을 바탕으로',
      '수술 중 발생하는 모든 돌발 상황에',
      '즉각 대응합니다.'
    ].join(' ');
    var copy = heading.textContent.replace(/\s+/g, ' ').trim();
    if (copy !== sourceCopy && copy !== desktopLines.join(' ')) return;

    function renderStatement() {
      var isMobile = window.matchMedia && window.matchMedia('(max-width: 767px)').matches;
      heading.textContent = (isMobile ? mobileLines : desktopLines).join('\n');
    }

    renderStatement();
    if (window.matchMedia) {
      var mobileQuery = window.matchMedia('(max-width: 767px)');
      if (mobileQuery.addEventListener) {
        mobileQuery.addEventListener('change', renderStatement);
      } else if (mobileQuery.addListener) {
        mobileQuery.addListener(renderStatement);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initExpertiseStatement, { once: true });
  } else {
    initExpertiseStatement();
  }
})();

/* 장비 카드: 원리 설명은 유지하고, 카드별 핵심 이점 구절만 의미 강조한다. */
(function () {
  'use strict';

  if (window.__HELIX_SURGERY_EQUIPMENT_BENEFITS__) return;
  window.__HELIX_SURGERY_EQUIPMENT_BENEFITS__ = true;

  var BENEFITS = [
    '조직 손상과 수술 후 회복 부담을 낮추는 데 도움을 줍니다.',
    '비교적 빠른 회복과 일상 복귀에 도움이 됩니다.',
    '주변 조직의 손상을 줄이고 신경 기능 회복에 유리한 수술 환경을 만듭니다.',
    '상처와 통증 부담을 줄이고, 별도 촬영을 위한 이동 없이 수술을 이어가 마취 시간이 길어지는 요인도 줄일 수 있습니다.',
    '출혈을 효과적으로 관리하고 반복되는 지혈 과정을 줄여 수술 시간을 단축하는 데 도움을 주며, 결과적으로 출혈과 장시간 마취에 따른 환자의 부담을 줄일 수 있습니다.'
  ];

  function emphasizeBenefit(paragraph, phrase) {
    if (paragraph.querySelector('strong[data-hx-sg-benefit]')) return;

    var walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      var text = node.nodeValue || '';
      var start = text.indexOf(phrase);
      if (start < 0) continue;

      var strong = document.createElement('strong');
      strong.setAttribute('data-hx-sg-benefit', '');
      strong.textContent = phrase;

      var fragment = document.createDocumentFragment();
      if (start) fragment.appendChild(document.createTextNode(text.slice(0, start)));
      fragment.appendChild(strong);
      var end = start + phrase.length;
      if (end < text.length) fragment.appendChild(document.createTextNode(text.slice(end)));
      node.parentNode.replaceChild(fragment, node);
      return;
    }
  }

  function initEquipmentBenefits() {
    var cards = document.querySelectorAll('.hx-sg-equipment-card');
    for (var i = 0; i < cards.length && i < BENEFITS.length; i += 1) {
      var paragraph = cards[i].querySelector('p.hx-sg-readable-body');
      if (paragraph) emphasizeBenefit(paragraph, BENEFITS[i]);
    }
  }

  function initEnglishCaptionContrast() {
    var captions = [
      'Surgical Navigation System',
      'Laparoscopy',
      'Sonopet',
      'High-end Hemostatic & Ligation Device',
      'Risk Control through Multidisciplinary Collaboration',
      'High-Density Staffing System',
      'Dedicated Anesthesia Monitoring',
      'Rapid Emergency Protocol',
      'Evidence-Based Medicine, EBM',
      'Multimodal Pain Management',
      'Customized Recovery Guide by Patient',
      'Transparent & Objective Information Sharing'
    ];
    var nodes = document.querySelectorAll(
      '.hx-sg-readable-caption, .hx-sg-readable-caption-center'
    );

    for (var i = 0; i < nodes.length; i += 1) {
      var text = nodes[i].textContent.replace(/\s+/g, ' ').trim();
      if (captions.indexOf(text) !== -1) {
        nodes[i].classList.add('hx-sg-caption-contrast');
      }
    }
  }

  function initSurgeryCopy() {
    initEquipmentBenefits();
    initEnglishCaptionContrast();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSurgeryCopy, { once: true });
  } else {
    initSurgeryCopy();
  }
})();

/* 통증 관리 문구: 넓은 화면에서는 세 줄을 유지하고, 모바일에서는 자연스럽게 접는다. */
(function () {
  'use strict';

  if (window.__HELIX_SURGERY_PAIN_THREE_LINES__) return;
  window.__HELIX_SURGERY_PAIN_THREE_LINES__ = true;

  var LINES = [
    '환자가 일상과 치료 과정 속의 고통을',
    '스스로 감내하기보다, 회복에만 전념할 수 있도록',
    '정교한 통증 제어에 집중합니다.'
  ];
  var MOBILE_LINES = [
    '환자가 일상과 치료 과정',
    '속의 고통을 스스로 감내하기보다,',
    '회복에만 전념할 수 있도록\u00a0정교한',
    '통증 제어에 집중합니다.'
  ];
  var MIN_THREE_LINE_FONT_SIZE = 13;

  function initPainThreeLines() {
    var statement = document.querySelector(
      '.hx-sg-responsive-frame7 .hx-sg-readable-statement'
    ) || document.querySelector(
      '.hx-sg-daily-comfort-banner .about_history_title_standard-font'
    );
    if (!statement) return;

    var copy = (statement.innerText || statement.textContent).replace(/\s+/g, ' ').trim();
    if (copy !== LINES.join(' ')) return;

    var fragment = document.createDocumentFragment();
    LINES.forEach(function (line, index) {
      if (index) fragment.appendChild(document.createElement('br'));
      fragment.appendChild(document.createTextNode(line));
    });
    statement.replaceChildren(fragment);
    statement.dataset.hxThreeLineFit = 'true';
    statement.style.whiteSpace = 'nowrap';
    statement.style.wordBreak = 'normal';
    statement.style.overflowWrap = 'normal';

    var frame = null;
    var mobileLayout = null;

    function setLineBreaks(isMobile) {
      if (mobileLayout === isMobile) return;

      var responsiveFragment = document.createDocumentFragment();
      (isMobile ? MOBILE_LINES : LINES).forEach(function (line, index) {
        if (index) responsiveFragment.appendChild(document.createElement('br'));
        responsiveFragment.appendChild(document.createTextNode(line));
      });
      statement.replaceChildren(responsiveFragment);
      mobileLayout = isMobile;
    }

    function fit() {
      frame = null;
      statement.style.removeProperty('font-size');
      var isMobile = window.matchMedia('(max-width: 479px)').matches;
      setLineBreaks(isMobile);
      if (isMobile) {
        statement.style.removeProperty('white-space');
        statement.style.removeProperty('word-break');
        statement.style.removeProperty('overflow-wrap');
        return;
      }
      statement.style.whiteSpace = 'nowrap';

      var naturalSize = parseFloat(window.getComputedStyle(statement).fontSize);
      var rect = statement.getBoundingClientRect();
      var viewportWidth = window.visualViewport
        ? window.visualViewport.width
        : (window.innerWidth || document.documentElement.clientWidth);
      var visibleWidth = Math.max(
        0,
        Math.min(rect.right, viewportWidth) - Math.max(rect.left, 0)
      );
      var availableWidth = Math.min(statement.clientWidth, visibleWidth);
      var requiredWidth = Array.prototype.reduce.call(
        statement.childNodes,
        function (widest, node) {
          if (node.nodeType !== Node.TEXT_NODE) return widest;
          var range = document.createRange();
          range.selectNodeContents(node);
          return Math.max(widest, range.getBoundingClientRect().width);
        },
        0
      );
      if (!naturalSize || !availableWidth || !requiredWidth) return;

      if (naturalSize < MIN_THREE_LINE_FONT_SIZE) {
        statement.style.fontSize = MIN_THREE_LINE_FONT_SIZE + 'px';
        statement.style.whiteSpace = 'normal';
        return;
      }

      if (requiredWidth <= availableWidth) return;

      var fittedSize = naturalSize * ((availableWidth - 2) / requiredWidth);

      /* 320px 안팎에서는 세 줄을 고수하는 대신 본문이 지나치게 작아지지
         않도록, 기존 줄 구분은 유지한 채 긴 가운데 문장만 자연스럽게 접는다. */
      if (fittedSize < MIN_THREE_LINE_FONT_SIZE) {
        statement.style.fontSize = MIN_THREE_LINE_FONT_SIZE + 'px';
        statement.style.whiteSpace = 'normal';
        return;
      }

      statement.style.fontSize = fittedSize.toFixed(3) + 'px';
    }

    function scheduleFit() {
      if (frame !== null) window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(fit);
    }

    scheduleFit();
    window.addEventListener('resize', scheduleFit, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', scheduleFit, { passive: true });
    }

    if ('ResizeObserver' in window && statement.parentElement) {
      var observedWidth = 0;
      new ResizeObserver(function (entries) {
        var width = entries[0] ? entries[0].contentRect.width : 0;
        if (!width || Math.abs(width - observedWidth) < 0.5) return;
        observedWidth = width;
        scheduleFit();
      }).observe(statement.parentElement);
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(scheduleFit);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPainThreeLines, { once: true });
  } else {
    initPainThreeLines();
  }
})();

/* 안전 시스템·예후 관리 카드: 각 섹션의 국문·영문 제목 묶음만 순차 표시한다. */
(function () {
  'use strict';

  if (window.__HELIX_SURGERY_CARD_TITLES__) return;
  window.__HELIX_SURGERY_CARD_TITLES__ = true;

  var CARD_BEAT = 520;
  var TITLE_DURATION = 720;
  var TITLE_FADE_EASING = 'cubic-bezier(.32, 0, .18, 1)';
  var TITLE_PULL_EASING = 'cubic-bezier(.6, 0, .12, 1)';

  function initSafetyCardTitles(cardSelector, titleSelector) {
    var cards = Array.prototype.slice.call(
      document.querySelectorAll(cardSelector)
    );

    if (!cards.length || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var titles = cards.map(function (card) {
      return card.querySelector(titleSelector);
    }).filter(function (title) {
      return title;
    });

    if (!titles.length) return;

    titles.forEach(function (title) {
      title.style.opacity = '0';
      title.style.transform = 'translateX(-12px) scaleX(.925) scaleY(.985)';
      title.style.transformOrigin = 'left center';
      title.style.transition =
        'opacity ' + TITLE_DURATION + 'ms ' + TITLE_FADE_EASING + ', ' +
        'transform ' + TITLE_DURATION + 'ms ' + TITLE_PULL_EASING;
      title.style.willChange = 'opacity, transform';
    });

    function revealAll() {
      titles.forEach(function (title) {
        title.style.opacity = '1';
        title.style.transform = 'none';
        title.style.willChange = 'auto';
      });
    }

    var started = false;

    function play() {
      if (started) return;
      started = true;

      titles.forEach(function (title, index) {
        window.setTimeout(function () {
          title.style.opacity = '1';
          title.style.transform = 'translateX(0) scaleX(1) scaleY(1)';
        }, index * CARD_BEAT);
      });

      window.setTimeout(
        revealAll,
        ((titles.length - 1) * CARD_BEAT) + TITLE_DURATION + 120
      );
    }

    var observer = new IntersectionObserver(function (entries) {
      if (!entries.some(function (entry) { return entry.isIntersecting; })) return;
      observer.disconnect();
      play();
    }, {
      root: null,
      rootMargin: '0px 0px -48% 0px',
      threshold: 0
    });

    observer.observe(cards[0]);
  }

  /* 예후 관리 카드 2개(예후 가이드, 정보 공유): 나란히 있어 동시에 화면에 들어오지만,
     후광+그림자·제목 인터렉션은 카드 순서대로 엇박을 타며 이어진다.
     각 카드는 자기 후광이 뜨기 시작한 지 얼마 안 됐을 때(TITLE_START_DELAY) 제목이
     시작하고, 다음 카드는 앞 카드의 제목이 끝나길 기다리지 않고 앞 카드가 시작한 지
     얼마 안 됐을 때(CARD_STAGGER) 바로 이어서 시작한다.
     후광 클래스(ANIMATING_CLASS/VISIBLE_CLASS)·SHADOW_DURATION 값은 아래
     수술 철학·예후 관리 카드 공용 관찰자와 동일 — 이 카드들만 그 관찰자 대상에서 빼고
     여기서 순서대로 직접 토글한다. */
  function initAftercareSequence() {
    var VISIBLE_CLASS = 'hx-sg-principle-shadow-visible';
    var ANIMATING_CLASS = 'hx-sg-principle-shadow-animating';
    var SHADOW_DURATION = 800;
    var TITLE_START_DELAY = 180;
    var CARD_STAGGER = 150;
    var titleSelector = '.div-block-332, .div-block-333';

    var cards = Array.prototype.slice.call(
      document.querySelectorAll('.hx-sg-aftercare-card')
    );

    if (!cards.length || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var titles = cards.map(function (card) {
      return card.querySelector(titleSelector);
    });

    titles.forEach(function (title) {
      if (!title) return;
      title.style.transition = 'none';
      title.style.opacity = '0';
      title.style.transform = 'translateX(-12px) scaleX(.925) scaleY(.985)';
      title.style.transformOrigin = 'left center';
      title.getBoundingClientRect();
      title.style.transition =
        'opacity ' + TITLE_DURATION + 'ms ' + TITLE_FADE_EASING + ', ' +
        'transform ' + TITLE_DURATION + 'ms ' + TITLE_PULL_EASING;
      title.style.willChange = 'opacity, transform';
    });

    function revealTitle(title) {
      if (!title) return;
      title.style.opacity = '1';
      title.style.transform = 'translateX(0) scaleX(1) scaleY(1)';
      title.style.willChange = 'auto';
    }

    function playCard(index) {
      if (index >= cards.length) return;

      var card = cards[index];

      card.classList.add(ANIMATING_CLASS);
      window.requestAnimationFrame(function () {
        card.classList.add(VISIBLE_CLASS);
      });
      window.setTimeout(function () {
        card.classList.remove(ANIMATING_CLASS);
      }, SHADOW_DURATION + 80);

      window.setTimeout(function () {
        revealTitle(titles[index]);
      }, TITLE_START_DELAY);

      window.setTimeout(function () {
        playCard(index + 1);
      }, CARD_STAGGER);
    }

    var started = false;
    var observer = new IntersectionObserver(function (entries) {
      if (started) return;
      if (!entries.some(function (entry) { return entry.isIntersecting; })) return;
      started = true;
      observer.disconnect();
      playCard(0);
    }, {
      root: null,
      rootMargin: '0px 0px -30% 0px',
      threshold: 0
    });

    observer.observe(cards[0]);
  }

  function initCardTitleGroups() {
    initSafetyCardTitles('.hx-sg-safety-card', '.div-block-322');
    initAftercareSequence();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCardTitleGroups, { once: true });
  } else {
    initCardTitleGroups();
  }
})();

/* 수술 철학 카드: 화면의 70% 지점에 닿으면 후광과 그림자를 한 번 드러낸다.
   예후 관리 카드(.hx-sg-aftercare-card)는 여기서 제외한다 — 그 카드 2개는 위
   initAftercareSequence() 가 순서대로(하나가 끝나야 다음 카드가 시작하도록) 직접
   같은 클래스(VISIBLE_CLASS/ANIMATING_CLASS)를 토글한다. ROOT_CLASS 는 이 관찰자가
   그대로 등록하므로, 예후 관리 카드의 CSS(html.hx-sg-principle-shadow-motion 기준)도
   정상 동작한다. */
(function () {
  'use strict';

  if (window.__HELIX_SURGERY_PRINCIPLE_CARD_SHADOWS__) return;
  window.__HELIX_SURGERY_PRINCIPLE_CARD_SHADOWS__ = true;

  var ROOT_CLASS = 'hx-sg-principle-shadow-motion';
  var VISIBLE_CLASS = 'hx-sg-principle-shadow-visible';
  var ANIMATING_CLASS = 'hx-sg-principle-shadow-animating';
  var SHADOW_DURATION = 800;

  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  document.documentElement.classList.add(ROOT_CLASS);

  function initPrincipleCardShadows() {
    var cards = Array.prototype.slice.call(
      document.querySelectorAll('.hx-sg-principle-card')
    );

    if (!cards.length) {
      document.documentElement.classList.remove(ROOT_CLASS);
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;

        var card = entry.target;
        observer.unobserve(card);
        card.classList.add(ANIMATING_CLASS);

        window.requestAnimationFrame(function () {
          card.classList.add(VISIBLE_CLASS);
        });

        window.setTimeout(function () {
          card.classList.remove(ANIMATING_CLASS);
        }, SHADOW_DURATION + 80);
      });
    }, {
      root: null,
      rootMargin: '0px 0px -30% 0px',
      threshold: 0
    });

    cards.forEach(function (card) {
      observer.observe(card);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPrincipleCardShadows, { once: true });
  } else {
    initPrincipleCardShadows();
  }
})();

/* 외과 본문 하단의 지점 선택. 플로팅 상담 CTA는 기존 공통 모듈이 잰다. */
(function () {
  'use strict';

  if (window.__helixSurgeryBranchMeasureInit) return;
  window.__helixSurgeryBranchMeasureInit = true;
  if (/\.webflow\.io$/i.test(location.hostname)) return;
  if (!/(^|\/)surgery(\/|$)/i.test(location.pathname)) return;

  function device() {
    return window.HelixVP ? HelixVP.device() :
      (window.innerWidth <= 767 ? 'mobile' : 'desktop');
  }

  function init() {
    document.addEventListener('click', function (event) {
      if (window.__helixNoMeasure) return;
      var link = event.target && event.target.closest &&
        event.target.closest('.hx-sg-cta-row a');
      if (!link) return;

      var href = link.getAttribute('href') || '';
      var url;
      try { url = new URL(href, location.href); } catch (e) { return; }
      /* 잘못된 #https 링크나 다른 사이트 URL을 실제 지점 이동으로 세지 않는다. */
      var branch = url.origin === location.origin && /^\/seocho(?:\/|$)/i.test(url.pathname) ? 'seocho' :
        url.origin === location.origin && /^\/ilsan(?:\/|$)/i.test(url.pathname) ? 'ilsan' :
        /^https?:$/.test(url.protocol) && /^(www\.)?svicc\.co\.kr$/i.test(url.hostname) ? 'svicc' : '';
      if (!branch) return;

      var params = {
        item_type: 'branch_click',
        page: 'surgery',
        device: device(),
        cta_src: 'surgery_outro',
        branch_key: branch,
        value: branch,
        transport_type: 'beacon'
      };
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'surgery_branch_click_' + params.device, params);
      }
    }, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
