'use strict';

(() => {
  const modules = workspaceModules;
  const focusAreas = {
    'UX/UI': ['flows', 'references', 'research'],
    'Interaction Design': ['flows', 'references', 'research'],
    'AI/Automation': ['ai', 'skills', 'code'],
    'Graphic Design': ['brand', 'references', 'motion'],
    'Accessibility': ['accessibility', 'flows', 'research'],
    'UX Research': ['research', 'audio', 'accessibility'],
    'Product Design': ['flows', 'research', 'systems'],
    'Design Systems': ['systems', 'code', 'accessibility'],
    'Motion Design': ['motion', 'audio', 'references'],
    'Brand & Visual Identity': ['brand', 'references', 'writing'],
    'Content Design': ['writing', 'research', 'accessibility'],
    'Creative Coding': ['code', 'ai', 'motion'],
    'Sound Design': ['audio', 'motion', 'references']
  };
  const plans = [
    {name:'Starter', capacity:4, limit:'4 modules', price:8},
    {name:'Studio', capacity:6, limit:'6 modules', price:12},
    {name:'Complete', capacity:Infinity, limit:'8+ modules', price:18}
  ];
  const defaultConnections = {
    agent: ['Codex', 'Claude', 'Cursor', 'Gemini CLI'],
    sources: ['Mobbin', 'Pinterest', 'Are.na', 'Behance']
  };
  const steps = [
    ['Your focus', 'OuterMind brings your design references, research, and reusable workflows into one workspace you can share with an agent. Choose the areas you work in to get module suggestions.', 'Choose modules'],
    ['Choose your modules', 'Start with the recommendations for your focus. Scroll to explore more modules and adjust your picks.', 'Compare plans'],
    ['Subscribe', 'Try your selected modules free for 30 days. Compare monthly plans and preview education pricing.', 'Payment details'],
    ['Payment details', 'Preview checkout for your 30-day trial.', 'Confirm demo payment'],
    ['How MCP works', 'MCP connects your agent to OuterMind. The agent can ask for saved context while you work, and OuterMind checks the request against your permission ticket.', 'See permission tickets'],
    ['How permission tickets work', 'A ticket tells OuterMind which project references and skills an agent can access for the work you approve.', 'Sign in'],
    ['Log in or sign up', 'Choose how you want to access your OuterMind workspace.', 'Choose agents'],
    ['Choose agents', 'Select the agents you use. Each demo code appears and fills automatically below OuterMind.', 'Confirm and continue'],
    ['Connect your inspiration sources', 'Choose the reference sources you want in your OuterMind workflow.', 'Set up your phone'],
    ['Inspiration from your phone', 'Use the OuterMind companion app to send photos, screenshots, and links from your phone to your desktop workspace.', 'Review connections'],
    ['Review your connections', 'Here’s what you set up in this demo.', 'Finish setup'],
    ['You’re all set', 'Your OuterMind workspace is ready. Start saving references and bring them into your next project.', 'Open OuterMind']
  ];

  const educationStep = steps.length;
  const accessibilityStep = educationStep + 1;
  const accessibilityCopy = ['Accessibility', 'OuterMind follows the accessibility preferences shared by your computer or phone, including increased contrast and reduced motion. It adapts automatically when you change them in your device settings.', 'Continue to MCP'];
  const suggestedApps = ['Figma', 'Notion', 'Linear', 'GitHub'];
  const brandFiles = new Map(Object.entries({
    Codex:'codex.svg', Claude:'claude.svg', Cursor:'cursor.svg', 'Gemini CLI':'googlegemini.svg',
    Mobbin:'mobbin.ico', Pinterest:'pinterest.svg', 'Are.na':'arena.ico', Behance:'behance.svg',
    Figma:'figma.svg', Notion:'notion.svg', Linear:'linear.svg', GitHub:'github.svg'
  }));
  const appDescriptions = new Map(Object.entries({
    Figma:'Bring in design files and component context.',
    Notion:'Find project documents and research notes.',
    Linear:'Bring issue and project context into your workspace.',
    GitHub:'Bring in repositories, issues, and pull requests.'
  }));
  const educationCopy = ['Verify education status', 'Confirm your role and school to apply the education rate in this demo.', 'Payment details'];
  const providerPages = new Map([
    ['Figma', ['https://help.figma.com/hc/en-us/articles/32132100833559-Guide-to-the-Figma-MCP-server', 'MCP setup']],
    ['Notion', ['https://developers.notion.com/docs/mcp', 'MCP setup']],
    ['Linear', ['https://linear.app/docs/mcp', 'MCP setup']],
    ['GitHub', ['https://github.com/github/github-mcp-server', 'MCP setup']],
    ['Mobbin', ['https://docs.mobbin.com/mcp/introduction', 'MCP setup']],
    ['Pinterest', ['https://developer.pinterest.com/about-pinterest-mcp/', 'MCP setup']],
    ['Are.na', ['https://www.are.na/developers/explore/authentication', 'API authorization']],
    ['Behance', ['https://help.behance.net/hc/en-us/articles/360034434453-Sign-In-Help-Fix-Common-Login-and-Account-Problems', 'Adobe account sign-in']]
  ]);
  const notification = document.getElementById('om-system-notification');
  const sourceDialog = document.getElementById('om-source-auth');
  let sourceRequest = '';
  const desktop = document.getElementById('om-desktop');
  const workspace = document.getElementById('om-workspace');
  const dialog = document.getElementById('om-onboarding');
  const title = document.getElementById('om-title');
  const description = dialog.querySelector('.om-description');
  const content = dialog.querySelector('.om-options');
  const scroll = dialog.querySelector('.om-setup-scroll');
  const visual = dialog.querySelector('.om-setup-visual');
  const progress = dialog.querySelector('.om-setup-progress');
  const back = dialog.querySelector('.om-back');
  const backIcon = dialog.querySelector('.om-back-icon');
  const next = dialog.querySelector('.om-next');
  const storageKey = 'outermind-onboarding-v8';

  const customKey = 'outermind-custom-connections-v1';
  let customConnections = {agent: [], sources: []};
  try {
    const stored = JSON.parse(localStorage.getItem(customKey));
    for (const group of Object.keys(customConnections)) {
      if (Array.isArray(stored?.[group])) {
        customConnections[group] = stored[group].filter(name => typeof name === 'string' && name.length <= 40);
      }
    }
  } catch {
    // Custom entries remain usable in this tab.
  }

  let completed = false;
  let state = initialState();
  try {
    completed = JSON.parse(localStorage.getItem(storageKey))?.completed === true;
  } catch {
    // Setup is still usable when browser storage is unavailable.
  }

  function systemAccessibility() {
    const settings = new Set();
    if (matchMedia('(prefers-contrast: more)').matches || matchMedia('(forced-colors: active)').matches) settings.add('blind');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) settings.add('reduced-motion');
    return settings;
  }

  function initialState() {
    return {
      step: 0, assist: systemAccessibility(), phonePairing: null, focus: new Set(), overrides: new Map(), plan: null, education: false, educationVerified: false, educationDraft: {email:'', school:'', role:''}, phoneLogin: false,
      account: false, agent: new Set(), pending: null, sources: new Set(), phone: false
    };
  }

  function recommendedModules() {
    return new Set([...state.focus].flatMap(focus => focusAreas[focus]));
  }

  function selectedModules() {
    const recommended = recommendedModules();
    return Object.keys(modules).filter(id => state.overrides.get(id) ?? recommended.has(id));
  }

  function choice(group, value, label, checked, detail = '', type = 'checkbox') {
    return `<label class="om-option"><input type="${type}" name="${group}" value="${value}" ${checked ? 'checked' : ''}>
      <span><strong>${label}</strong>${detail ? `<small>${detail}</small>` : ''}</span></label>`;
  }

  function sampleButton(action, label) {
    return `<button type="button" class="om-sample-fill" data-setup-action="${action}">${label}</button>`;
  }

  function fillSampleFields(values) {
    for (const [name,value] of Object.entries(values)) {
      const field = content.querySelector(`[name="${name}"]`);
      if (!field || field.value.trim()) continue;
      field.value = value;
      field.dispatchEvent(new Event('input',{bubbles:true}));
    }
  }

  function focusOptions() {
    return sampleButton('sample-focus','Use UX/UI focus') + '<div class="om-focus-grid" role="group" aria-label="Areas of focus">' +
      Object.keys(focusAreas).map(focus => choice('focus', focus, focus, state.focus.has(focus))).join('') + '</div>';
  }

  function moduleOptions() {
    const recommended = recommendedModules();
    const selected = selectedModules();
    const ordered = [...recommended, ...Object.keys(modules).filter(id => !recommended.has(id))];
    return `${sampleButton('sample-modules','Use the four demo modules')}<p class="om-selection-count" role="status">${selected.length} selected</p>
      <div class="om-module-grid" role="group" aria-label="Workspace modules">
      ${ordered.map(id => {
        const [name, detail] = modules[id];
        const label = recommended.has(id) ? name + '<span class="om-recommended">Suggested</span>' : name;
        return choice('module', id, label, selected.includes(id), detail);
      }).join('')}</div>`;
  }

  function priceFor(plan) {
    const value = state.education ? plan.price * 0.75 : plan.price;
    return Number.isInteger(value) ? String(value) : value.toFixed(2);
  }

  function planOptions() {
    const count = selectedModules().length;
    return `<div class="om-trial"><strong>30 days free</strong><span>$0 today · Monthly pricing after the trial</span></div>
      <fieldset class="om-plan-choices"><legend>Monthly plans · USD</legend>
      ${plans.map((plan, index) => {
        const fits = count <= plan.capacity;
        return `<label class="om-plan-choice"><input type="radio" name="plan" value="${index}" ${index === state.plan ? 'checked' : ''} ${fits ? '' : 'disabled'}>
          <span><strong>${plan.name}</strong><small>${plan.limit}${fits ? '' : ' · Below your selection'}</small></span>
          <span class="om-plan-price">$${priceFor(plan)}<small>/mo</small></span></label>`;
      }).join('')}</fieldset>
      ${choice('education', 'education', 'Preview education pricing', state.education, '25% off for eligible students and educators.')}
      <p class="om-fineprint">Illustrative pricing. This prototype does not start a subscription or charge you.</p>`;
  }

  function connectionOptions(group) {
    const isAgent = group === 'agent';
    const names = [...defaultConnections[group], ...customConnections[group]];
    const noun = isAgent ? 'agent' : 'source';
    return `<div class="om-connection-panel" data-group="${group}">
      <div class="om-connection-list" role="group" aria-label="${isAgent ? 'Available agents' : 'Inspiration sources'}">
        ${names.map(name => {
          const checked = state[group].has(name);
          return `<label class="om-connection-row">
            <span>${escape(name)}</span>
            <input type="checkbox" name="${group}" value="${escape(name)}" ${checked ? 'checked data-verified' : ''}>
          </label>`;
        }).join('')}
        <button type="button" class="om-connection-add" data-setup-action="add-connection" aria-label="Add a custom ${noun}" aria-expanded="false">+</button>
      </div>
      <svg class="om-connection-lines" aria-hidden="true"><defs>
        <marker id="om-wire-arrow" markerWidth="7" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M1 1l5 3-5 3" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/>
        </marker>
      </defs><g></g></svg>
      <div class="om-connection-destination">
        <div class="om-connection-target"><strong>OuterMind</strong><span role="status"></span></div>
        ${isAgent ? '<div class="om-agent-codes"></div>' : ''}
      </div>
    </div>
    <form class="om-add-connection-form" hidden>
      <label><strong>Add a custom ${noun}</strong><input placeholder="Enter a name" name="connection-name" required maxlength="40" autocomplete="off" aria-describedby="om-add-error"></label>
      <div class="om-add-actions">${sampleButton('sample-custom','Use example name')}<button type="button" data-setup-action="cancel-connection">Cancel</button><button type="submit">Add ${noun}</button></div>
      <p id="om-add-error" class="om-code-error" role="alert"></p>
    </form>`;
  }

  function drawConnections() {
    const panel = content.querySelector('.om-connection-panel');
    if (!panel) return;
    const layer = panel.querySelector('.om-connection-lines');
    const origin = layer.getBoundingClientRect();
    const target = panel.querySelector('.om-connection-target').getBoundingClientRect();
    const selected = [...panel.querySelectorAll('.om-connection-row input:checked')];
    const endX = target.left - origin.left;
    const endY = target.top - origin.top + target.height / 2;
    const paths = selected.map((input, index) => {
      const dot = input.getBoundingClientRect();
      const x = dot.right - origin.left;
      const y = dot.top + dot.height / 2 - origin.top;
      const mid = (x + endX) / 2;
      const offset = (index - (selected.length - 1) / 2) * Math.min(7, 36 / selected.length);
      return `<path d="M ${x} ${y} C ${mid} ${y}, ${mid} ${endY + offset}, ${endX} ${endY + offset}" marker-end="url(#om-wire-arrow)"/>`;
    });
    layer.querySelector('g').innerHTML = paths.join('');
    const status = panel.querySelector('.om-connection-target span');
    const label = selected.length + ' selected';
    if (status.textContent !== (selected.length ? label : 'Pick an option')) {
      status.textContent = selected.length ? label : 'Pick an option';
    }
  }

  const graphObserver = new ResizeObserver(drawConnections);

  function payment() {
    const plan = plans[state.plan];
    return `<div class="om-checkout">
      <div class="om-checkout-total"><span>${plan.name} · ${plan.limit}</span><strong>$0 today</strong><small>$${priceFor(plan)} USD / month after 30 days</small></div>
      ${sampleButton('sample-payment','Use test card')}
      <label>Card number<input name="card" id="om-demo-card" placeholder="0000 0000 0000 0000" autocomplete="off" aria-describedby="om-card-note om-card-error"></label>
      <div class="om-card-fields"><label>Expiration<input name="expiration" placeholder="MM / YY" autocomplete="off"></label><label>Security code<input name="security" placeholder="123" autocomplete="off"></label></div>
      <p id="om-card-note" class="om-fineprint">Demo only. Use any test text for the card number. The other fields are optional.</p>
      <p id="om-card-error" class="om-code-error" role="alert"></p>
    </div>`;
  }

  function renderCodes() {
    const pending = state.pending;
    const list = content.querySelector('.om-agent-codes');
    list.innerHTML = [...state.agent].map(name => `<div class="om-agent-verified"><span aria-hidden="true">✓</span><strong>${escape(name)}</strong><small>Verified</small></div>`).join('');
    if (pending) {
      list.insertAdjacentHTML('beforeend', `<div class="om-agent-code"><strong>${escape(pending.name)}</strong>
        <output aria-label="Connection code being filled">${Array.from({length:6}, (_, i) => `<span>${i < pending.filled ? pending.code[i] : '·'}</span>`).join('')}</output>
        <small>${pending.filled ? 'Verifying code…' : pending.delivered ? 'Waiting for auto-fill…' : 'Waiting for message…'}</small></div>`);
    }
    if (pending?.delivered && !pending.filled) {
      notification.querySelector('strong').textContent = pending.name;
      notification.querySelector('section span').textContent = 'Your demo connection code is ' + pending.code + '.';
      if (!notification.matches(':popover-open')) notification.showPopover();
    } else if (notification.matches(':popover-open')) {
      notification.hidePopover();
    }
    for (const option of content.querySelectorAll('input[name="agent"], .om-connection-add, .om-add-actions button[type="submit"]')) option.disabled = !!pending;
    next.disabled = !!pending || !state.agent.size;
  }

  async function selectAgent(name, checked) {
    if (!checked) {
      state.agent.delete(name);
      [...content.querySelectorAll('input[name="agent"]')].find(input => input.value === name)?.removeAttribute('data-verified');
      renderCodes();
      drawConnections();
      return;
    }
    if (state.pending) return;
    const pending = {name, code: String(Math.floor(100000 + Math.random() * 900000)), filled: 0, delivered: false};
    state.pending = pending;
    const panel = content.querySelector('.om-connection-panel');
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    renderCodes();
    drawConnections();
    await wait(2000);
    if (state.pending !== pending) return;
    pending.delivered = true;
    renderCodes();
    await wait(2200);
    const reduced = state.assist.has('reduced-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (let filled = reduced ? 6 : 1; filled <= 6; filled++) {
      if (state.pending !== pending) return;
      pending.filled = filled;
      renderCodes();
      await wait(85);
    }
    await wait(300);
    if (state.pending !== pending) return;
    const filledCode = [...panel.querySelectorAll('.om-agent-code output span')].map(digit => digit.textContent).join('');
    state.pending = null;
    const option = [...panel.querySelectorAll('input[name="agent"]')].find(input => input.value === name);
    if (filledCode === pending.code) {
      state.agent.add(name);
      option.setAttribute('data-verified', '');
    } else {
      option.checked = false;
    }
    renderCodes();
    drawConnections();
  }

  function login() {
    const providers = [['Google', 'G'], ['Apple', ''], ['Microsoft', '◧'], ['Phone', '☎']];
    return `<div class="om-login-card"><div class="om-login-providers">
      ${providers.map(([name, mark]) => `<button type="button" data-setup-action="login-provider" data-provider="${name}"><span aria-hidden="true">${mark}</span>Continue with ${name === 'Phone' ? 'phone' : name}</button>`).join('')}
      </div><div class="om-login-divider">or</div>
      ${sampleButton('sample-login',state.phoneLogin ? 'Use sample phone number' : 'Use sample email')}
      <form class="om-email-form"><label>${state.phoneLogin ? 'Phone number' : 'Email address'}
        <input name="demo-login" type="${state.phoneLogin ? 'tel' : 'email'}" placeholder="${state.phoneLogin ? '(555) 010-0100' : 'demo@example.com'}" required autocomplete="off">
      </label><button type="submit">Continue</button></form>
      <div class="om-login-status" role="status">${state.account ? '✓ ' + state.account + ' demo account ready' : ''}</div>
      <p class="om-fineprint">Demo sign-in. Use sample details.</p></div>`;
  }

  function applyAccessibility() {
    state.assist = systemAccessibility();
    dialog.classList.toggle('om-high-contrast', state.assist.has('blind'));
    dialog.classList.toggle('om-reduced-motion', state.assist.has('reduced-motion'));
  }

  for (const preference of ['(prefers-contrast: more)', '(forced-colors: active)', '(prefers-reduced-motion: reduce)']) {
    matchMedia(preference).addEventListener('change', applyAccessibility);
  }

  function phoneControls() {
    const pairing = state.phonePairing;
    return `<div class="om-info-card"><strong>Capture something on your phone</strong><p>Share photos, screenshots, and links to OuterMind from your phone’s share menu.</p></div>
      <div class="om-phone-pairing" role="status">${state.phone ? '<strong>✓ Phone connected</strong><small>Demo pairing complete.</small>' : pairing ?
      `<strong>${pairing.phase === 'scan' ? 'Scanning QR…' : 'Confirming one-time code…'}</strong><output>${pairing.phase === 'confirm' ? pairing.code : '······'}</output>` :
      '<button type="button" class="om-inline-button" data-setup-action="pair-phone">Simulate QR scan</button><small>Optional · You can continue without pairing.</small>'}</div>`;
  }

  async function pairPhone() {
    if (state.phonePairing || state.phone) return;
    const pairing = {code: String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000), phase: 'scan'};
    state.phonePairing = pairing;
    renderStep(false);
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
    await pause(950);
    if (state.phonePairing !== pairing) return;
    pairing.phase = 'confirm';
    renderStep(false);
    await pause(1200);
    if (state.phonePairing !== pairing) return;
    const code = content.querySelector('.om-phone-pairing output').textContent;
    state.phone = code === pairing.code;
    state.phonePairing = null;
    renderStep(false);
    next.focus({preventScroll:true});
  }

  function review() {
    const groups = [
      ['Agents', [...state.agent], 'Coding agent · Verified', 'agent'],
      ['Inspiration', [...state.sources], 'Reference source · Authorized', 'source'],
      ['Mobile', state.phone ? ['Mobile companion'] : [], 'Phone import · Paired', 'mobile']
    ];
    function item(name, detail, group, connected) {
      const file = brandFiles.get(name);
      const icon = file ? `<img src="onboarding-assets/brands/${file}" alt="">` :
        name === 'Mobile companion' ? '<img src="outermind.png" alt="">' : `<b aria-hidden="true">${escape(name[0])}</b>`;
      return `<article class="om-review-item" data-review-group="${group}">
        ${icon}<span><strong>${escape(name)}</strong><small>${detail}</small></span>
        ${connected ? '<i aria-label="Connected">✓</i>' : `<button type="button" data-setup-action="review-connect" data-provider="${name}" aria-label="Connect ${name}">Connect</button>`}
      </article>`;
    }
    const available = suggestedApps.filter(name => !state.sources.has(name));
    return `<section class="om-review" aria-label="Connection catalog">
      <div class="om-review-tools"><div role="group" aria-label="Filter connections">${['All', 'Agents', 'Inspiration', 'Mobile'].map((name, i) => `<button type="button" data-setup-action="review-filter" data-filter="${name}" aria-pressed="${i === 0}">${name}</button>`).join('')}</div>
      <input type="search" class="om-review-search" aria-label="Search connections" placeholder="Search connections"></div>
      <section class="om-review-section"><h2>Connected</h2><div class="om-review-grid">${groups.flatMap(([group, names, detail]) => names.map(name => item(name, detail, group, true))).join('')}</div></section>
      <section class="om-review-section"${available.length ? '' : ' hidden'}><h2>Available MCP connections</h2><div class="om-review-grid">${available.map(name => item(name, appDescriptions.get(name), 'Inspiration', false)).join('')}</div></section>
      <p class="om-review-empty om-fineprint" hidden>No matching connections.</p>
      <div class="om-review-footer"><span>${state.account} demo account</span><span>${plans[state.plan].name} · 30-day trial</span></div></section>`;
  }

  function filterReview() {
    const filter = content.querySelector('[data-filter][aria-pressed="true"]').dataset.filter;
    const query = content.querySelector('.om-review-search').value.trim().toLowerCase();
    const rows = [...content.querySelectorAll('.om-review-item')];
    for (const row of rows) {
      row.hidden = (filter !== 'All' && row.dataset.reviewGroup !== filter) || !row.textContent.toLowerCase().includes(query);
    }
    for (const section of content.querySelectorAll('.om-review-section')) section.hidden = !section.querySelector('.om-review-item:not([hidden])');
    content.querySelector('.om-review-empty').hidden = rows.some(row => !row.hidden);
  }

  function educationForm() {
    const {email, school, role} = state.educationDraft;
    return `<form class="om-education-form om-checkout">
      ${sampleButton('sample-education','Use sample student details')}
      <label>School email<input name="email" type="email" value="${escape(email)}" placeholder="student@school.edu" required autocomplete="off"></label>
      <label>School or institution<input name="school" value="${escape(school)}" placeholder="Example University" required autocomplete="off"></label>
      <label>Your role<select name="role" required><option value="">Choose a role</option><option ${role === 'Student' ? 'selected' : ''}>Student</option><option ${role === 'Educator' ? 'selected' : ''}>Educator</option></select></label>
      <p class="om-fineprint">Use sample details. Verification is simulated.</p>
      <p class="om-login-status" role="status">${state.educationVerified ? '✓ Education rate verified in demo' : ''}</p>
    </form>`;
  }

  function showSourceAuthorization(name) {
    sourceRequest = name;
    const provider = providerPages.get(name);
    const link = provider ? `<a href="${provider[0]}" target="_blank" rel="noopener noreferrer">Open official ${provider[1]} ↗</a>` : '';
    sourceDialog.innerHTML = `<header><span>Provider authorization preview</span><button type="button" data-source-action="cancel" aria-label="Cancel authorization">×</button></header>
      <div class="om-auth-content"><h2 id="om-source-title">Connect ${escape(name)}</h2>
      <p>Allow OuterMind to read reference links and related metadata from ${escape(name)} in this demo.</p>
      ${link}<button type="button" data-source-action="confirm">Authorize in demo</button></div>`;
    sourceDialog.showModal();
  }

  sourceDialog.addEventListener('click', event => {
    const action = event.target.closest('[data-source-action]')?.dataset.sourceAction;
    if (!action) return;
    if (action === 'confirm') state.sources.add(sourceRequest);
    sourceDialog.close();
    if (action === 'confirm') {
      renderStep(false);
      [...content.querySelectorAll('input[name="sources"]')].find(input => input.value === sourceRequest)?.focus({preventScroll:true});
    }
  });

  const renderContent = [
    focusOptions,
    moduleOptions,
    planOptions,
    payment,
    () => '<div class="om-info-card"><strong>Example request</strong><p>“Find the onboarding flows I saved for this project.” OuterMind returns the relevant references covered by your ticket so the agent can use them in its response.</p></div>',
    () => `<ol class="om-ticket-flow">
      <li><strong>Choose the context</strong><span>Pick project references and skills, or have the agent suggest relevant files.</span></li>
      <li><strong>Review the ticket</strong><span>Confirm which files and skills are in scope before the agent uses them.</span></li>
      <li><strong>Renew or adjust access</strong><span>When you reopen the project, review the ticket, update the scope, and confirm the changes.</span></li>
    </ol><p class="om-fineprint">This walkthrough previews how tickets work during a project.</p>`,
    login,
    () => connectionOptions('agent'),
    () => `${connectionOptions('sources')}
      <p class="om-fineprint">Source selections are saved for this prototype. Account authorization is simulated.</p>`,
    phoneControls,
    review,
    () => ''

  ];

  const visualRows = {
    0: ['Capture ideas', 'Research', 'Design references', 'Reusable skills'],
    1: ['Your workspace', 'Interface Flows', 'Research', 'Accessibility'],
    2: ['Trial preview', '30 days free', '4 / 6 / 8+ modules', 'Education pricing'],
    4: ['OuterMind MCP', 'Agent · Codex or Claude', 'Scope · Permission ticket', 'Context · Approved references'],
    5: ['Permission ticket', 'Project · Onboarding', 'Scope · Selected references', 'Status · Review before sharing']
  };

  function renderVisual() {
    visual.removeAttribute('role');
    visual.setAttribute('aria-hidden', 'true');
    if (state.step === 3) {
      visual.innerHTML = '<img class="om-payment-image" src="onboarding-assets/checkout-art.png" alt="">';
      return;
    }
    if (state.step === educationStep || state.step === accessibilityStep) {
      visual.innerHTML = state.step === educationStep
        ? '<div class="om-visual-card"><strong>Education verification</strong><div><span>School email</span><span>Institution</span><span>Student or educator</span></div></div>'
        : '<div class="om-visual-card"><strong>Follows your device</strong><div><span>Increased contrast</span><span>Reduced motion</span></div></div>';
      return;
    }
    if (state.step === 9) {
      visual.removeAttribute('aria-hidden');
      visual.setAttribute('role', 'group');
      visual.innerHTML = '<figure class="om-phone-qr"><img src="onboarding-assets/phone-setup-qr.png" alt="QR code for the OuterMind mobile preview"><figcaption>Scan to preview · Demo QR</figcaption></figure>';
      visual.querySelector('figure').classList.toggle('om-qr-scanning', !!state.phonePairing);
      return;
    }
    if (!visualRows[state.step]) {
      visual.replaceChildren();
      return;
    }
    const [label, ...rows] = visualRows[state.step];
    const cards = rows.map(row => `<span>${row}</span>`).join('');
    const card = `<div class="om-visual-card"><strong>${label}</strong><div>${cards}</div></div>`;
    visual.innerHTML = state.step === 4 ? `<div class="om-mcp-graph">
      <div class="om-graph-endpoints"><span>Codex</span><span>Claude</span></div>
      <div class="om-graph-wire"></div>${card}
      <div class="om-graph-wire"></div><div class="om-graph-endpoints"><span>Flows</span><span>Skills</span><span>Research</span></div>
    </div>` : card;
  }

  function renderStep(focus = true) {
    const [heading, copy, button] = state.step === accessibilityStep ? accessibilityCopy : state.step === educationStep ? educationCopy : steps[state.step];
    title.textContent = heading;
    description.textContent = copy;
    next.textContent = state.step === educationStep ? (state.educationVerified ? button : 'Verify in demo') : button;
    next.disabled = (state.step === 9 && !!state.phonePairing) || (state.step === 6 && !state.account) || (state.step === 7 && !state.agent.size);
    const total = steps.length + 1 + Number(state.education);
    const position = state.step === accessibilityStep ? 5 + Number(state.education) : state.step === educationStep ? 4 : state.step + 1 + Number(state.education && state.step >= 3) + Number(state.step >= 4);
    progress.setAttribute('aria-valuemax', total);
    dialog.dataset.step = state.step;
    progress.setAttribute('aria-valuenow', position);
    progress.style.setProperty('--om-progress', position / total);
    back.setAttribute('aria-label', state.step === 0 ? 'Close onboarding' : 'Go back');
    backIcon.src = 'onboarding-assets/' + (state.step === 0 ? 'close.svg' : 'back.svg');
    backIcon.classList.toggle('om-chevron', state.step !== 0);
    applyAccessibility();
    content.innerHTML = state.step === accessibilityStep ? '' : state.step === educationStep ? educationForm() : renderContent[state.step]();
    renderVisual();
    if (state.step === 7) renderCodes();
    graphObserver.disconnect();
    const panel = content.querySelector('.om-connection-panel');
    if (panel) {
      graphObserver.observe(panel);
      graphObserver.observe(panel.querySelector('.om-connection-list'));
      graphObserver.observe(panel.querySelector('.om-connection-destination'));
      drawConnections();
    }
    if (focus) {
      scroll.scrollTop = 0;
      title.focus({preventScroll: true});
    }
  }

  let minimizedWorkspace = null;

  function openDesktop() {
    workspace.hidden = true;
    renderImportTutorial();
    desktop.hidden = false;
    document.getElementById('om-active-app').textContent = 'Finder';
    desktop.querySelector('.om-desktop-window').hidden = true;
    document.getElementById('om-minimized').hidden = !minimizedWorkspace;
    desktop.querySelector(minimizedWorkspace ? '#om-minimized' : '.om-launch-shortcut').focus({preventScroll:true});
  }

  function minimizeWorkspace() {
    if (workspace.hidden) return;
    minimizedWorkspace = {scroll:window.scrollY, focus:document.activeElement};
    openDesktop();
  }

  workspace.querySelector('.mac-lights').addEventListener('click', event => {
    const control = event.target.closest('[data-window]');
    if (!control) return;
    if (control.dataset.window === 'minimize') return minimizeWorkspace();
    if (control.dataset.window === 'zoom') {
      const zoomed = workspace.classList.toggle('window-zoomed');
      control.setAttribute('aria-pressed', String(zoomed));
      control.title = zoomed ? 'Restore window size' : 'Zoom window';
      return;
    }
    minimizedWorkspace = null;
    openDesktop();
  });
  window.addEventListener('outermind:minimize', minimizeWorkspace);

  function openWorkspace(page, module = '') {
    minimizedWorkspace = null;
    document.getElementById('om-minimized').hidden = true;
    if (dialog.open) dialog.close();
    desktop.hidden = true;
    workspace.hidden = false;
    go(page, module);
    if (page === 'Modules' || page === 'Collect') void refreshPhoneInbox();
    const heading = document.querySelector('#main h1');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
    }
  }

  window.addEventListener('outermind:open-maintain',()=>openWorkspace('Maintain'));
  window.addEventListener('outermind:open-library-item',({detail:id})=>{
    const ref=db.refs.find(item=>item.id===id);
    if(!ref) return;
    moduleView='Module';
    openWorkspace('Modules',ref.moduleId);
    openOrganizeReference(id);
    document.querySelector('#main h1')?.focus({preventScroll:true});
  });

  function launch() {
    if (minimizedWorkspace) {
      const previous = minimizedWorkspace;
      minimizedWorkspace = null;
      document.getElementById('om-minimized').hidden = true;
      desktop.hidden = true;
      workspace.hidden = false;
      renderImportTutorial();
      window.scrollTo({top:previous.scroll,behavior:'instant'});
      (previous.focus?.isConnected ? previous.focus : document.getElementById('home')).focus({preventScroll:true});
      return;
    }
    if (completed || previewWorkspace) return openWorkspace('Modules');
    dialog.showModal();
    renderStep();
  }

  desktop.addEventListener('click', event => {
    if (event.target.closest('.om-launch')) launch();
  });

  content.addEventListener('change', event => {
    const input = event.target;
    if (!input.matches('input')) return;
    const {name, value, checked} = input;

    if (name === 'module') {
      state.overrides.set(value, checked);
      content.querySelector('.om-selection-count').textContent = selectedModules().length + ' selected';
    } else if (name === 'education') {
      state.education = checked;
      if (!checked) state.educationVerified = false;
      renderStep(false);
      content.querySelector('[name="education"]').focus({preventScroll: true});
    } else if (name === 'plan') {
      state.plan = Number(value);
    } else if (name === 'agent') {
      selectAgent(value, checked);
    } else if (name === 'sources' && checked) {
      input.checked = false;
      showSourceAuthorization(value);
    } else if (name === 'focus' || name === 'sources') {
      if (checked) state[name].add(value);
      else state[name].delete(value);
      if (name === 'sources') {
        input.removeAttribute('data-verified');
        drawConnections();
      }
    }
  });

  content.addEventListener('click', event => {
    const button = event.target.closest('[data-setup-action]');
    if (!button) return;
    switch (button.dataset.setupAction) {
      case 'sample-focus':
        state.focus.add('UX/UI');
        renderStep(false);
        content.querySelector('[data-setup-action="sample-focus"]').focus();
        return;
      case 'sample-modules':
        state.overrides = new Map(Object.keys(modules).map(id => [id,starterModuleIds.includes(id)]));
        renderStep(false);
        content.querySelector('[data-setup-action="sample-modules"]').focus();
        return;
      case 'sample-education':
        fillSampleFields({email:'student@example.edu',school:'Example University',role:'Student'});
        return;
      case 'sample-payment':
        fillSampleFields({card:'4242 4242 4242 4242',expiration:'12 / 30',security:'123'});
        return;
      case 'sample-login':
        fillSampleFields({'demo-login':state.phoneLogin ? '+1 202 555 0142' : 'designer@example.com'});
        content.querySelector('.om-email-form [type="submit"]').focus();
        return;
      case 'sample-custom': {
        const group = content.querySelector('.om-connection-panel').dataset.group;
        const base = group === 'agent' ? 'Studio assistant' : 'Studio archive';
        const existing = [...defaultConnections[group],...customConnections[group]].map(item => item.toLowerCase());
        let name = base;
        for (let n = 2; existing.includes(name.toLowerCase()); n++) name = base + ' ' + n;
        fillSampleFields({'connection-name':name});
        return;
      }
    }
    if (button.dataset.setupAction === 'pair-phone') {
      pairPhone();
      return;
    }
    if (button.dataset.setupAction === 'review-connect') {
      showSourceAuthorization(button.dataset.provider);
      return;
    }
    if (button.dataset.setupAction === 'review-filter') {
      for (const filter of content.querySelectorAll('[data-filter]')) filter.setAttribute('aria-pressed', String(filter === button));
      filterReview();
      return;
    }
    if (button.dataset.setupAction === 'login-provider') {
      const provider = button.dataset.provider;
      if (provider === 'Phone') {
        state.phoneLogin = true;
        renderStep(false);
        content.querySelector('[name="demo-login"]').focus();
      } else {
        state.account = provider;
        next.disabled = false;
        content.querySelector('.om-login-status').textContent = '✓ ' + provider + ' demo account ready';
      }
      return;
    }
    const form = content.querySelector('.om-add-connection-form');
    const add = content.querySelector('.om-connection-add');
    const show = button.dataset.setupAction === 'add-connection' && form.hidden;
    form.hidden = !show;
    add.setAttribute('aria-expanded', String(show));
    if (show) form.elements['connection-name'].focus();
    else add.focus();
  });

  content.addEventListener('submit', event => {
    if (event.target.matches('.om-education-form')) {
      event.preventDefault();
      next.click();
      return;
    }
    if (event.target.matches('.om-email-form')) {
      event.preventDefault();
      event.target.reset();
      state.account = state.phoneLogin ? 'Phone' : 'Email';
      next.disabled = false;
      content.querySelector('.om-login-status').textContent = '✓ ' + state.account + ' demo account ready';
      return;
    }
    const form = event.target.closest('.om-add-connection-form');
    if (!form) return;
    event.preventDefault();
    const group = content.querySelector('.om-connection-panel').dataset.group;
    const field = form.elements['connection-name'];
    const name = field.value.trim();
    const existing = [...defaultConnections[group], ...customConnections[group]];
    if (!name || existing.some(item => item.toLowerCase() === name.toLowerCase())) {
      content.querySelector('#om-add-error').textContent = name ? 'This name is already in your list.' : 'Enter a name.';
      field.focus();
      return;
    }
    customConnections[group].push(name);
    try {
      localStorage.setItem(customKey, JSON.stringify(customConnections));
    } catch {
      // The new entry is still available in the current tab.
    }
    renderStep(false);
    const option = [...content.querySelectorAll('.om-connection-row input')].find(input => input.value === name);
    option.focus();
    option.click();
  });

  content.addEventListener('input', event => {
    if (event.target.matches('.om-review-search')) filterReview();
    const education = event.target.closest('.om-education-form');
    if (education) {
      state.educationDraft = Object.fromEntries(new FormData(education));
      state.educationVerified = false;
      education.querySelector('.om-login-status').textContent = '';
      next.textContent = 'Verify in demo';
    }
    if (event.target.id === 'om-demo-card') {
      event.target.removeAttribute('aria-invalid');
      content.querySelector('#om-card-error').textContent = '';
    }
  });

  content.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.id === 'om-demo-card') {
      event.preventDefault();
      next.click();
    }
  });

  function dismissNotification() {
    state.pending = null;
    state.phonePairing = null;
    window.speechSynthesis?.cancel();
    if (notification.matches(':popover-open')) notification.hidePopover();
  }
  dialog.addEventListener('close', dismissNotification);
  back.addEventListener('click', () => {
    dismissNotification();
    if (state.step === 0) dialog.close();
    else {
      state.step = state.step === 4 ? accessibilityStep : state.step === accessibilityStep ? 3 : state.step === educationStep ? 2 : state.step === 3 && state.education ? educationStep : state.step - 1;
      renderStep();
    }
  });

  next.addEventListener('click', () => {
    if (state.step === accessibilityStep) {
      window.speechSynthesis?.cancel();
      state.step = 4;
      renderStep();
      return;
    }
    if (state.step === 2 && state.education) {
      state.step = educationStep;
      renderStep();
      return;
    }
    if (state.step === educationStep) {
      if (!state.educationVerified) {
        const form = content.querySelector('.om-education-form');
        if (!form.reportValidity()) return;
        state.educationDraft = Object.fromEntries(new FormData(form));
        state.educationVerified = true;
        renderStep(false);
        return;
      }
      state.step = 3;
      renderStep();
      return;
    }
    if (state.step === 1) {
      const count = selectedModules().length;
      if (state.plan === null || count > plans[state.plan].capacity) {
        state.plan = plans.findIndex(plan => count <= plan.capacity);
      }
    } else if (state.step === 3) {
      const input = content.querySelector('#om-demo-card');
      if (!input.value.trim()) {
        input.setAttribute('aria-invalid', 'true');
        content.querySelector('#om-card-error').textContent = 'Enter any test text to continue.';
        input.focus();
        return;
      }
      input.value = '';
      state.step = accessibilityStep;
      renderStep();
      return;
    }

    if (state.step < steps.length - 1) {
      state.step += 1;
      renderStep();
      return;
    }

    completed = true;
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        completed,
        accessibility: [...state.assist],
        focus: [...state.focus],
        modules: selectedModules(),
        plan: plans[state.plan].name,
        education: state.educationVerified,
        account: state.account,
        agents: [...state.agent],
        phone: state.phone,
        sources: [...state.sources]
      }));
    } catch {
      // Keep the current session usable if the preferences cannot be saved.
    }
    openWorkspace('Modules');
  });

  function restartSetup() {
    minimizedWorkspace = null;
    previewWorkspace = false;
    completed = false;
    state = initialState();
    try {
      localStorage.setItem(storageKey, JSON.stringify({completed:false}));
    } catch {
      // The current wizard still starts with fresh choices.
    }
    restartImportTutorial();
    setOrganizeStep(0);
    if (dialog.open) dialog.close();
    openDesktop();
    launch();
  }

  document.getElementById('om-return').addEventListener('click', minimizeWorkspace);
  document.getElementById('om-replay').addEventListener('click', restartSetup);
  window.addEventListener('outermind:reset-preview-setup', ({detail}) => {
    if (detail?.openLibrary) {
      if (detail.library) {
        archivePreviewImports();
        try { sessionStorage.removeItem(previewSourceKey); } catch {}
      }
      previewWorkspace = detail.library || !completed;
      restartImportTutorial();
      setOrganizeStep(0);
      moduleView = 'Module';
      resetOrganizeBrowse();
      openWorkspace('Modules');
      return;
    }
    if (detail?.library) archivePreviewImports();
    restartSetup();
  });
  window.addEventListener('outermind:resume-preview', ({detail}) => {
    previewWorkspace = detail.preview === true;
    if (detail.surface === 'workspace' && (completed || previewWorkspace)) {
      const pages = ['Modules', 'Collect', 'Projects', 'Maintain'];
      const lastPage = pages.includes(detail.page) ? detail.page : 'Modules';
      const module = Object.hasOwn(workspaceModules, detail.module) ? detail.module : '';
      moduleView = detail.view === 'Canvas' ? 'Canvas' : 'Module';
      openWorkspace(lastPage, module);
    } else if (detail.surface === 'setup') {
      launch();
    }
  });
  if (new URLSearchParams(location.search).get('view') === 'library') {
    previewWorkspace = !completed;
    openWorkspace('Modules');
  }
})();
