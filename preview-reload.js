(() => {
  if (location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    // A local file or loopback URL cannot be opened by a second device.
    window.outermindPhonePreviewReady = new Promise(resolve => loadPreviewSignal('phone-preview.local.js', () => {
      const invite = document.getElementById('phone-invitation');
      if (invite && window.outermindPhonePreviewUrl) {
        invite.innerHTML = phoneCodeContent();
        positionImportTutorial();
      }
      resolve();
    }));
  }
  if (location.protocol !== 'file:') return;

  const resumeKey = 'outermind-preview-resume';
  const resetKey = 'outermind-preview-reset-handled';
  const onboarding = document.querySelector('#om-onboarding');
  let currentRevision;
  let checkedWhilePaused;
  let readingInitialReset = true;
  let reloading = false;
  let resetOnStartup = false;
  let pollId;
  let resume;
  try {
    resume = JSON.parse(sessionStorage.getItem(resumeKey));
    sessionStorage.removeItem(resumeKey);
  } catch {
    // Refresh still works when browser storage is unavailable.
  }

  window.outermindPreviewReset = (request, library = false, openLibrary = false) => {
    if (!Number.isFinite(request) || Math.abs(Date.now() - request) > 10 * 60 * 1000) return;
    try {
      if (Number(localStorage.getItem(resetKey)) === request) return;
      if (readingInitialReset) localStorage.setItem(resetKey, String(request));
    } catch {
      if (resetOnStartup) return;
    }
    if (!readingInitialReset) {
      reloadPreview();
      return;
    }
    resetOnStartup = true;
    window.dispatchEvent(new CustomEvent('outermind:reset-preview-setup', {detail:{library,openLibrary}}));
  };

  window.outermindPreviewRevision = revision => {
    if (currentRevision === undefined) {
      currentRevision = revision;
      return;
    }
    if (currentRevision === revision) return;
    if (onboarding.open) {
      if (checkedWhilePaused !== revision) {
        checkedWhilePaused = revision;
        loadPreviewSignal('preview-reset.js');
      }
      return;
    }
    reloadPreview();
  };

  function reloadPreview() {
    if (reloading) return;
    reloading = true;
    clearInterval(pollId);
    try {
      const surface = document.querySelector('#om-workspace').hidden ? 'desktop' : 'workspace';
      sessionStorage.setItem(resumeKey, JSON.stringify({surface, page, module:activeModule, view:moduleView, preview:previewWorkspace}));
    } catch {
      // The latest build can still open at its initial screen.
    }
    location.reload();
  }

  function loadPreviewSignal(file, complete) {
    const script = document.createElement('script');
    script.src = new URL(file + '?' + Date.now(), document.baseURI).href;
    script.onload = script.onerror = () => {
      script.remove();
      complete?.();
    };
    document.head.append(script);
  }

  function checkRevision() {
    loadPreviewSignal('preview-version.js');
  }

  loadPreviewSignal('preview-reset.js', () => {
    readingInitialReset = false;
    if (resume && !resetOnStartup) window.dispatchEvent(new CustomEvent('outermind:resume-preview', {detail:resume}));
  });
  checkRevision();
  pollId = setInterval(checkRevision, 1250);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkRevision();
  });
})();
