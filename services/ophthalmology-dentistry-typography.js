(() => {
  'use strict';

  if (location.hostname !== 'helixanimalmedicalcenter.webflow.io') return;

  const department = document.querySelector('main:is(#hx-om-page, #hx-dt-page)');
  if (!department) return;

  // Reuse the global keyword mask and diagnostic imaging's step-copy class.
  department.querySelector('.sj_intro_eng-keyword')?.classList.add('subject-eng-keyword');
  for (const description of department.querySelectorAll('.sj_di_step-card > .nomal-parag.for-sub-body')) {
    description.classList.add('hx-di-step-desc');
  }
})();
