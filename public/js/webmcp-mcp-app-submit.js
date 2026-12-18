(function () {
  var form = document.getElementById('mcpAppForm');
  if (!form) return;
  var errorEl = document.getElementById('mcpAppError');
  var noteEl = document.getElementById('mcpAppNote');

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    errorEl.hidden = true;
    noteEl.hidden = true;
    var body = {
      name: form.name.value,
      source_url: form.source_url.value,
      entity_type: form.entity_type.value,
      sdk_version: form.sdk_version.value,
      notes: form.notes.value,
      company_website: form.company_website.value,
    };
    fetch(form.action, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(body),
    })
      .then(function (response) {
        return response.json().then(function (payload) {
          return { ok: response.ok, payload: payload };
        });
      })
      .then(function (result) {
        if (!result.ok || !result.payload.ok) {
          errorEl.textContent = (result.payload && result.payload.message) || 'Submission failed';
          errorEl.hidden = false;
          return;
        }
        if (result.payload.submission) {
          noteEl.textContent = 'Received ' + result.payload.submission.name + '. It stays unpublished until review.';
        } else {
          noteEl.textContent = 'Received.';
        }
        noteEl.hidden = false;
        form.reset();
      })
      .catch(function () {
        errorEl.textContent = 'Submission failed';
        errorEl.hidden = false;
      });
  });
})();
