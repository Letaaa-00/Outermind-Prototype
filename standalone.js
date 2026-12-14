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
