'use strict';

// Standalone mode: run OuterMind as a regular web app, without the simulated
// macOS desktop. The desktop DOM stays in the page (the other scripts expect
// it) but is hidden by standalone.css; this file drives it behind the scenes.
(() => {
  const workspace = document.getElementById('om-workspace');
  const onboarding = document.getElementById('om-onboarding');
  const codex = document.getElementById('codex-window');

  // Skip setup: mark it complete before onboarding.js reads the flag, so the
  // app opens straight into the workspace.
  try {
    const key = 'outermind-onboarding-v8';
    if (JSON.parse(localStorage.getItem(key))?.completed !== true) {
      localStorage.setItem(key, JSON.stringify({completed: true}));
    }
  } catch {
    localStorage.setItem('outermind-onboarding-v8', JSON.stringify({completed: true}));
  }

  // Skip the first-run import tutorial too (0 = skipped; it can be replayed
  // from the app). A saved value means the user already chose; keep it.
  try {
    if (localStorage.getItem('outermind-import-tutorial-v2') === null) {
      localStorage.setItem('outermind-import-tutorial-v2', '0');
    }
  } catch {}

  // Full-bleed layout instead of a floating window.
  workspace.classList.add('window-zoomed');

  // "Open in Chrome" for the community page: open the real page in a new tab.
  // Registered before desktop.js, so it runs first and stops the fake browser.
  window.addEventListener('outermind:open-community', event => {
    event.stopImmediatePropagation();
    window.open('community.html', '_blank', 'noopener');
  });

  const launch = () => document.querySelector('.om-launch-shortcut').click();

  // Closing the Codex window used to return to the desktop; return to the app.
  new MutationObserver(() => {
    if (codex.hidden && workspace.hidden && !onboarding.open) launch();
  }).observe(codex, {attributes: true, attributeFilter: ['hidden']});

  // Boot straight into the app (setup dialog the first time, workspace after).
  window.addEventListener('load', () => setTimeout(() => {
    if (workspace.hidden && !onboarding.open && codex.hidden) launch();
  }, 0));
})();

// ── Library enhancements (standalone only) ─────────────────────────────────
// Kind tags become filters; empty modules are dimmed; plain-language tooltips;
// a one-line status under the title. The app re-renders #main often, so this
// re-applies itself after each render.
(() => {
  const main = document.getElementById('main');
  if (!main) return;
  let kindFilter = '';
  let busy = false;

  const tips = {
    'Import': 'Bring references in from Pinterest, Figma, Notion and other sources',
    'Library': 'Everything you have saved, grouped by collection',
    'Create with AI': 'Start a prototype or brief using your references as context',
    'Maintain': 'Keep your library current and review how your agent uses it',
    'Community': 'See libraries and workflows shared by other designers'
  };

  function enhance() {
    if (busy) return;
    busy = true;
    try {
      // Plain-language tooltips and dimmed empty modules in the sidebar.
      document.querySelectorAll('#nav button').forEach(button => {
        const label = button.querySelector('.sidebar-label')?.textContent.trim() || button.textContent.trim();
        if (tips[label] && !button.title) button.title = tips[label];
        const count = button.querySelector('small');
        if (count) button.classList.toggle('is-empty', count.textContent.trim() === '0');
      });

      const heading = main.querySelector('.library-heading');
      const tools = main.querySelector('.library-tools');
      const cards = [...main.querySelectorAll('.organize-card')];

      // Kind filters.
      const oldBar = main.querySelector('.kind-filters');
      const parked = main.querySelector('.library-heading .organize-view-options');
      if (parked && tools) { (tools.querySelector('.row') || tools).prepend(parked); parked.classList.remove('filters-options'); }
      oldBar?.remove();
      const kinds = new Map();
      cards.forEach(card => {
        const kind = card.querySelector('.tile-tag')?.textContent.trim();
        if (kind) kinds.set(kind, (kinds.get(kind) || 0) + 1);
      });
      if (kindFilter && !kinds.has(kindFilter)) kindFilter = '';
      if (tools && kinds.size > 1) {
        const bar = document.createElement('div');
        bar.className = 'kind-filters';
        bar.setAttribute('role', 'group');
        bar.setAttribute('aria-label', 'Filter by kind');
        const make = (label, value, count) => {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'kind-chip';
          chip.dataset.kind = value;
          chip.setAttribute('aria-pressed', String(kindFilter === value));
          chip.textContent = count == null ? label : `${label} ${count}`;
          return chip;
        };
        bar.append(make('All', '', null), ...[...kinds].sort().map(([kind, count]) => make(kind, kind, count)));
        tools.before(bar);

        // Senior-designer layout: the primary action (+ Add) sits on the title row beside the
        // view tabs; the view controls (View options) sit at the end of the filter row.
        const add = tools.querySelector('[data-action="manual-reference"]');
        const options = tools.querySelector('.organize-view-options');
        if (add && heading) { add.classList.add('header-add'); heading.append(add); }
        if (options && heading) { options.classList.add('filters-options'); (add || heading.lastElementChild).before(options); }
        tools.classList.add('is-folded');
      }

      // Apply the filter; hide shelves with nothing left.
      cards.forEach(card => {
        const kind = card.querySelector('.tile-tag')?.textContent.trim() || '';
        card.hidden = !!kindFilter && kind !== kindFilter;
      });
      main.querySelectorAll('.module-shelf, .design-shelf').forEach(shelf => {
        const own = [...shelf.querySelectorAll('.organize-card')];
        shelf.hidden = !!kindFilter && own.length > 0 && own.every(card => card.hidden);
      });

      // Explain the disabled Canvas save button.
      const save = main.querySelector('#board-save-logic');
      if (save && save.disabled) save.title = 'Connect at least two cards with an arrow to save a Knowledge Link';
    } finally { busy = false; }
  }

  function setKind(value) { kindFilter = value; run(); }

  document.addEventListener('click', event => {
    const chip = event.target.closest('.kind-chip');
    const tag = event.target.closest('.organize-card .tile-tag');
    if (!chip && !tag) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    setKind(chip ? chip.dataset.kind : (kindFilter === tag.textContent.trim() ? '' : tag.textContent.trim()));
  }, true);

  // Pause observing while enhance() edits the page, so its own changes don't re-trigger it.
  const observer = new MutationObserver(() => run());
  function run() {
    observer.disconnect();
    try { enhance(); } finally {
      observer.takeRecords();
      observer.observe(main, {childList: true, subtree: true});
    }
  }
  observer.observe(main, {childList: true, subtree: true});
  window.addEventListener('load', () => setTimeout(run, 300));
})();

// A typed "+" sits a hair high next to lowercase text. Swap the leading "+ " on page buttons for the same thin drawn plus the sidebar uses.
(() => {
  const plus = '<svg class="btn-plus" width="9" height="9" viewBox="0 0 9 9" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" aria-hidden="true"><path d="M4.5 .5v8M.5 4.5h8"/></svg>';
  const swap = () => document.querySelectorAll('#main button').forEach(button => {
    const first = button.firstChild;
    if (first && first.nodeType === 3 && /^[+＋] /.test(first.nodeValue) && !button.querySelector('.btn-plus')) {
      first.nodeValue = first.nodeValue.slice(2);
      button.insertAdjacentHTML('afterbegin', plus);
    }
  });
  window.addEventListener('outermind:rendered', swap);
  document.addEventListener('DOMContentLoaded', swap);
})();
