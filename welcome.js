'use strict';
// First run, in three steps: sign in, see how OuterMind works, bring in your
// saves. Everything else (connecting an agent, permissions, modules) waits
// until it's needed. Opens from the desktop (app.html?welcome) or on a first visit.

(() => {
  const doneKey = 'outermind-welcome-v1';
  const params = new URLSearchParams(location.search);
  let seen = false;
  try { seen = localStorage.getItem(doneKey) === 'done'; } catch {}
  if (!params.has('welcome') && (seen || params.has('import'))) return;
  if (params.has('welcome')) history.replaceState(null, '', location.pathname);

  const steps = ['Sign in', 'How OuterMind works', 'Your saves'];
  let step = 0, signedIn = false, pinterestOpen = false;
  const root = document.createElement('section');
  root.id = 'om-welcome';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'welcome-title');

  const brand = file => `<img src="onboarding-assets/brands/${file}" alt="">`;
  const glyph = cls => `<span class="welcome-glyph ${cls}" aria-hidden="true"></span>`;
  const sources = [
    ['pinterest', brand('pinterest.svg'), 'Pinterest', 'Boards and pins', 'Connect'],
    ['notion', brand('notion.svg'), 'Notion', 'Class notes and pages', 'Connect'],
    ['figma', brand('figma.svg'), 'Figma', 'Frames you mark', 'Connect'],
    ['source', '<img src="onboarding-assets/brands/mobbin.ico" alt="" style="border-radius:5px">', 'Mobbin', 'Saved screens and flows', 'Connect'],
    ['phone', glyph('is-phone'), 'Phone app', 'Photos, screenshots, voice notes', 'Get the app'],
    ['browser', glyph('is-round'), 'Browser extension', 'Pages, links, bookmarks, highlights', 'Add to Chrome'],
    ['downloads', glyph('is-file'), 'Files', 'Downloads, images, PDFs', 'Choose']
  ];

  function finish(then) {
    try { localStorage.setItem(doneKey, 'done'); } catch {}
    root.classList.add('is-leaving');
    setTimeout(() => { root.remove(); document.body.classList.remove('welcome-open'); then?.(); }, 220);
  }

  function view() {
    const aside = `<aside><div class="welcome-brand"><img src="outermind.png" alt="">OuterMind</div>
      <ol class="welcome-steps">${steps.map((name, i) => `<li class="${i === step ? 'is-on' : i < step ? 'is-done' : ''}" ${i === step ? 'aria-current="step"' : ''}>${name}</li>`).join('')}</ol>
      <p class="welcome-foot">Three steps. Everything else waits until you need it.</p></aside>`;
    let main = '';
    if (step === 0) main = `<h1 id="welcome-title" tabindex="-1">Welcome to OuterMind</h1>
      <p class="welcome-lead">Keep what you save in one place, and hand it to any AI tool when you start making.</p>
      <div class="welcome-signin"><button type="button" class="primary" data-welcome="google">Continue with Google</button><button type="button" data-welcome="email">Continue with email</button></div>
      <p class="welcome-fine">${signedIn ? '✓ Signed in' : 'Free for 30 days. No card needed. This prototype doesn’t create a real account.'}</p>`;
    if (step === 1) main = `<div class="welcome-head"><h1 id="welcome-title" tabindex="-1">How OuterMind works</h1><button type="button" class="welcome-link" data-welcome="next">Skip</button></div>
      <iframe class="welcome-how" src="how-it-works.html" title="How OuterMind works, a short animation"></iframe>
      <div class="welcome-actions"><span></span><button type="button" class="primary" data-welcome="next">Continue</button></div>`;
    if (step === 2) main = `<h1 id="welcome-title" tabindex="-1">Bring in your saves</h1>
      <p class="welcome-lead">Your references already live in Pinterest, Notion, Figma, Mobbin, your phone and your downloads. Bring them in once and OuterMind keeps them in sync.</p>
      <div class="welcome-sources">${sources.map(([mode, icon, name, copy, act]) => `<button type="button" class="welcome-source ${mode === 'pinterest' && pinterestOpen ? 'is-on' : ''}" data-welcome-source="${mode}" data-provider="${mode === 'source' ? 'Mobbin' : ''}">
        ${icon}<strong>${name}</strong><small>${copy}</small><span class="welcome-act">${act}</span></button>`).join('')}</div>
      ${pinterestOpen ? `<form class="welcome-pinterest" data-src-form="pinterest-onramp">${brand('pinterest.svg')}
        <label class="visually-hidden" for="welcome-pin">Your Pinterest profile or board link</label>
        <input id="welcome-pin" name="url" type="text" inputmode="url" autocomplete="off" spellcheck="false" required placeholder="pinterest.com/yourname or a board link">
        <button type="submit">Bring in</button></form>` : ''}
      <div class="welcome-actions"><button type="button" class="welcome-link" data-welcome="skip">Skip for now</button><button type="button" class="primary" data-welcome="library">Open my library</button></div>`;
    root.innerHTML = `<div class="welcome-shell">${aside}<main>${main}</main></div>`;
  }

  function show(focus = true) {
    view();
    if (focus) (root.querySelector('#welcome-pin') || root.querySelector('h1')).focus({ preventScroll: true });
  }

  root.addEventListener('click', event => {
    const el = event.target.closest('[data-welcome],[data-welcome-source]');
    if (!el) return;
    const action = el.dataset.welcome;
    if (action === 'google' || action === 'email') {
      signedIn = true; view();
      setTimeout(() => { step = 1; show(); }, 650);
    }
    if (action === 'next') { step = 2; show(); }
    if (action === 'skip' || action === 'library') finish(() => { if (typeof go === 'function') { resetOrganizeBrowse?.(); moduleView = 'Module'; go('Modules'); } });
    const mode = el.dataset.welcomeSource;
    if (mode === 'pinterest') { pinterestOpen = !pinterestOpen; return show(); }
    if (mode) finish(() => { collectMode = mode; importProvider = el.dataset.provider || ''; go('Collect', ''); });
  });

  // sources.js picks up the Pinterest form (it starts the import); close this over it.
  // (window capture runs before sources.js, which stops the event at the document.)
  window.addEventListener('submit', event => {
    if (root.contains(event.target) && event.target.matches('[data-src-form="pinterest-onramp"]') && event.target.elements.url.value.trim()) finish();
  }, true);

  root.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const items = [...root.querySelectorAll('button, input, iframe, [tabindex]')].filter(el => !el.disabled);
    const first = items[0], last = items.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  const mount = () => { document.body.append(root); document.body.classList.add('welcome-open'); show(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
