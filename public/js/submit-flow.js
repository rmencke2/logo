// The new submit flow. Everything that comes from a server, a package or a README is set as text, never as HTML.
(function () {
  'use strict';
  const config = JSON.parse(document.getElementById('config').textContent);
  const $ = (id) => document.getElementById(id);
  const [start, screen, form, input, working, statusLine, byHand, checkButton] = ['start', 'screen', 'checkForm', 'input', 'working', 'status', 'byHand', 'checkButton'].map($);
  let pass = null; // proof of the human check, for one hour
  let run = 0; // raises when the person moves on, so that a late answer is ignored
  let email = '';

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(props || {})) {
      if (value === undefined || value === null || value === false) continue;
      if (name === 'text') node.textContent = value;
      else if (name === 'on') for (const [event, handler] of Object.entries(value)) node.addEventListener(event, handler);
      else if (name === 'value') node.value = value;
      else node.setAttribute(name, value === true ? '' : value);
    }
    node.append(...children.flat().filter(Boolean));
    return node;
  }
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  // ---- human check ----
  let widget = null;
  let token = '';
  let waiting = [];
  let loading = null;
  function loadHuman() {
    if (!config.siteKey || loading) return loading;
    loading = new Promise((resolve) => {
      const script = el('script', { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', async: true });
      script.onload = () => {
        const give = (value) => { token = value; waiting.forEach((done) => done()); waiting = []; };
        widget = window.turnstile.render('#human', { sitekey: config.siteKey, appearance: 'interaction-only', callback: give, 'expired-callback': () => { token = ''; }, 'error-callback': () => { give(''); return true; } });
        resolve();
      };
      script.onerror = () => { waiting.forEach((done) => done()); waiting = []; resolve(); };
      document.head.append(script);
    });
    return loading;
  }
  async function proof() {
    if (pass) return { pass };
    if (!config.siteKey) return {};
    loadHuman();
    if (!token) await new Promise((resolve) => { waiting.push(resolve); setTimeout(resolve, 12000); });
    const humanToken = token;
    token = '';
    return humanToken ? { humanToken } : {};
  }
  async function send(name, body, { human = false } = {}) {
    const payload = { ...body, ...(human ? await proof() : {}) };
    let answer;
    try {
      const res = await fetch(`/api/submit/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Submit-Flow': config.flow }, body: JSON.stringify(payload), credentials: 'same-origin' });
      answer = res.status === 204 ? { ok: true } : await res.json();
    } catch {
      count('submit_error', { outcome: 'network' });
      answer = { ok: false, code: 'network', message: 'We could not reach our server. Check your connection and try again. What you typed is still here.' };
    }
    if (answer.pass) pass = answer.pass;
    if (answer.code === 'human') { pass = null; }
    // A token works once. Get a fresh one ready unless a pass replaced it.
    if (payload.humanToken && !answer.pass && widget !== null) { try { window.turnstile.reset(widget); } catch { /* the next try waits */ } }
    return answer;
  }
  function count(event, values) {
    fetch('/api/submit/event', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Submit-Flow': config.flow }, body: JSON.stringify({ event, ...values }), keepalive: true }).catch(() => {});
  }

  // ---- screens ----
  // Every screen is one step for the Back button. A screen keeps its own fields, so nothing typed is lost. null is step 1.
  const pages = [null];
  function place(nodes) {
    run += 1; // a late answer belongs to the screen before
    idle();
    start.hidden = Boolean(nodes);
    screen.hidden = !nodes;
    screen.replaceChildren(...(nodes || []));
    window.scrollTo(0, 0);
    if (nodes) screen.querySelector('h1')?.focus({ preventScroll: true }); else input.focus();
  }
  function go(nodes) {
    pages.push(nodes);
    window.history.pushState({ page: pages.length - 1 }, '');
    place(nodes);
  }
  const show = (...children) => go(children.flat().filter(Boolean));
  const showStart = () => go(null);
  window.addEventListener('popstate', (event) => { if (!event.state && window.location.hash) return; place(pages[event.state?.page ?? 0] || null); });
  let timers = [];
  /** Says what is happening. After 15 seconds there is a way on without waiting. */
  function busy(button, lines, onByHand) {
    idle();
    const mine = run;
    if (button) { button.disabled = true; button.dataset.busy = '1'; }
    working.hidden = false;
    statusLine.textContent = lines[0];
    if (lines[1]) timers.push(setTimeout(() => { statusLine.textContent = lines[1]; }, 2500));
    if (onByHand) {
      byHand.onclick = onByHand;
      timers.push(setTimeout(() => { if (mine === run) byHand.hidden = false; }, 15000));
    }
  }
  function idle() {
    timers.forEach(clearTimeout);
    timers = [];
    working.hidden = true;
    byHand.hidden = true;
    statusLine.textContent = '';
    document.querySelectorAll('[data-busy]').forEach((button) => { button.disabled = false; delete button.dataset.busy; });
  }
  const labelNode = (key) => el('span', { class: `label label--${config.labels[key].style}`, text: config.labels[key].text });
  const head = (check, pill, style, title) => el('div', { class: 'head' },
    check.shown && el('p', { class: 'pasted', text: `You pasted: ${check.shown}` }),
    pill && el('span', { class: `label label--${style}`, text: pill }), el('h1', { tabindex: '-1', text: title }));
  const card = (title, text, ...children) => el('section', { class: 'card' }, el('h2', { text: title }), text && el('p', { class: 'card__text', text }), ...children);
  const button = (text, onClick, extra) => el('button', { class: 'button', type: 'button', text, on: { click: onClick }, ...extra });
  const again = () => el('button', { class: 'link', type: 'button', text: 'Check something else', on: { click: showStart } });

  let ids = 0;
  function field(name, label, control, hint) {
    ids += 1;
    const id = `f${ids}`;
    control.id = id;
    control.name = name;
    const error = el('p', { class: 'error', id: `${id}e`, hidden: true });
    const note = hint && el('p', { class: 'hint', id: `${id}h`, text: hint });
    control.setAttribute('aria-describedby', [note && `${id}h`, `${id}e`].filter(Boolean).join(' '));
    return el('div', { class: 'field' }, el('label', { for: id, text: label }), note, control, error);
  }
  function setErrors(root, errors) {
    let first = null;
    root.querySelectorAll('[name]').forEach((control) => {
      const line = control.id && $(`${control.id}e`);
      if (!line) return;
      const message = errors?.[control.name];
      line.hidden = !message;
      line.textContent = message || '';
      if (message) { control.setAttribute('aria-invalid', 'true'); first ||= control; } else control.removeAttribute('aria-invalid');
    });
    first?.focus();
  }
  const select = (options, value, empty) => {
    const node = el('select', { required: true }, empty && el('option', { value: '', text: empty }), options.map(([key, text]) => el('option', { value: key, text })));
    node.value = value && options.some(([key]) => key === value) ? value : '';
    return node;
  };
  const toolBox = (text, placeholder = 'search_notes: Find notes by text') => el('textarea', { class: 'mono', rows: '4', placeholder, spellcheck: 'false', autocapitalize: 'none', value: text || '' });

  // ---- step 1 ----
  const fit = () => { input.classList.toggle('has-text', Boolean(input.value)); input.style.height = 'auto'; input.style.height = `${Math.min(220, input.scrollHeight)}px`; };
  input.addEventListener('input', fit);
  input.addEventListener('focus', loadHuman, { once: true });
  input.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); form.requestSubmit(); } });
  function inputError(message) {
    $('inputError').hidden = !message;
    $('inputError').textContent = message || '';
    if (message) { input.setAttribute('aria-invalid', 'true'); input.focus(); } else input.removeAttribute('aria-invalid');
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (checkButton.disabled) return;
    if (!input.value.trim()) { inputError('Paste a URL, a repo, a package or a command first.'); return; }
    inputError('');
    doCheck({ input: input.value }, checkButton);
  });
  $('addYours').addEventListener('click', (event) => { if (config.draft) return; event.preventDefault(); showStart(); });

  /** @param {object} [typed] what the owner wrote already, to keep it on the next screen */
  async function doCheck(body, trigger, typed) {
    const mine = run;
    const manual = (message) => byHandScreen(body, message, {}, typed);
    busy(trigger, ['Connecting…', 'Reading the tools…'], () => manual());
    const answer = await send('check', body, { human: true });
    if (mine !== run) return;
    idle();
    if (answer.ok) { route(answer.check, body, typed); return; }
    if (['empty', 'too_long', 'network', 'expired'].includes(answer.code)) { showMessage(answer.message); return; }
    manual(answer.message);
  }
  function showMessage(message) {
    if (!start.hidden) { inputError(message); return; }
    screen.querySelector('.error--box')?.remove();
    const box = el('p', { class: 'error error--box', role: 'alert', text: message });
    const place = screen.querySelector('[data-errors]');
    if (place) place.replaceChildren(box); else screen.append(box);
  }

  function route(check, body, typed) {
    if (check.outcome === 'already_listed') return listedScreen(check, body, typed);
    if (check.outcome === 'choose') return chooseScreen(check, body, typed);
    if (check.outcome === 'website') return websiteScreen(check, body, typed);
    return stepTwo(check, body, typed);
  }

  function chooseScreen(check, body, typed) {
    const repo = check.type === 'repo';
    const options = check.choices.map((choice, i) => el('label', { class: 'choice' }, el('input', { type: 'radio', name: 'server', value: String(i), checked: i === 0 }), el('span', { text: choice.text })));
    const go = el('button', { class: 'button button--primary button--wide', type: 'submit', text: 'Continue' });
    const picker = el('form', { class: 'stack', on: { submit: (event) => {
      event.preventDefault();
      const { value } = check.choices[Number(new FormData(event.target).get('server'))];
      doCheck({ ...body, ...(repo ? { folder: value } : { choice: value }) }, go, typed);
    } } }, el('fieldset', { class: 'card' }, el('legend', { class: 'sr', text: 'Which server?' }), el('h2', { text: 'Which server?', 'aria-hidden': 'true' }), el('p', { class: 'card__text', text: 'Pick one. You can add the next one afterwards.' }), ...options), go);
    show(head(check, repo ? 'GitHub repo · read' : 'mcp.json · read', 'owner', `We found ${check.choices.length} servers`), picker, el('div', { 'data-errors': true }), again());
  }

  function websiteScreen(check, body, typed) {
    const scan = button('Scan my site', () => doScan(check, body, scan, typed), { class: 'button button--primary button--wide' });
    show(head(check, 'Website', 'neutral', 'Does this website have WebMCP tools?'),
      card('Scan the website', 'We open a few public pages and read the tools they offer. A person reviews it before it is listed.', scan),
      card('Is it an MCP server?', 'Then paste the address that AI apps connect to. It often ends in /mcp.', button('Paste another address', showStart)),
      el('div', { 'data-errors': true }), el('button', { class: 'link', type: 'button', text: 'Fill it in myself', on: { click: () => byHandScreen({ ...body, kind: 'website' }, '', check, typed) } }));
  }
  async function doScan(check, body, trigger, typed) {
    const mine = run;
    const manual = (message) => byHandScreen({ ...body, kind: 'website' }, message, check, typed);
    busy(trigger, ['Opening your website…', 'Reading the tools…'], () => manual());
    const started = await send('scan', { checkId: check.checkId }, { human: true });
    if (mine !== run) return;
    if (!started.ok) { manual(started.message); return; }
    for (let tries = 0; tries < 60; tries += 1) {
      await new Promise((resolve) => { setTimeout(resolve, 2000); });
      if (mine !== run) return;
      const answer = await send('scan-status', { checkId: check.checkId, count: true });
      if (mine !== run) return;
      if (answer.ok && answer.done) { stepTwo(answer.check, { ...body, kind: 'website' }, typed); return; }
      if (!answer.ok && answer.code !== 'network') { manual(answer.message); return; }
    }
    manual('The scan took too long. You can fill it in yourself.');
  }

  function listedScreen(check, body, typed) {
    const one = check.listings.length === 1;
    const site = check.listings[0].kind === 'webmcp';
    const blocks = check.listings.map((item) => el('section', { class: 'card card--strong' },
      el('h2', { text: item.name }),
      el('p', { class: 'card__text', text: item.claimUrl ? 'Claim it for free to edit the listing yourself, without waiting for us.' : site ? 'You can scan it again, or tell us what should change.' : 'Its owner has claimed this listing.' }),
      item.claimUrl && el('a', { class: one ? 'button button--primary' : 'button', href: item.claimUrl, text: 'Claim this listing' }),
      button('Suggest a change', () => suggestScreen(check, item, body)),
      el('a', { href: item.url, text: 'See the listing' })));
    const differs = { repository: 'Mine is another server in this repository', package: null, address: null, website: null }[check.matchedBy];
    const rescan = site && check.checkId && button('Scan my site again', (event) => doScan(check, body, event.target, typed), { class: 'button button--primary button--wide' });
    show(head(check, 'Already listed', 'owner', one ? 'This one is already listed' : 'These are already listed'), blocks, rescan,
      differs && el('button', { class: 'link', type: 'button', text: differs, on: { click: (event) => doCheck({ ...body, another: true }, event.target, typed) } }), el('div', { 'data-errors': true }), again());
  }

  function suggestScreen(check, item, body) {
    const topics = Object.entries(config.topics);
    const go = el('button', { class: 'button button--primary button--wide', type: 'submit', text: 'Send suggestion' });
    const suggestion = el('form', { class: 'stack', novalidate: true, on: { submit: async (event) => {
      event.preventDefault();
      if (go.disabled) return;
      const values = Object.fromEntries(new FormData(event.target));
      const mine = run;
      busy(go, ['Sending…']);
      const answer = await send('suggest', { kind: item.kind, slug: item.slug, ...values }, { human: true });
      if (mine !== run) return;
      idle();
      setErrors(suggestion, answer.errors);
      if (answer.ok) show(head({}, null, '', 'Thank you'), el('p', { class: 'muted', text: 'We look at suggestions together, so we do not email you about this one. If it is your listing, claim it to change it right away.' }), item.claimUrl && el('a', { class: 'button', href: item.claimUrl, text: 'Claim this listing' }), again());
      else if (!answer.errors) showMessage(answer.message);
    } } },
    field('topic', 'What should change?', select(topics, '', 'Choose one')), field('note', 'What is right instead?', el('textarea', { maxlength: '500', rows: '3' }), 'Do not write keys or personal data.'), el('div', { 'data-errors': true }), go);
    show(head(check, null, '', `Suggest a change to ${item.name}`), suggestion, el('button', { class: 'link', type: 'button', text: 'Back', on: { click: () => window.history.back() } }));
  }

  // ---- step 2 ----
  const TITLES = {
    answered: (c) => ['Remote server · answered', 'checked', `It works. We read ${plural(c.tools.length, 'tool')}${c.more ? ' or more' : ''}.`],
    no_tools: () => ['Remote server · answered', 'neutral', 'It answered, but gave us no tools'],
    old_transport: () => ['Remote server · older connection', 'neutral', 'It answers. Which tools does it have?'],
    needs_login: () => ['Remote server · needs login', 'login', 'How should we see the tools?'],
    package_found: (c) => [`Local server · ${c.package.type === 'pypi' ? 'PyPI' : c.package.type} package found`, 'owner', 'This one runs on your user’s computer'],
    package_missing: () => ['Local server · package not found', 'neutral', 'This one runs on your user’s computer'],
    package_unread: () => ['Local server', 'neutral', 'This one runs on your user’s computer'],
    no_package: () => ['Local server', 'neutral', 'This one runs on your user’s computer'],
    repo_read: () => ['GitHub repo · read', 'owner', 'We filled this in from your code'],
    repo_missing: () => ['GitHub repo · not found', 'neutral', 'We could not read this repo'],
    repo_unread: () => ['GitHub repo · no answer', 'neutral', 'We could not read this repo'],
    scanned: (c) => ['WebMCP website · scanned', 'checked', `We found ${plural(c.tools.length, 'tool')} on your website`],
    no_webmcp_tools: () => ['Website · scanned', 'neutral', 'We found no WebMCP tools'],
    scan_failed: () => ['Website · not scanned', 'neutral', 'We could not scan this website'],
    private: () => ['Private address', 'neutral', 'We cannot list a private address'],
    unreachable: () => ['No answer', 'neutral', 'Nothing answered at this address'],
    not_mcp: () => ['Not an MCP server', 'neutral', 'This address did not answer like an MCP server'],
    by_hand: () => ['Not checked', 'neutral', 'Fill it in yourself'],
    draft: () => ['Saved draft', 'owner', 'Welcome back. Finish your listing'],
  };
  const NOTES = {
    no_tools: 'The connection worked, but the tool list was empty or did not arrive. Paste the list if you have it.',
    old_transport: 'This server uses the older SSE connection. We cannot read its tools yet, so please paste them.',
    package_missing: 'We could not find this package on npm or PyPI. Check the name, or add a link to the code.',
    package_unread: 'The package service did not answer. You can still submit.',
    no_package: 'This command does not start a public package. Add a link to the code or the docs.',
    repo_missing: 'It is private, or the name is different. Make it public and check again, or fill it in below.',
    repo_unread: 'GitHub did not answer in time. Try again later, or fill it in below.',
    no_webmcp_tools: 'The pages opened, but no WebMCP tools were there. Tools behind a login are not visible to us.',
    scan_failed: 'The website did not open for our scanner. Fill it in below, and a person will look at it.',
    private: 'localhost and company networks cannot be listed. Add a repo or a package instead.',
    unreachable: 'It may be down, or the address may have a typing error. Check it again, fill it in below, or save it for later.',
    not_mcp: 'We found a page, but not the address that AI apps connect to. Check the address, or fill it in below.',
    unknown: 'We could not tell what this is. Fill it in below, and a person will look at it.',
    busy: 'Many people are checking at the moment. Fill it in below, or try again in a minute.',
    failed: 'The check did not work. Fill it in below, and a person will look at it.',
  };
  const CAN_SAVE = ['private', 'unreachable', 'not_mcp', 'unknown', 'busy', 'failed', 'repo_missing', 'repo_unread', 'scan_failed', 'by_hand', 'package_missing', 'no_package'];

  function byHandScreen(body, message, known = {}, typed) {
    stepTwo({ type: body.kind === 'website' ? 'website' : 'unknown', outcome: 'by_hand', shown: known.shown || String(body.input || '').slice(0, 200), name: known.name || '', description: known.description || '', category: '', tools: [], env: [], found: [], toolText: '', label: 'not_tested', message, byHand: true, checkId: known.checkId }, body, typed);
  }

  function stepTwo(check, body, saved = {}) {
    const submissionKey = window.crypto.randomUUID ? window.crypto.randomUUID() : Array.from(window.crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('');
    const website = check.type === 'website';
    const read = ['answered', 'scanned'].includes(check.outcome);
    const [pill, style, title] = (TITLES[check.outcome] || TITLES.by_hand)(check);
    const note = check.message || NOTES[check.outcome];
    const values = { name: check.name, description: check.description, category: check.category, tools: check.toolText, ...Object.fromEntries(Object.entries(saved).filter(([, value]) => value)) };
    // The check could not tell what it is, so the owner says it.
    const asks = !website && (check.byHand || ['unreachable', 'busy', 'failed', 'unknown', 'private'].includes(check.outcome));
    const looksLikeSite = /^(?:https?:\/\/)?[\w-]+(?:\.[\w-]+)+(?:[/?#:]|$)/i.test(body.input || '') && !/github\.com|npmjs\.com|pypi\.org/i.test(body.input);
    const needsLink = check.byHand || ['private', 'unknown', 'no_package', 'package_missing', 'failed', 'busy', 'draft', 'repo_missing'].includes(check.outcome);

    const tools = read ? null : toolBox(values.tools);
    const line = el('span');
    const lines = (text) => text.split('\n').map((row) => row.trim()).filter(Boolean);
    const original = new Set(lines(check.toolText || ''));
    const label = () => {
      if (read) return check.label;
      const written = lines(tools.value);
      if (!written.length) return check.outcome === 'needs_login' ? 'login_not_tested' : 'not_tested';
      return check.type === 'repo' && original.size && written.every((row) => original.has(row)) ? 'from_source' : 'from_owner';
    };
    const showLabel = () => line.replaceChildren(labelNode(label()));

    const top = [head(check, pill, style, title)];
    if (note) top.push(el('p', { class: 'muted', text: note, role: check.message ? 'status' : undefined }));
    if (check.removed) top.push(el('p', { class: 'small muted', text: check.privateAddress ? 'The address holds a private key, so we took that part out. Users will need their own address.' : 'We took out keys and other values that could be private.' }));
    if (read) top.push(el('ul', { class: 'tools', tabindex: '0', 'aria-label': 'Tools' }, check.tools.map((tool) => el('li', {}, el('b', { text: tool.name }), tool.description && el('span', { text: tool.description })))));
    if (check.outcome === 'package_found') {
      top.push(card('From the package', '', el('ul', { class: 'facts' }, [
        `Name: ${check.package.name}`, check.version && `Version: ${check.version}`, check.license && `License: ${check.license}`, check.env.length && `Needs: ${check.env.join(', ')} (name only, never the value)`,
      ].filter(Boolean).map((text) => el('li', { text })))));
    }
    if (check.outcome === 'repo_read') top.push(card('Found', '', el('ul', { class: 'facts' }, [...check.found, check.license && `License: ${check.license}`].filter(Boolean).map((text) => el('li', { text })), !check.found.length && el('li', { text: 'The name and description of the repo' }))));
    if (check.outcome === 'needs_login') top.push(keyCard(check, body, () => ({ ...fields(), token: saved.token })));

    const toolField = tools && (check.type === 'repo'
      ? field('tools', check.toolText ? 'Tools found in the README (edit if wrong)' : 'Tools (one per line)', tools)
      : card(check.outcome === 'needs_login' ? 'Paste the tool list' : check.toolText ? 'Is this the tool list?' : 'Paste the tool list',
        check.outcome === 'needs_login' ? 'No credential needed.' : check.toolText ? 'We found it in the README. Correct it if needed.' : 'From MCP Inspector or your README.',
        field('tools', check.outcome === 'needs_login' ? 'Tool list (JSON or one per line)' : 'Tool list (optional)', tools)));
    const skip = check.outcome === 'needs_login' && el('button', { class: 'link', type: 'button', text: 'Skip. Submit without tools', on: { click: () => { tools.value = ''; showLabel(); details.querySelector('[name=name]').focus(); } } });

    const categories = () => select((kindIsSite() ? config.siteCategories : config.mcpCategories).map((name) => [name, name]), values.category, 'Choose one');
    let kind = body.kind || (asks && config.entry === 'webmcp' && looksLikeSite ? 'website' : 'mcp');
    const kindIsSite = () => website || (asks && kind === 'website');
    const categoryField = el('div', {}, field('category', 'Category', categories()));
    const kinds = asks && el('fieldset', { class: 'field' }, el('legend', { text: 'What is it?' }), [['mcp', 'MCP server'], ['website', 'Website with WebMCP tools']].map(([value, text]) => el('label', { class: 'choice' },
      el('input', { type: 'radio', name: 'kind', value, checked: value === kind, on: { change: () => { kind = value; categoryField.replaceChildren(field('category', 'Category', categories())); } } }), el('span', { text }))));

    const submit = el('button', { class: 'button button--primary button--wide', type: 'submit', text: 'Submit listing' });
    const mail = el('input', { type: 'email', autocomplete: 'email', placeholder: 'you@company.com', required: true, maxlength: '254', value: email });
    mail.addEventListener('input', () => { email = mail.value; });
    const details = el('form', { class: 'stack', novalidate: true, on: { submit: onSubmit } },
      toolField, skip, kinds,
      field('name', 'Name', el('input', { type: 'text', required: true, maxlength: '200', value: values.name || '' })),
      field('description', 'What it does', el('textarea', { required: true, maxlength: '2000', rows: '3', value: values.description || '' })), categoryField,
      needsLink && field('link', 'Public link', el('input', { type: 'text', inputmode: 'url', maxlength: '500', autocapitalize: 'none', spellcheck: 'false', value: saved.link || '' }), 'A repo, a package or a docs page. Leave it empty if the address you pasted is public.'),
      el('p', { class: 'line' }, 'Listing will show: ', line), field('email', 'Your email', mail),
      el('label', { class: 'choice' }, el('input', { type: 'checkbox', name: 'newsletter' }), el('span', { text: 'Also send me the weekly MCP briefing' })),
      el('div', { class: 'trap', 'aria-hidden': 'true' }, el('label', {}, 'Leave this empty', el('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off' }))),
      el('div', { 'data-errors': true }), submit);
    function fields() {
      const data = Object.fromEntries(new FormData(details));
      return { ...data, newsletter: data.newsletter === 'on', kind: website ? 'website' : kind };
    }
    async function onSubmit(event) {
      event.preventDefault();
      if (submit.disabled) return;
      const mine = run;
      busy(submit, ['Submitting…']);
      const answer = await send('complete', { ...body, checkId: check.checkId, submissionKey, draftToken: saved.token, ...fields() }, { human: true });
      if (mine !== run) return;
      idle();
      details.querySelector('.error--box')?.remove();
      setErrors(details, answer.errors);
      if (answer.ok) doneScreen(answer);
      else if (answer.code === 'already_listed') listedScreen({ ...check, checkId: null, listings: answer.listings, matchedBy: answer.matchedBy }, body, { ...fields(), token: saved.token });
      else if (!answer.errors) showMessage(answer.message);
    }
    if (tools) tools.addEventListener('input', showLabel);
    showLabel();
    show(...top, details, CAN_SAVE.includes(check.outcome) && saveCard(check, body, fields), check.outcome === 'draft' && body.input && button('Check it again', (event) => doCheck({ input: body.input }, event.target, { ...fields(), token: saved.token })), again());
    count('submit_step2_view', { type: check.type });
  }

  function keyCard(check, body, current) {
    const key = el('input', { type: 'password', autocomplete: 'off', placeholder: 'Paste a read-only key', maxlength: '2048', spellcheck: 'false' });
    const go = el('button', { class: 'button', type: 'submit', text: 'Check once' });
    const keyForm = el('form', { class: 'stack', novalidate: true, on: { submit: async (event) => {
      event.preventDefault();
      if (go.disabled) return;
      const mine = run;
      const value = key.value;
      busy(go, ['Connecting with your key…', 'Reading the tools…']);
      const answer = await send('key', { checkId: check.checkId, key: value }, { human: true });
      if (mine !== run) return;
      idle();
      key.value = '';
      if (answer.ok) {
        const typed = current();
        stepTwo(answer.check, body, { name: typed.name, description: typed.description, category: typed.category, token: typed.token });
      } else setErrors(keyForm, { key: answer.message });
    } } }, field('key', 'API key or bearer token', key), go);
    return card('Use a read-only test key', 'Used for one check. We never store it.', keyForm);
  }

  function saveCard(check, body, current) {
    const address = el('input', { type: 'email', autocomplete: 'email', placeholder: 'you@company.com', maxlength: '254', value: email });
    const go = el('button', { class: 'button', type: 'submit', text: 'Save and email me a link' });
    const box = card('Finish later', 'We email you a link and keep the draft for 7 days. We remove keys first.', el('form', { class: 'stack', novalidate: true, on: { submit: async (event) => {
      event.preventDefault();
      if (go.disabled) return;
      email = address.value;
      const typed = current();
      const mine = run;
      busy(go, ['Saving…']);
      const answer = await send('draft', { ...typed, input: body.input, checkId: check.checkId, email: address.value }, { human: true });
      if (mine !== run) return;
      idle();
      if (answer.ok) box.replaceChildren(el('h2', { text: 'Saved', tabindex: '-1' }), el('p', { class: 'card__text', role: 'status', text: 'If this address can get mail from us, the link is on its way. It works for 7 days.' }));
      else setErrors(box, answer.errors || { email: answer.message });
    } } }, field('email', 'Email for the link', address), go));
    return box;
  }

  // ---- step 3 ----
  function doneScreen({ badge }) {
    input.value = '';
    fit();
    const copy = button('Copy badge', async () => {
      try { await navigator.clipboard.writeText(badge); copy.textContent = 'Copied'; } catch {
        const range = document.createRange();
        range.selectNodeContents(code);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        copy.textContent = 'Selected. Press copy on your keyboard';
      }
      setTimeout(() => { copy.textContent = 'Copy badge'; }, 3000);
    }, { class: 'button button--primary', 'aria-live': 'polite' });
    const code = el('pre', { class: 'code', tabindex: '0', 'aria-label': 'Badge code', text: badge || '' });
    show(el('div', { class: 'head' }, el('p', { class: 'pasted', text: 'Step 3 of 3' }), el('h1', { tabindex: '-1', text: 'Got it. It is in review.' }), el('p', { class: 'lead', text: 'A person checks every listing. We email you when it is live.' })),
      el('section', { class: 'card', 'aria-label': 'Status' }, el('ol', { class: 'steps' }, [['1. Submitted', ' · done'], ['2. Review', ' · in progress'], ['3. Live', badge ? ' · you get the link and badge' : ' · you get the link']].map(([strong, text], i) => el('li', { 'aria-current': i === 1 ? 'step' : undefined }, el('strong', { text: strong }), text)))),
      badge && card('Get your badge ready', 'Paste it in your README or site. It shows whether your server is up.', code, copy),
      !config.account && card('Create an account', 'Edit the listing and see how it performs. Use the same email address.', el('a', { class: 'button', href: '/login?redirect=%2Fmcp%2Fmy-listings', text: 'Create account' })),
      el('button', { class: 'link link--center', type: 'button', text: 'Add another', on: { click: showStart } }));
  }

  // ---- the link in a draft email ----
  async function openDraft(secret = window.location.hash.slice(1)) {
    busy(null, ['Opening your draft…']);
    const answer = await send('draft-open', { token: secret });
    idle();
    if (answer.code !== 'network') window.history.replaceState(null, '', window.location.pathname); // the secret does not stay in the address
    if (!answer.ok) {
      show(head({}, null, '', 'We could not open this draft'), el('p', { class: 'muted', text: answer.message }),
        answer.code === 'network' && button('Try again', () => openDraft(secret)), el('a', { class: 'button button--primary', href: '/mcp/submit', text: 'Start again' }));
      return;
    }
    const { draft } = answer;
    stepTwo({ type: 'unknown', outcome: 'draft', shown: draft.input, tools: [], env: [], found: [], toolText: '', label: 'not_tested', byHand: true }, { input: draft.input, kind: draft.kind }, { ...draft, token: secret });
  }
  if (config.draft) openDraft();
  else {
    if (!input.value) input.value = window.takeSubmitPrefill?.() || ''; // from the homepage. The person still presses the button.
    fit();
  }
}());
