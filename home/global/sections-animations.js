/* ================================================================
   SECTIONS 2-4 ANIMATIONS (실제 Webflow DOM 매핑)

   포함:
   - 섹션 2 헤딩 fade-in: 헬릭스 라인 소멸 직전 ScrollTrigger (top 58%)
   - 섹션 3 헤딩 fade-in: IntersectionObserver
   - 버튼 2 fade-in: 글로우 없음, opacity만 (ScrollTrigger)
   - 지그 라인 (섹션 2 버튼 → 섹션 3 헤딩): divider.js 동일 패턴
   - 섹션 4 카드 스태거 + SVICC 슬라이드 인
   - 복사 버튼 (.copy-text-button)
   - 전화 링크 (a[href^="tel:"]) + 주소 자동 복사

   의존성: GSAP 3.12.2 + ScrollTrigger
   ================================================================ */

(function () {
  'use strict';

  var DEBUG = /[?&]debug-sections=1/.test(location.search);
  var log = DEBUG ? function () {
    console.log.apply(console, ['[Sections]'].concat([].slice.call(arguments)));
  } : function () {};

  /* bt-box-2 보호: buttons.js와의 레이스 컨디션 방지
     (buttons.js 셀렉터에서 제거했지만 방어적으로 유지) */
  (function () {
    var b2 = document.querySelector('.bt-box-2');
    if (b2) b2.setAttribute('data-s2-init', '');
  }());

  /* 모바일(≤767px) 글로우 인라인 셋업 값 — buttons.css 의
     glowShimmerBlueMobile 0%/100% 와 정확히 동일해야 .is-looping 핸드오프
     시점에 점프 없음. ScrollTrigger 발사 시점에 평가해 리사이즈에도 적응. */
  function maxGlowBlue() {
    return window.innerWidth <= 767
      ? '0 0 12px 4px rgba(0,117,214,1)'
      : '0 0 0.85vw 0.3vw rgba(0,117,214,1)';
  }

  var initialized    = false;
  var zigInitialized = false;

  /* 지그/세로 라인 cleanup용 ref — resize 시 폐기 후 재생성 */
  var zigSvgEl    = null;
  var zigMarkerEl = null;
  var zigTriggers = [];

  /* ============================================================
     fallbackCopy / flashSuccess (복사 버튼 헬퍼)
  ============================================================ */
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity  = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  function flashSuccess(btn, successText) {
    var original = btn.innerText;
    btn.innerText = successText;
    btn.classList.add('copy-success');
    setTimeout(function () {
      btn.innerText = original;
      btn.classList.remove('copy-success');
    }, 1800);
  }

  /* 화면에 실제로 렌더링되는지 확인 (display:none 부모 포함 거름) */
  function isVisible(el) {
    if (!el) return false;
    if (el.offsetParent !== null) return true;
    /* offsetParent 가 null 인 경우: position:fixed 거나 display:none 조상.
       보수적으로 getComputedStyle 검사 */
    var s = getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden';
  }

  /* Cards have a separate lifecycle: a hidden device-specific section is
     initialized on first exposure, without replaying headings/glow/listeners. */
  var initializedCardSections = new WeakSet();
  function initCardSections() {
    if (!window.gsap || !window.ScrollTrigger) return;
    var cardSections = new Set();
    document.querySelectorAll('.home_branch-card, .flex-block-22 > .div-block-151').forEach(function (card) {
      var sec = card.closest('section');
      if (sec) cardSections.add(sec);
    });

    var sec4Count = 0;
    cardSections.forEach(function (section) {
      if (!section.getClientRects().length || !isVisible(section)) {
        log('card section hidden, skip');
        return;
      }
      if (initializedCardSections.has(section)) return;
      sec4Count++;

      var cards = section.querySelectorAll('.home_branch-card, .flex-block-22 > .div-block-151');
      if (!cards.length) return;
      initializedCardSections.add(section);

      var cardContainer = section.querySelector('.flex-block-22') ||
                          section.querySelector('.flex-block-23') ||
                          cards[0].parentElement;
      var svicc = section.querySelector('.home_background_svicc');
      var isMobileCard = window.innerWidth <= 767;

      /* ── 모바일: 그림자만 스크롤 트리거. 페이드인·슬라이드인 모두 제거 ─
         · 카드/SVICC : 시작부터 opacity:1, transform:none (즉시 visible)
         · 그림자 시퀀스:
             1번 카드: section 'top 80%'
             2번 이후: 직전 카드 'top 50%'
         · SVICC 스크롤 인터랙션 없음 — 시작부터 visible. */
      if (isMobileCard) {
        cards.forEach(function (c) { gsap.set(c, { opacity: 1, y: 0 }); });
        if (svicc) gsap.set(svicc, { opacity: 1, x: 0 });

        ScrollTrigger.create({
          trigger: section,
          start: 'top 80%',
          once: true,
          onEnter: function () { cards[0].classList.add('is-shadowed'); }
        });

        for (var ci = 1; ci < cards.length; ci++) {
          (function (idx) {
            ScrollTrigger.create({
              trigger: cards[idx - 1],
              start: 'top 50%',
              once: true,
              onEnter: function () { cards[idx].classList.add('is-shadowed'); }
            });
          })(ci);
        }
        log('mobile sec4 shadow-only: cards=' + cards.length + ' svicc=' + !!svicc);
        return;
      }

      /* ── 데스크: 기존 cardContainer 'top 70%' 단일 timeline ─────
         once: true — helix-s1-done 이후 ScrollTrigger.refresh() 가 트리거를
         재평가할 때 카드가 깜빡 사라졌다 다시 페이드인되는 현상 방지. */
      var cardTL = gsap.timeline({
        scrollTrigger: {
          trigger: cardContainer,
          start: 'top 70%',
          toggleActions: 'play none none none',
          once: true
        }
      });

      var cardStagger = 0.08;
      cardTL.to(cards, {
        opacity: 1,
        y: 0,
        stagger: cardStagger,
        duration: 0.5,
        ease: 'power2.out'
      }, 0);

      cards.forEach(function (card, i) {
        cardTL.call(function () { card.classList.add('is-shadowed'); }, [], 0.15 + i * cardStagger);
      });

      if (svicc) {
        cardTL.to(svicc, {
          opacity: 1,
          x: 0,
          duration: 0.6,
          ease: 'power2.out'
        }, '-=0.3');
      }
      log('desktop sec4 timeline: cards=' + cards.length + ' svicc=' + !!svicc);
    });
    log('total visible card sections: ' + sec4Count);
  }

  /* Heading pairs initialize on first layout exposure. Pending hidden triggers
     are retired; pairs that actually started keep the original once-only sequence. */
  var headingStates = new WeakMap();
  function initHeadingPairs() {
    if (!window.gsap || !window.ScrollTrigger) return;
    var headings = document.querySelectorAll('.section2-heading');
    /* Webflow 컴포넌트 재작성 후 전용 클래스가 없어져도
       현재 섹션의 [data-hx-home-title]을 기준으로 버튼 페이드/글로우 시퀀스 유지. */
    if (!headings.length) {
      headings = document.querySelectorAll(
        '.home_background_2 [data-hx-home-title], ' +
        '.home_background_3 [data-hx-home-title], ' +
        '.home_background_3-mobile [data-hx-home-title]'
      );
      log('headings fallback to [data-hx-home-title]:', headings.length);
    }
    log('headings found:', headings.length);

    /* ──────────────────────────────────────────────────────────
       헤딩 + 짝꿍 버튼 페어링 (엇박 0.15s)
       - 각 heading은 자기 section의 .bt-box-2 또는 .bt-box-3 와 페어
       - 숨은 복제 section의 DOM 순번은 다른 section의 버튼을 결정하지 않음
       - display:none 섹션은 스킵
    ────────────────────────────────────────────────────────── */
    headings.forEach(function (heading, idx) {
      var state = headingStates.get(heading);
      if (!heading.getClientRects().length || !isVisible(heading)) {
        if (state && !state.started) {
          if (state.trigger) state.trigger.kill();
          headingStates.delete(heading);
        }
        log('heading[' + idx + '] hidden, skip');
        return;
      }

      if (state) return;

      var section = heading.closest('section') || heading.parentElement;
      var btnSelector = section && section.querySelector('.bt-box-2') ? '.bt-box-2' : '.bt-box-3';
      var btn = section ? section.querySelector(btnSelector) : null;
      if (btn && !isVisible(btn)) btn = null;

      state = { started: false, trigger: null };
      headingStates.set(heading, state);
      state.trigger = ScrollTrigger.create({
        trigger: heading,
        start: 'top 65%',
        once: true,
        onEnter: function () {
          if (!heading.getClientRects().length) {
            if (state.trigger) state.trigger.kill();
            headingStates.delete(heading);
            return;
          }
          state.started = true;
          gsap.to(heading, { opacity: 1, duration: 0.7, ease: 'power2.out' });

          if (btn && !btn.classList.contains('is-looping')) {
            btn.style.setProperty('box-shadow', maxGlowBlue(), 'important');
            gsap.to(btn, {
              opacity: 1,
              duration: 0.4,
              ease: 'power2.out',
              delay: 0.15,
              onComplete: function () {
                setTimeout(function () {
                  btn.style.removeProperty('box-shadow');
                  btn.classList.add('is-looping');
                }, 1500);
              }
            });
          }
          log('heading[' + idx + '] + ' + btnSelector + ' fade-in (btn=' + !!btn + ')');
        }
      });
    });

  }

  /* ============================================================
     initSectionsOnce: 섹션 2-4 공통 초기화 (1회만 실행)

     데스크/모바일 듀얼 섹션 구조 대응:
     - 동일 클래스(.section2-heading, .bt-box-3, .home_background_svicc,
       .home_branch-card)가 데스크용·모바일용 섹션에 각각 존재
     - 각 헤딩/카드 컨테이너를 순회하며 자기 섹션 안의 짝(버튼/SVICC)을
       찾아 self-contained 트리거 생성 → 숨겨진 섹션은 스킵
  ============================================================ */
  function initSectionsOnce() {
    if (initialized) return true;
    if (typeof gsap === 'undefined' || !window.ScrollTrigger) {
      log('GSAP or ScrollTrigger not ready');
      return false;
    }

    try { gsap.registerPlugin(ScrollTrigger); } catch (e) {}

    initHeadingPairs();

    /* ──────────────────────────────────────────────────────────
       .official-font_title — 극단적 ease-in 페이드 + 스케일 인
       expo.in: 초반엔 거의 변화 없다가 후반에 폭발적으로 나타남
    ────────────────────────────────────────────────────────── */
    document.querySelectorAll('.official-font_title').forEach(function (title) {
      if (!isVisible(title)) return;
      ScrollTrigger.create({
        trigger: title,
        start: 'top 80%',
        once: true,
        onEnter: function () {
          gsap.to(title, {
            opacity: 1,
            scale: 1,
            duration: 1.1,
            ease: 'expo.in'
          });
          log('official-font_title fade+scale in');
        }
      });
    });

    /* ──────────────────────────────────────────────────────────
       섹션 4 카드 스태거 + SVICC 슬라이드 인
       - .home_branch-card 가 들어있는 section 마다 독립 timeline
       - 각 섹션 내부 카드 + 그 섹션의 .home_background_svicc 페어
       - 데스크용·모바일용 섹션 각자 자기 트리거로 발동, 숨겨진 쪽 스킵
    ────────────────────────────────────────────────────────── */
    initCardSections();

    /* ──────────────────────────────────────────────────────────
       5. 복사 버튼 (.copy-text-button)
    ────────────────────────────────────────────────────────── */
    document.querySelectorAll('.copy-text-button').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();

        var card = btn.closest('.home_branch-card');
        if (!card) return;

        // 주소 문단만 이어붙임. 단, 빈칸 확보용 허수 placeholder
        // (Home_Branch Card_Address_null → home_branch-card_address_null)는 제외.
        var addrNodes = card.querySelectorAll('[class*="home_branch-card_address"]:not([class*="home_branch-card_address_null"])');
        var addr = Array.from(addrNodes)
          .map(function (n) { return (n.innerText || '').trim(); })
          .filter(Boolean)
          .join(' ');

        if (!addr) { log('address not found in card'); return; }

        var cardText = (card.innerText || '') + ' ' + addr;
        var branchKey = 'other';
        var branchLabel = '';
        if (/서초|2135-9119/.test(cardText)) {
          branchKey = 'seocho'; branchLabel = '서초';
        } else if (/일산|고양시|덕양구|978-7575/.test(cardText)) {
          branchKey = 'ilsan';  branchLabel = '일산';
        }

        var device = window.HelixVP ? HelixVP.device() : (window.innerWidth <= 767 ? 'mobile' : 'desktop');
        var eventName = 'copy_address_' + branchKey + '_' + device;

        function trackCopy() {
          try {
            if (typeof window.gtag === 'function') {
              window.gtag('event', eventName, {
                item_type: 'branch_address',
                branch: branchLabel || 'unknown',
                device: device,
                value: addr
              });
            } else if (window.dataLayer && typeof window.dataLayer.push === 'function') {
              window.dataLayer.push({
                event: eventName,
                item_type: 'branch_address',
                branch: branchLabel || 'unknown',
                device: device,
                value: addr
              });
            }
          } catch (e) {}
        }

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(addr).then(function () {
            flashSuccess(btn, '복사완료');
            trackCopy();
            log('copied:', addr);
          }).catch(function () {
            fallbackCopy(addr);
            flashSuccess(btn, '복사완료');
            trackCopy();
          });
        } else {
          fallbackCopy(addr);
          flashSuccess(btn, '복사완료');
          trackCopy();
        }
      });
      btn.style.cursor = 'pointer';
    });

    /* ──────────────────────────────────────────────────────────
       6. 전화 링크 (a[href^="tel:"])
         - 데스크탑 (≥992px): 전화번호 복사만 (tel 앱 연결 안 함)
         - 그 외 (태블릿/모바일): 전화번호 복사 + 전화 앱 연결
    ────────────────────────────────────────────────────────── */
  document.querySelectorAll('a[href^="tel:"]').forEach(function (link) {
    if (!link || link.id === 'hxFctaCallBtn' || link.classList.contains('hx-fcta-call-btn')) {
      return;
    }

    link.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();

        var card = link.closest('.home_branch-card');
        var careGuide = link.closest('#hx-prep-guide');

        /* 화면에 보이는 번호 텍스트 우선, 없으면 href 의 tel: 뒤 */
        var numNode = link.querySelector('.home_branch-card_call-number') || link;
        var phone = (numNode.innerText || '').trim() ||
                    (link.getAttribute('href') || '').replace(/^tel:/i, '').trim();
        // Guide labels include instructions, so copy/classify the actual phone number.
        if (careGuide) {
          phone = (link.getAttribute('href') || '').replace(/^tel:/i, '').trim();
          if (phone === '0221359119') phone = '02-2135-9119';
          else if (phone === '0319787575') phone = '031-978-7575';
        }
        if (!phone) return;

        var isDesktop  = window.innerWidth >= 992;
        var telDevice  = isDesktop ? 'desktop' : 'mobile';

        var telCardText = (card ? (card.innerText || '') : '') + ' ' + phone;
        var telBranchKey   = 'other';
        var telBranchLabel = '';
        if (/서초|2135-9119/.test(telCardText)) {
          telBranchKey = 'seocho'; telBranchLabel = '서초';
        } else if (/일산|고양시|덕양구|978-7575/.test(telCardText)) {
          telBranchKey = 'ilsan';  telBranchLabel = '일산';
        }
        /* 이벤트 이름은 '전화' 기준 — 모바일에선 복사 직후 전화 앱이 실제로
           연결되고, 데스크탑에서도 전화번호를 눌렀다는 건 전화 의사 표시다.
           예전 이름(tel_copy_*)은 '복사'만 한 것처럼 읽혀 주소 복사
           (copy_address_*)·이메일 복사(copy_email_*)와 뭉뚱그려졌다.
           실제 통화 연결 여부는 will_dial 로 계속 구분 가능. */
        var telEventName = 'home_phone_call_' + telBranchKey + '_' + telDevice;
        var telHref      = link.href;

        function trackTel() {
          try {
            var payload = {
              item_type: 'phone_call',
              branch: telBranchLabel || 'unknown',
              device: telDevice,
              value: phone,
              will_dial: !isDesktop
            };
            if (careGuide) {
              payload.page = 'home';
              payload.section_key = 'care_preparation';
              payload.guide_position = link.closest('.hx-guide__footer') ? 'footer_phone' :
                (link.closest('#hx-ilsan-mail') ? 'step_02_recipient' : 'step_02_phone');
            }
            if (typeof window.gtag === 'function') {
              window.gtag('event', telEventName, payload);
            } else if (window.dataLayer && typeof window.dataLayer.push === 'function') {
              payload.event = telEventName;
              window.dataLayer.push(payload);
            }
          } catch (e) {}
        }

        /* 시각 피드백: 번호 텍스트를 잠깐 "복사완료" 로 교체 */
        function flashLink() {
          // Replacing innerText destroys the guide's branch/number spans and breaks switching.
          if (careGuide) return;
          var orig = numNode.innerText;
          numNode.innerText = '복사완료';
          link.classList.add('copy-success');
          setTimeout(function () {
            numNode.innerText = orig;
            link.classList.remove('copy-success');
          }, 1500);
        }

        function afterCopy() {
          flashLink();
          trackTel();
          if (!isDesktop) {
            /* 태블릿/모바일: 복사 직후 전화 앱 연결.
               flashLink 직후 즉시 이동해도 GA payload 는 큐에 박혀 있음. */
            setTimeout(function () { window.location.href = telHref; }, 50);
          }
          log('tel ' + (isDesktop ? 'copy-only' : 'copy+dial') + ':', phone);
        }

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(phone).then(afterCopy).catch(function () {
            fallbackCopy(phone);
            afterCopy();
          });
        } else {
          fallbackCopy(phone);
          afterCopy();
        }
      });
    });

    /* ──────────────────────────────────────────────────────────
       7. 지점 카드 → 상세페이지 이동 링크 (사진 / 이름 클릭)
         홈 맨 밑 지점 섹션의 각 카드 안에는 상세페이지로 넘어가는
         a 태그(사진 썸네일 + "서초 본원" 이름)가 들어 있음. 그 클릭을
         GA4 로 잡는다. 복사(.copy-text-button)·전화(tel:) 는 위에서
         이미 stopPropagation 으로 분리돼 있어 여기 안 걸린다.

         핵심: 이 a 태그는 클릭 즉시 페이지를 떠나므로 preventDefault
         하지 않고 그대로 이동시킨다. gtag 는 transport_type:'beacon'
         (GA4 기본) 으로 navigator.sendBeacon 을 써 언로드 중에도
         측정이 전송된다.
    ────────────────────────────────────────────────────────── */
    document.querySelectorAll('.home_branch-card').forEach(function (card) {
      var cardText = card.innerText || '';
      var dBranchKey = 'other';
      var dBranchLabel = '';
      if (/서초|2135-9119/.test(cardText)) {
        dBranchKey = 'seocho'; dBranchLabel = '서초';
      } else if (/일산|고양시|덕양구|978-7575/.test(cardText)) {
        dBranchKey = 'ilsan';  dBranchLabel = '일산';
      }

      card.querySelectorAll('a[href]').forEach(function (a) {
        /* 중복 부착 가드 */
        if (a.__helixDetailTracked) return;

        var href = a.getAttribute('href') || '';
        /* tel:/mailto:/앵커/js: 제외 — 실제 페이지 이동만 대상 */
        if (/^(tel:|mailto:|#|javascript:)/i.test(href.trim())) return;

        var url;
        try { url = new URL(a.href, location.href); } catch (e) { return; }
        if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
        /* 같은 사이트 안의 "다른" 페이지로 가는 링크만 (외부 지도 링크·
           현재 페이지 자기참조 제외) */
        if (url.origin !== location.origin) return;
        if (url.pathname === location.pathname) return;

        a.__helixDetailTracked = true;

        a.addEventListener('click', function () {
          var device = window.HelixVP ? HelixVP.device() : (window.innerWidth <= 767 ? 'mobile' : 'desktop');
          /* 사진(img/picture) 을 품은 링크면 'image', 아니면 'text' */
          var clickArea = a.querySelector('img, picture') ? 'image' : 'text';
          var eventName = 'open_detail_' + dBranchKey + '_' + device;
          var payload = {
            item_type: 'branch_detail_link',
            branch: dBranchLabel || 'unknown',
            device: device,
            click_area: clickArea,
            value: url.pathname,
            transport_type: 'beacon'
          };
          try {
            if (typeof window.gtag === 'function') {
              window.gtag('event', eventName, payload);
            } else if (window.dataLayer && typeof window.dataLayer.push === 'function') {
              payload.event = eventName;
              window.dataLayer.push(payload);
            }
          } catch (e) {}
          log('branch detail click:', eventName, clickArea, url.pathname);
        });
      });
    });

    initialized = true;
    log('all sections initialized');
    return true;
  }

  /* ============================================================
     initZigLine: 지그 라인 (헬릭스 X + bt-box-2 바텀 → 섹션 3 헤딩 첫 글자 탑)
     Z형 2꺾임 곡선 SVG path + stroke-dashoffset 스크롤 연동

     경로 형태:
       구간1(수직 하강) → 꼭지점1(곡선) → 구간2(오른쪽 20° 대각선)
                        → 꼭지점2(곡선) → 구간3(수직 하강)
       구간1 : 구간3 = 1.5 : 1
  ============================================================ */
  /* ============================================================
     initSimpleVerticalLine: 모바일 sec2→sec3 단순 수직 1px 블루 라인
     btn2 바텀 중앙 → sec3 헤딩 탑. divider.js 헬릭스 라인과 동일 패턴
     (Draw / Hold / Erase ScrollTrigger).
  ============================================================ */
  function initSimpleVerticalLine(btn2, sec3Head) {
    var scrollY    = window.scrollY || window.pageYOffset;
    var btn2R      = btn2.getBoundingClientRect();
    var startX     = btn2R.left + btn2R.width / 2;
    var startY_abs = btn2R.bottom + scrollY;
    var endY_abs   = sec3Head.getBoundingClientRect().top + scrollY;
    var H          = endY_abs - startY_abs;
    if (H < 40) { log('mZig: H too small → skip'); return; }

    var navbar = document.querySelector('.w-nav') ||
                 document.querySelector('nav')    ||
                 document.querySelector('header') || null;
    var navZ   = navbar ? parseInt(getComputedStyle(navbar).zIndex, 10) : NaN;
    var svgZ   = (!isNaN(navZ) && navZ > 0) ? navZ - 1 : 999;

    var svg  = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');

    var pad   = 4;
    var svgW  = pad * 2 + 1;
    svg.style.cssText =
      'position:absolute;pointer-events:none;overflow:visible;z-index:' + svgZ + ';';
    svg.style.left   = (startX - svgW / 2) + 'px';
    svg.style.top    = startY_abs + 'px';
    svg.style.width  = svgW + 'px';
    svg.style.height = H + 'px';
    svg.setAttribute('width',  svgW);
    svg.setAttribute('height', Math.ceil(H));

    path.setAttribute('fill',         'none');
    path.setAttribute('stroke',       '#0075d6');
    path.setAttribute('stroke-width', '1');
    path.setAttribute('stroke-linecap',  'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('class',        'helix-line-path');

    var cx = pad;
    path.setAttribute('d', 'M ' + cx.toFixed(2) + ' 0 L ' + cx.toFixed(2) + ' ' + H.toFixed(2));

    svg.appendChild(path);
    if (getComputedStyle(document.body).position === 'static') {
      document.body.style.position = 'relative';
    }
    document.body.appendChild(svg);
    zigSvgEl = svg;

    var pathLength = path.getTotalLength() || H;
    path.setAttribute('stroke-dasharray', '0 ' + pathLength);

    var headProgress = 0;
    var tailProgress = 0;
    function applyDash() {
      var tail       = Math.min(tailProgress, headProgress);
      var visibleLen = (headProgress - tail) * pathLength;
      var dashOffset = -tail * pathLength;
      path.setAttribute('stroke-dasharray',  visibleLen + ' ' + pathLength);
      path.setAttribute('stroke-dashoffset', dashOffset);
    }

    /* Draw: btn2 바텀 마커가 뷰포트 center 도달 → sec3 헤딩 top 75% 까지 그리기 */
    var marker = document.createElement('div');
    marker.setAttribute('data-zig-marker-mobile', '1');
    marker.style.cssText =
      'position:absolute;top:' + startY_abs + 'px;left:0;' +
      'width:1px;height:1px;pointer-events:none;';
    document.body.appendChild(marker);
    zigMarkerEl = marker;

    zigTriggers.push(ScrollTrigger.create({
      trigger: marker,
      start: 'top center',
      endTrigger: sec3Head,
      end: 'top 75%',
      scrub: true,
      markers: DEBUG,
      onUpdate: function (self) {
        headProgress = self.progress;
        applyDash();
      }
    }));

    /* Erase: btn2 바텀이 헤더 하단에 닿는 순간 꼬리 출발 → sec3 헤딩 top 20% 에서 소멸
       (top 40% → 20% 로 늦춤 — 선이 좀 더 오래 보이도록) */
    var navbarH    = (navbar && navbar.getBoundingClientRect().height) || 0;
    var eraseStart = 'bottom ' + (navbarH > 0 ? navbarH + 'px' : 'top');
    log('mZig navbarH=' + navbarH + ' eraseStart="' + eraseStart + '" H=' + H.toFixed(0));
    zigTriggers.push(ScrollTrigger.create({
      trigger: btn2,
      start: eraseStart,
      endTrigger: sec3Head,
      end: 'top 20%',
      scrub: true,
      markers: DEBUG,
      onUpdate: function (self) {
        tailProgress = self.progress;
        applyDash();
      }
    }));

    log('mobile vertical zig-line drawn, H=' + H.toFixed(0));
  }

  function initZigLine() {
    if (zigInitialized) return;
    if (!window.gsap || !window.ScrollTrigger) return;

    /* The line ends in sec3, independently of other sections' heading order.
       Layout rects exclude headings inside a hidden device-specific copy. */
    var btn1     = document.querySelector('.bt-box-1 .discover-helix_button');
    var btn2     = document.querySelector('.bt-box-2');
    var headings = document.querySelectorAll(
      '.home_background_3 .section2-heading, .home_background_3-mobile .section2-heading'
    );
    var sec3Head = null;
    for (var i = 0; i < headings.length; i++) {
      if (headings[i].getClientRects().length && isVisible(headings[i])) {
        sec3Head = headings[i]; break;
      }
    }

    /* 모바일은 btn1(hero) 의존 없이 btn2 + sec3Head 만 있으면 됨 */
    var isMobile = window.innerWidth <= 767;
    if (!btn2 || !sec3Head || (!isMobile && !btn1)) {
      log('zigLine: btn1=' + !!btn1 + ' btn2=' + !!btn2 + ' sec3Head=' + !!sec3Head + ' → skip');
      return;
    }

    /* ── 모바일 분기: 단순 수직 1px 블루 라인 ─────────────────────
       1컬럼 레이아웃에 Z형 곡선이 어울리지 않아 헬릭스 라인과 동일한
       단순 vertical pattern. 시작 X = bt-box-2 가로 중앙.

       모바일 전용 visible 재픽업 (데스크 분기 영향 없음):
       - 위쪽 querySelector / isVisible 은 display:none 부모 자식을
         visible 로 오판 → hidden 데스크 사본을 잡아 H<40 skip 발생.
       - getBoundingClientRect 0×0 검사로 DOM 사본 중 실제 렌더되는
         것만 픽업 (display:none 조상까지 정확히 거름). */
    if (isMobile) {
      function isRenderedMobile(el) {
        if (!el) return false;
        var r = el.getBoundingClientRect();
        return r.width > 0 || r.height > 0;
      }

      var mBtn2 = null;
      var allBtn2 = document.querySelectorAll('.bt-box-2');
      for (var bi = 0; bi < allBtn2.length; bi++) {
        if (isRenderedMobile(allBtn2[bi])) { mBtn2 = allBtn2[bi]; break; }
      }

      var mSec3 = null;
      for (var hi = 0; hi < headings.length; hi++) {
        if (isRenderedMobile(headings[hi])) {
          mSec3 = headings[hi]; break;
        }
      }

      if (!mBtn2 || !mSec3) {
        log('mZig: visible pick failed mBtn2=' + !!mBtn2 +
            ' mSec3=' + !!mSec3 + ' sec3Candidates=' + headings.length + ' → skip');
        return;
      }
      initSimpleVerticalLine(mBtn2, mSec3);
      zigInitialized = true;
      return;
    }

    /* 섹션3 헤딩 첫 글자 위치 측정 */
    function getFirstCharRect(el) {
      var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      var node;
      while ((node = walker.nextNode())) {
        if (node.textContent.trim()) break;
      }
      if (!node) return null;
      var range = document.createRange();
      range.setStart(node, 0);
      range.setEnd(node, 1);
      return range.getBoundingClientRect();
    }

    var charRect = getFirstCharRect(sec3Head);
    if (!charRect) {
      log('zigLine: sec3Head first char not found → skip');
      return;
    }

    /* ── 시작 / 끝 Y 좌표 계산 ──────────────────────────────── */
    var scrollY    = window.scrollY || window.pageYOffset;

    var btn1R      = btn1.getBoundingClientRect();
    var btn2R      = btn2.getBoundingClientRect();
    var startX     = btn1R.left + btn1R.width / 2;  /* 헬릭스 라인과 동일 X */
    var startY_abs = btn2R.bottom + scrollY;         /* bt-box-2 바텀 */

    /* 끝점 Y: 첫 글자 탑 - 0.5vw (없으면 sec3Head 탑 사용) */
    var halfVW   = window.innerWidth * 0.005;
    var endY_abs = charRect
      ? charRect.top + scrollY - halfVW
      : sec3Head.getBoundingClientRect().top + scrollY - halfVW;

    var H = endY_abs - startY_abs;
    if (H < 40) { log('zigLine: H too small → skip'); return; }

    /* ── Z형 기하학 (20° 각도 유지, 구간1:구간3 = 1.5:1) ── */
    /*   endX = 첫 글자 실제 X, Dx에 따라 구간2 늘어남        */
    var ang   = 20 * Math.PI / 180;
    var sin20 = Math.sin(ang);
    var cos20 = Math.cos(ang);
    var tan20 = Math.tan(ang);

    /* endX: 첫 글자('우')의 가로 중앙 → 구간3가 '우' 중앙에 위치 */
    var endX  = charRect
      ? charRect.left + charRect.width / 2
      : sec3Head.getBoundingClientRect().left;
    var Dx    = endX - startX;
    var absDx = Math.abs(Dx);
    var dir   = Dx >= 0 ? 1 : -1;

    /* 수평선 기준 20° 우하향 → diag_y = |Dx| * tan20 ≈ 0.364 * |Dx|
       (수직선 기준이면 diag_y ≈ 2.75|Dx|로 H 초과 → 직선 폴백) */
    var diag_y = absDx * tan20;
    var k      = (H - diag_y) / 2.5;  /* k>0이어야 Z형 가능 */

    var seg1 = 1.5 * k;
    var seg3 = k;

    log('zigLine H=' + H.toFixed(0) + ' Dx=' + Dx.toFixed(0) +
        ' diag_y=' + diag_y.toFixed(0) + ' k=' + k.toFixed(0) +
        ' seg1=' + seg1.toFixed(0) + ' seg3=' + seg3.toFixed(0));

    /* ── SVG 컨테이너 설정 ───────────────────────────────────── */
    var zigSvg  = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    var zigPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');

    var navbar = document.querySelector('.w-nav') ||
                 document.querySelector('nav')    ||
                 document.querySelector('header') || null;
    var navZ = navbar ? parseInt(getComputedStyle(navbar).zIndex, 10) : NaN;
    var svgZ = (!isNaN(navZ) && navZ > 0) ? navZ - 1 : 999;

    zigSvg.style.cssText =
      'position:absolute;pointer-events:none;overflow:visible;z-index:' + svgZ + ';';
    zigPath.setAttribute('fill',             'none');
    zigPath.setAttribute('stroke',           '#0075d6');
    zigPath.setAttribute('stroke-width',     '1.3');
    zigPath.setAttribute('stroke-linecap',   'round');
    zigPath.setAttribute('stroke-linejoin',  'round');
    zigPath.setAttribute('shape-rendering',  'geometricPrecision');
    zigPath.setAttribute('class',            'helix-line-path');
    zigSvg.appendChild(zigPath);

    if (getComputedStyle(document.body).position === 'static') {
      document.body.style.position = 'relative';
    }
    document.body.appendChild(zigSvg);
    zigSvgEl = zigSvg;

    /* SVG: startX 와 endX 양방향 포괄 */
    var pad      = 20;
    var svgLeft  = Math.min(startX, endX) - pad;
    var svgWidth = absDx + pad * 2;
    var lineH    = H;

    zigSvg.style.left   = svgLeft + 'px';
    zigSvg.style.top    = startY_abs + 'px';
    zigSvg.style.width  = svgWidth + 'px';
    zigSvg.style.height = lineH + 'px';
    zigSvg.setAttribute('width',  svgWidth);
    zigSvg.setAttribute('height', Math.ceil(lineH));

    /* SVG 내부 좌표 */
    var relSX = startX - svgLeft;  /* 시작 X (SVG 기준) */
    var relEX = endX   - svgLeft;  /* 끝 X (SVG 기준) */

    /* ── 경로 빌드 ─────────────────────────────────────────── */
    function f(n) { return n.toFixed(2); }

    var diagLen = 0;
    var pathD;
    if (k <= 0) {
      /* 폴백: 단순 대각선 (diag_y >= H, 구간1/3 공간 없음) */
      log('zigLine: k<=0, simple diagonal fallback');
      pathD = ['M', f(relSX), '0', 'L', f(relEX), f(lineH)].join(' ');
    } else {
      diagLen = Math.sqrt(absDx * absDx + diag_y * diag_y);
      /* 곡률 r: 곡선 시작점을 꼭지점에서 더 멀리 → 더 유려한 곡선 */
      var r = Math.min(seg1 * 0.6, seg3 * 0.6, diagLen * 0.5);
      r = Math.max(r, 12);

      var bend1Y = seg1;
      var bend2Y = seg1 + diag_y;

      /* 수평선 기준 20° → 대각선 단위 벡터 = (cos20, sin20) */
      pathD = [
        'M',  f(relSX),                           '0',
        'L',  f(relSX),                           f(bend1Y - r),
        'Q',  f(relSX),                           f(bend1Y),
              f(relSX + dir * r * cos20),          f(bend1Y + r * sin20),
        'L',  f(relEX - dir * r * cos20),          f(bend2Y - r * sin20),
        'Q',  f(relEX),                           f(bend2Y),
              f(relEX),                           f(bend2Y + r),
        'L',  f(relEX),                           f(lineH)
      ].join(' ');
    }

    zigPath.setAttribute('d', pathD);

    var pathLength = zigPath.getTotalLength() || lineH;
    zigPath.setAttribute('stroke-dasharray',  '0 ' + pathLength);
    zigPath.setAttribute('stroke-dashoffset', '0');

    /* ── 비선형 tailProgress 맵핑 ────────────────────────────────
       사선의 path 길이는 길지만 세로 높이(diag_y)는 짧아
       선형 erase시 사선 구간이 시각적으로 빠르게 사라짐.
       사선 구간에 diagLen/diag_y 배의 rawProgress 윈도우를 할당해
       사선이 수직 구간과 비슷한 체감 속도로 지워지도록 보정.
    ── */
    var _p1  = seg1 / H;
    var _q1  = seg1 / pathLength;
    var _q2  = (seg1 + diagLen) / pathLength;
    /* 사선 구간 확장 배수: 최대 3배, 단 p2 가 0.92 초과 시 축소 */
    var _exp = (diagLen > 0 && diag_y > 0) ? Math.min(diagLen / diag_y, 3.0) : 1;
    var _p2  = Math.min(_p1 + _exp * (diag_y / H), 0.92);

    function remapTail(r) {
      if (k <= 0 || diagLen === 0) return r;
      if (r <= _p1) {
        return _p1 > 0 ? r * (_q1 / _p1) : 0;
      } else if (r <= _p2) {
        var t = (r - _p1) / (_p2 - _p1);
        return _q1 + t * (_q2 - _q1);
      } else {
        var t2 = (r - _p2) / (1 - _p2);
        return _q2 + t2 * (1 - _q2);
      }
    }
    log('zigLine remap: p1=' + _p1.toFixed(3) + ' p2=' + _p2.toFixed(3) +
        ' q1=' + _q1.toFixed(3) + ' q2=' + _q2.toFixed(3) + ' exp=' + _exp.toFixed(2));

    /* ── head / tail progress ───────────────────────────────── */
    var headProgress = 0;
    var tailProgress = 0;

    function applyDash() {
      if (!pathLength) return;
      var tail       = Math.min(tailProgress, headProgress);
      var visibleLen = (headProgress - tail) * pathLength;
      var dashOffset = -tail * pathLength;
      zigPath.setAttribute('stroke-dasharray',  visibleLen + ' ' + pathLength);
      zigPath.setAttribute('stroke-dashoffset', dashOffset);
    }

    /* 마커: bt-box-2 바텀 절대 좌표 (Draw 기준점) */
    var marker = document.createElement('div');
    marker.setAttribute('data-zig-marker', '1');
    marker.style.cssText =
      'position:absolute;top:' + startY_abs + 'px;left:0;' +
      'width:1px;height:1px;pointer-events:none;';
    document.body.appendChild(marker);
    zigMarkerEl = marker;

    /* Draw: marker top → 뷰포트 center → sec3 헤딩 top 75% */
    zigTriggers.push(ScrollTrigger.create({
      trigger: marker,
      start: 'top center',
      endTrigger: sec3Head,
      end: 'top 75%',
      scrub: true,
      markers: DEBUG,
      onUpdate: function (self) {
        headProgress = self.progress;
        applyDash();
      }
    }));

    /* Erase: btn2 bottom이 헤더 하단에 가려지는 순간 꼬리 출발 (헬릭스 라인과 동일) */
    var navbarH    = (navbar && navbar.getBoundingClientRect().height) || 0;
    var eraseStart = 'bottom ' + (navbarH > 0 ? navbarH + 'px' : 'top');
    log('zigLine navbarH=' + navbarH + ' eraseStart="' + eraseStart + '"');
    zigTriggers.push(ScrollTrigger.create({
      trigger: btn2,
      start: eraseStart,
      endTrigger: sec3Head,
      end: 'top 40%',
      scrub: true,
      markers: DEBUG,
      onUpdate: function (self) {
        tailProgress = remapTail(self.progress);
        applyDash();
      }
    }));

    log('zigLine done, endX=' + endX.toFixed(0));
    zigInitialized = true;
  }

  /* ============================================================
     초기화 재시도
  ============================================================ */
  function retryInit() {
    var n  = 0;
    var iv = setInterval(function () {
      if (initSectionsOnce() || ++n >= 50) clearInterval(iv);
    }, 100);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', retryInit);
  } else {
    setTimeout(retryInit, 500);
  }

  window.addEventListener('load', retryInit);
  window.Webflow = window.Webflow || [];
  window.Webflow.push(retryInit);

  /* section1.js DOM 복원 완료 → ScrollTrigger 위치 재측정 + 지그 라인 초기화 */
  window.addEventListener('helix-s1-done', function () {
    setTimeout(function () {
      initHeadingPairs();
      if (window.ScrollTrigger && ScrollTrigger.refresh) {
        ScrollTrigger.refresh();
        log('ScrollTrigger refreshed after helix-s1-done');
      }
      initZigLine();
    }, 100);
  });

  /* 폴백: section1이 없어도 load 후 1.5초 뒤 강제 refresh + 지그 라인 초기화 */
  window.addEventListener('load', function () {
    setTimeout(function () {
      initHeadingPairs();
      if (window.ScrollTrigger && ScrollTrigger.refresh) {
        ScrollTrigger.refresh();
        log('ScrollTrigger refreshed (fallback)');
      }
      if (!zigInitialized) initZigLine();
    }, 1500);
  });

  /* ============================================================
     리사이즈 대응: 지그/세로 라인 폐기 → 재측정 후 재생성
     - SVG 좌표·path 가 init 시점 픽셀로 박혀 있어 resize 시 어긋남
     - 모바일↔데스크 분기 전환도 자동 흡수 (initZigLine 내부에서 isMobile 재판정)
  ============================================================ */
  function cleanupZig() {
    zigTriggers.forEach(function (t) { try { t.kill(); } catch (e) {} });
    zigTriggers = [];
    if (zigSvgEl    && zigSvgEl.parentNode)    zigSvgEl.parentNode.removeChild(zigSvgEl);
    if (zigMarkerEl && zigMarkerEl.parentNode) zigMarkerEl.parentNode.removeChild(zigMarkerEl);
    zigSvgEl = null; zigMarkerEl = null;
    zigInitialized = false;
  }

  var zigResizeT = null;
  window.addEventListener('resize', function () {
    if (zigResizeT) clearTimeout(zigResizeT);
    zigResizeT = setTimeout(function () {
      log('resize → zig relayout');
      initHeadingPairs();
      initCardSections();
      cleanupZig();
      initZigLine();
      if (window.ScrollTrigger && ScrollTrigger.refresh) ScrollTrigger.refresh();
    }, 150);
  });
})();
