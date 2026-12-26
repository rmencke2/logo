(function () {
  const form = document.getElementById('mcpClaimForm');
  const resultEl = document.getElementById('claimResult');
  if (!form || !resultEl) return;

  const csrf = form.querySelector('input[name="_csrf"]')?.value || '';
  const email = resultEl.dataset.email || '';

  function add(tag, text, parent) {
    const node = document.createElement(tag);
    node.textContent = text;
    (parent || resultEl).appendChild(node);
    return node;
  }

  function addFile(title, content, places) {
    add('p', title);
    const pre = add('pre', content);
    pre.className = 'mcp-owner-tool__code';
    const list = document.createElement('ul');
    places.forEach((place) => add('li', place, list));
    resultEl.appendChild(list);
  }

  async function post(url, body) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.');
    return data.claim;
  }

  function showApproved(claim) {
    add('h2', `${claim.serverName} is yours`);
    const tools = document.createElement('div');
    resultEl.appendChild(tools);
    window.McpOwnerTools.render(tools, { slug: claim.slug, badge: claim.badge, verified: true, alertsOn: false }, csrf);
    const link = add('a', 'Edit your listing');
    link.href = claim.myListingsUrl || '/mcp/my-listings';
  }

  function showProofSteps(claim) {
    const evidence = claim.evidence || {};
    if (evidence.anyPass) {
      add('p', 'Your proof is fine, but this listing already has another owner. We will look at it and email you.');
      return;
    }
    const domain = evidence.emailDomain?.domain;
    add('h2', 'One more step');
    add('p', `We could not match ${domain ? `an address at ${domain}` : 'your email address'} to this server. Publish one of these files, then check again.`);

    const repo = evidence.githubFile?.repo;
    const places = (claim.proofUrls || []).slice();
    if (repo) places.push(`GitHub: ${repo}, file .well-known/influzer-claim.txt on the default branch`);
    if (places.length) addFile('A text file with this line, in any one of these places:', claim.claimLine, places);
    if ((claim.ownersUrls || []).length) {
      addFile(
        'Or an owners.json file. It shows your email address publicly:',
        JSON.stringify({ $schema: 'https://verifymcp.io/schemas/owners.json', owners: [email] }, null, 2),
        claim.ownersUrls,
      );
    }
    if (!places.length && !(claim.ownersUrls || []).length) {
      add('p', 'This listing has no website or GitHub repository we can check. We will look at your claim by hand.');
      return;
    }

    const button = add('button', 'Check again');
    button.type = 'button';
    button.className = 'mcp-submit-btn';
    const message = add('p', '');
    button.addEventListener('click', async () => {
      button.disabled = true;
      message.textContent = 'Checking…';
      try {
        const next = await post(`/api/mcp/claims/${encodeURIComponent(claim.id)}/recheck`, {});
        show(next);
        if (next.status !== 'approved') add('p', 'We did not find the file yet.');
      } catch (err) {
        button.disabled = false;
        message.textContent = err.message;
      }
    });
  }

  function show(claim) {
    form.hidden = true;
    resultEl.hidden = false;
    resultEl.textContent = '';
    if (claim.status === 'approved') showApproved(claim);
    else showProofSteps(claim);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = document.getElementById('claimSubmit');
    button.disabled = true;
    resultEl.hidden = false;
    resultEl.textContent = 'Checking…';
    try {
      show(await post('/api/mcp/claims', { slug: document.getElementById('claimSlug').value.trim().toLowerCase() }));
    } catch (err) {
      resultEl.textContent = err.message;
    }
    button.disabled = false;
  });
})();
