'use strict';

(() => {
  const desktop = document.getElementById('om-desktop');
  const appWindow = desktop.querySelector('.om-desktop-window');
  const activeApp = document.getElementById('om-active-app');
  const browser = desktop.querySelector('.om-browser');
  const heading = appWindow.querySelector('.om-window-content h2');
  const description = appWindow.querySelector('.om-window-content p');
  const link = appWindow.querySelector('.om-window-content a');
  const clock = document.getElementById('om-clock');
  const format = new Intl.DateTimeFormat('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
  });

  const apps = {
    finder: ['Finder', 'Browse Projects, References, and Downloads from the desktop.'],
    notes: ['Notes', 'Keep design notes and ideas close at hand.'],
    terminal: ['Terminal', 'Command-line workspace preview.'],
    projects: ['Projects', 'Design briefs and prototype files.'],
    references: ['References', 'Saved inspiration, flows, and research.'],
    downloads: ['Downloads', 'Imported assets and exported files.'],
    figma: ['Figma', 'Open the OuterMind prototype draft.', 'https://www.figma.com/design/5KipBzcYvhCEHhaluLeFub/prototype-draft?node-id=0-1'],
    vscode: ['VS Code', 'Open Visual Studio Code.', 'https://code.visualstudio.com/'],
    slack: ['Slack', 'Open Slack.', 'https://app.slack.com/'],
    claude: ['Claude', 'Open a conversation in Claude.', 'https://claude.ai/']
  };
  const sites = {
    pinterest: ['Pinterest', 'Collect visual inspiration and save ideas to boards.', 'https://www.pinterest.com/'],
    mobbin: ['Mobbin', 'Browse interface references and product flows.', 'https://mobbin.com/'],
    figma: ['Figma', 'Open the OuterMind prototype draft.', 'https://www.figma.com/design/5KipBzcYvhCEHhaluLeFub/prototype-draft?node-id=0-1']
  };
  let chromeSite = 'community', arcSite = 'pinterest';
  let opener;
  const zoomButton=appWindow.querySelector('.om-green');
  const maximizedApps=new Set();

  function sizeWindow(maximized) {
    appWindow.classList.toggle('is-maximized',maximized);
    zoomButton.setAttribute('aria-pressed',String(maximized));
    zoomButton.title=maximized?'Restore window size':'Maximize window';
    zoomButton.setAttribute('aria-label',zoomButton.title);
  }
  function toggleSize() {
    const app=opener.dataset.desktopApp;
    if(maximizedApps.has(app)) maximizedApps.delete(app);
    else maximizedApps.add(app);
    sizeWindow(maximizedApps.has(app));
  }
  zoomButton.addEventListener('click',toggleSize);
  appWindow.querySelector('.om-window-bar').addEventListener('dblclick',event=>{
    if(!event.target.closest('button')) toggleSize();
  });
  appWindow.addEventListener('keydown',event=>{
    if(event.key==='Escape' && appWindow.classList.contains('is-maximized') && !event.target.matches('input,textarea,select')) {
      event.preventDefault();toggleSize();zoomButton.focus();
    }
  });

  function updateClock() {
    const now = new Date();
    clock.dateTime = now.toISOString();
    clock.textContent = format.format(now);
  }

  function showDestination([name, copy, url]) {
    heading.textContent = name;
    description.textContent = copy;
    link.textContent = 'Open ' + name + ' ↗';
    link.hidden = !url;
    if (url) link.href = url;
    else link.removeAttribute('href');
  }

  function showCommunity(visible) {
    appWindow.classList.toggle('om-community-window',visible);
    document.getElementById('community-page').hidden=!visible;
    browser.querySelector('.om-community-tab-link').hidden=!visible;
    heading.parentElement.hidden=visible;
  }

  function selectSite(id) {
    if (activeApp.textContent==='Chrome') chromeSite=id;
    else arcSite=id;
    showCommunity(id==='community');
    if(id==='community') window.dispatchEvent(new Event('outermind:community-visible'));
    else {showDestination(sites[id]);browser.querySelector('.om-address').textContent=sites[id][2];}
    for (const tab of browser.querySelectorAll('[data-site]')) {
      tab.setAttribute('aria-pressed', String(tab.dataset.site === id));
    }
  }

  desktop.addEventListener('click', event => {
    const appButton = event.target.closest('[data-desktop-app]');
    if (appButton) {
      const app = appButton.dataset.desktopApp;
      if (app === 'codex') {
        appWindow.hidden = true;
        window.dispatchEvent(new Event('outermind:open-codex'));
        return;
      }
      const isBrowser = app === 'chrome' || app === 'arc';
      const name = isBrowser ? (app === 'chrome' ? 'Chrome' : 'Arc') : apps[app][0];
      opener = appButton;
      sizeWindow(maximizedApps.has(app));
      activeApp.textContent = name;
      document.getElementById('om-window-title').textContent = name;
      browser.hidden = !isBrowser;
      appWindow.hidden = false;
      if (isBrowser) selectSite(app==='chrome'?chromeSite:arcSite);
      else {showCommunity(false);showDestination(apps[app]);}
      appWindow.querySelector('.om-window-close').focus();
      return;
    }
    const tab = event.target.closest('[data-site]');
    if (tab) selectSite(tab.dataset.site);
  });

  window.addEventListener('outermind:open-community',()=>{
    window.dispatchEvent(new Event('outermind:minimize'));
    chromeSite='community';
    desktop.querySelector('.om-dock [data-desktop-app="chrome"]').click();
    document.querySelector('#community-page h1')?.focus({preventScroll:true});
  });

  appWindow.querySelector('.om-window-close').addEventListener('click', () => {
    appWindow.hidden = true;
    activeApp.textContent = 'Finder';
    opener?.focus();
  });

  updateClock();
  setInterval(updateClock, 1000 * 30);
})();
