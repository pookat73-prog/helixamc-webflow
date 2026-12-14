/* H08 care-preparation page; content/actions retained from the published guide. */
(function(){'use strict';
function init(){
const guide=document.getElementById('care-preparation-guide');
if(!guide||guide.dataset.hxCareReady)return;
// Webflow imports HTML button controls as Link nodes. Restore their intended
// native button semantics before attaching this page's own interactions.
guide.querySelectorAll('[type="button"]').forEach(function(node){
  if(node.tagName==='BUTTON')return;
  const button=document.createElement('button');
  [...node.attributes].forEach(function(a){if(a.name!=='href')button.setAttribute(a.name,a.value)});
  button.type='button';
  while(node.firstChild)button.appendChild(node.firstChild);
  node.replaceWith(button);
});
document.getElementById('hx-seocho-mail').hidden=false;
document.getElementById('hx-ilsan-mail').hidden=true;
document.getElementById('hx-branch-parking-note').hidden=true;
guide.dataset.hxCareReady='1';
    // Use the shared gtag pipeline: session context and the raw-sheet mirror apply once.
    function guideContext(action, position, extra) {
      const selected = guide.querySelector('[data-branch][aria-pressed="true"]');
      return Object.assign({
        page: 'care_preparation',
        section_key: 'care_preparation',
        item_type: action,
        branch: selected && selected.dataset.branch === 'ilsan' ? '일산' : '서초',
        device: window.HelixVP ? window.HelixVP.device() : (window.innerWidth <= 767 ? 'mobile' : 'desktop'),
        guide_position: position,
        guide_result: 'clicked',
        transport_type: 'beacon'
      }, extra || {});
    }
    function trackGuide(action, params) {
      if (/\.webflow\.io$/i.test(location.hostname) || window.__helixNoMeasure) return;
      try {
        if (params.conv === 1) {
          window.__helixActed = 1;
          window.__helixActedType = params.conv_type;
        }
        if (typeof window.gtag === 'function') window.gtag('event', 'care_guide_' + action, params);
      } catch (error) { /* Measurement must not interrupt the guide. */ }
    }
    // Capture before the shared tel handler stops bubbling. Its existing phone
    // event remains the conversion; this event records only the guide click position.
    guide.querySelectorAll('a[href^="tel:"]').forEach(link => link.addEventListener('click', () => {
      const position = link.closest('.hx-guide__footer') ? 'footer_phone' :
        (link.closest('#hx-ilsan-mail') ? 'step_02_recipient' : 'step_02_phone');
      trackGuide('phone_click', guideContext('phone_click', position, {
        value: link.getAttribute('href'), conv: 0
      }));
    }, true));
    [document.getElementById('hx-branch-detail'), document.getElementById('hx-branch-page')].forEach(link => {
      link.addEventListener('click', () => {
        const action = link.id === 'hx-branch-detail' ? 'parking_click' : 'branch_click';
        trackGuide(action, guideContext(action, action === 'parking_click' ? 'step_03_parking' : 'footer_branch', {
          value: link.getAttribute('href')
        }));
      });
    });
    const emailCopies = [...guide.querySelectorAll('.hx-guide__email-copy')].map(button => ({
      button, status: button.closest('.hx-guide__email').querySelector('.hx-guide__copy-status')
    }));
    const addressCopyButton = document.getElementById('hx-copy-address');
    const addressCopyStatus = document.getElementById('hx-address-copy-status');
    const addressText = document.getElementById('hx-branch-address');
    function resetCopy() {
      emailCopies.forEach(({button, status}) => {
        button.classList.remove('is-copied');
        status.textContent = '';
      });
      addressCopyButton.classList.remove('is-copied');
      addressCopyStatus.textContent = '';
    }
    emailCopies.forEach(({button: copyButton, status: copyStatus}) => copyButton.addEventListener('click', async () => {
      const email = copyButton.querySelector('.hx-guide__email-value').textContent.trim();
      const params = guideContext('email_copy', 'step_02_email', {value: email});
      try {
        await navigator.clipboard.writeText(email);
        copyButton.classList.add('is-copied');
        copyStatus.textContent = '이메일 주소를 복사했습니다.';
        params.guide_result = 'success';
        params.conv = 1;
        params.conv_type = 'copy';
      } catch {
        copyStatus.textContent = '주소를 직접 선택해 복사해 주세요.';
        params.guide_result = 'failed';
        params.conv = 0;
      }
      trackGuide('email_copy', params);
    }));
    addressCopyButton.addEventListener('click', async () => {
      const params = guideContext('address_copy', 'step_03_address', {value: addressText.textContent.trim()});
      try {
        await navigator.clipboard.writeText(params.value);
        addressCopyButton.classList.add('is-copied');
        addressCopyStatus.textContent = '주소를 복사했습니다.';
        params.guide_result = 'success';
        params.conv = 1;
        params.conv_type = 'copy';
      } catch {
        addressCopyStatus.textContent = '주소를 직접 선택해 복사해 주세요.';
        params.guide_result = 'failed';
        params.conv = 0;
      }
      trackGuide('address_copy', params);
    });
    // Only verified public contact values are included. No unconfirmed Kakao link.
    const branches = {
      seocho: {name:'서초 본원',short:'서초',phone:'02-2135-9119',tel:'0221359119',address:'서울특별시 서초구 신반포로 162, 르본시티 2층',parking:'르본시티 옆 지상주차장',parkingBenefit:'2시간 30분 무료',parkingNote:'',url:'/seocho#map'},
      ilsan: {name:'일산 분원',short:'일산',phone:'031-978-7575',tel:'0319787575',address:'경기도 고양시 덕양구 중앙로 439',parking:'건물 지하주차장',parkingBenefit:'무료 이용',parkingNote:'만차 시 건너편 서정마을 1·2공영주차장 이용 · 내원 시간 기준 주차비 전액 지원',url:'/ilsan#map'}
    };
    guide.querySelectorAll('[data-branch]').forEach(button => button.addEventListener('click', () => {
      const key = button.dataset.branch;
      const branch = branches[key];
      const wasSelected = button.getAttribute('aria-pressed') === 'true';
      guide.querySelectorAll('[data-branch]').forEach(el => el.setAttribute('aria-pressed',String(el === button)));
      guide.querySelectorAll('[data-branch-phone]').forEach(el => {
        el.href = 'tel:' + branch.tel;
        el.setAttribute('aria-label',branch.name + ' 전화 문의 ' + branch.phone);
      });
      guide.querySelector('[data-phone-number]').textContent = branch.phone;
      guide.querySelector('[data-footer-branch]').textContent = branch.short;
      document.getElementById('hx-seocho-mail').hidden = key !== 'seocho';
      document.getElementById('hx-ilsan-mail').hidden = key !== 'ilsan';
      document.getElementById('hx-branch-address').textContent = branch.address;
      addressCopyButton.setAttribute('aria-label',branch.name + ' 주소 복사: ' + branch.address);
      document.getElementById('hx-branch-parking').textContent = branch.parking;
      document.getElementById('hx-branch-parking-benefit').textContent = branch.parkingBenefit;
      document.getElementById('hx-branch-parking-note').textContent = branch.parkingNote;
      document.getElementById('hx-branch-parking-note').hidden = !branch.parkingNote;
      const detail = document.getElementById('hx-branch-detail');
      detail.href = branch.url;
      detail.setAttribute('aria-label',branch.name + ' 주차 안내 자세히 보기');
      const branchPage = document.getElementById('hx-branch-page');
      branchPage.href = branch.url.split('#')[0];
      branchPage.setAttribute('aria-label',branch.name + ' 상세 페이지');
      document.getElementById('hx-branch-status').textContent = branch.name + '의 연락처와 위치 안내로 변경했습니다.';
      resetCopy();
      trackGuide('branch_select', guideContext('branch_select', 'branch_selector', {
        value: key, guide_result: wasSelected ? 'unchanged' : 'changed'
      }));
    }));

guide.querySelector('[data-guide-action="send"]').addEventListener('click',function(){
trackGuide('send_click',guideContext('send_click','footer_send',{value:'#hx-prep-send'}));
});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
