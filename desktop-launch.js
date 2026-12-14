'use strict';
// The desktop is where the story starts: clicking OuterMind (dock or desktop
// icon) opens the app with the short welcome, instead of the old 13-step setup.
// Runs before onboarding.js sees the click, so nothing else on the desktop changes.
window.addEventListener('click', event => {
  const icon = event.target.closest('.om-launch');
  if (!icon) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const box = icon.querySelector('.om-app-icon')?.getBoundingClientRect() || icon.getBoundingClientRect();
  const win = document.createElement('div');
  win.className = 'om-launch-zoom';
  Object.assign(win.style, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px' });
  document.body.append(win);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  requestAnimationFrame(() => win.classList.add('is-open'));
  setTimeout(() => { location.href = 'app.html?welcome'; }, reduce ? 0 : 420);
}, true);
