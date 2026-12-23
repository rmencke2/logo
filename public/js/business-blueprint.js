// The Blueprint questionnaire, one step at a time. Without this script the page is one long form that works the same way.
// The checks here only save the customer a round trip: the server checks every answer again (blueprint/questionnaire.js).
(function () {
  'use strict';
  var form = document.querySelector('[data-bp-form]');
  if (!form) return;
  var all = function (selector, root) { return Array.prototype.slice.call((root || form).querySelectorAll(selector)); };
  var intro = document.querySelector('[data-bp-intro]');
  var steps = all('[data-bp-step]');
  var tabs = all('[data-go]');
  var back = form.querySelector('[data-back]');
  var next = form.querySelector('[data-next]');
  var submit = form.querySelector('[data-bp-submit]');
  var notice = document.getElementById('baNotice');
  var last = steps.length - 1;
  var returned = form.hasAttribute('data-bp-started'); // sent back by the server, with answers
  var reached = returned ? last : 0;
  var at = 0;
  var home = 0; // the step shown when the address names none
  var dirty = false;
  var leaving = false;

  // ---------- Checking answers ----------
  function setError(box, control, name, message) {
    var id = name + '-error';
    var line = document.getElementById(id);
    var ids = (control.getAttribute('aria-describedby') || '').split(' ').filter(function (item) { return item && item !== id; });
    if (message) {
      if (!line) { line = document.createElement('p'); line.id = id; line.className = 'ba__error'; box.appendChild(line); }
      line.textContent = message;
      ids.push(id);
      control.setAttribute('aria-invalid', 'true');
    } else {
      if (line) line.parentNode.removeChild(line);
      control.removeAttribute('aria-invalid');
    }
    if (ids.length) control.setAttribute('aria-describedby', ids.join(' ')); else control.removeAttribute('aria-describedby');
    box.classList.toggle('has-error', Boolean(message));
  }
  function value(name) {
    var control = form.elements[name];
    return control ? String(control.value || '').trim() : '';
  }
  // A second or third task is checked only once something is filled in, as on the server.
  function skipped(control) {
    var task = control.closest('[data-bp-task]');
    if (!task) return false;
    var n = task.getAttribute('data-bp-task');
    return !['description', 'example', 'hours', 'type'].some(function (name) { return value('w' + n + '_' + name); });
  }
  function problem(control) {
    var name = control.getAttribute('data-choice') || control.name;
    var text = value(name);
    if (skipped(control)) return '';
    // The server's own finding stands until the customer changes something about it (see edited()).
    if (control.hasAttribute('data-server-error')) return control.getAttribute('data-server-error');
    if (!text) {
      var task = /^(w[1-3])_people$/.exec(name);
      if (task && value(task[1] + '_hours') && value(task[1] + '_hours_basis') === 'per_person') return 'You gave hours for each person. Please say how many people do this, so we can work out the team total.';
      if (/_hours_basis$/.test(name) && value(name.replace('_basis', ''))) return 'Please say whether the hours are for the whole team or for each person.';
      return control.getAttribute('data-need') || '';
    }
    if (control.hasAttribute('data-number')) {
      var rule = control.getAttribute('data-number').split(',').map(Number);
      var amount = Number(text.replace(/[$,\s]/g, ''));
      if (!isFinite(amount) || amount < rule[0] || amount > rule[1] || (rule[2] && Math.floor(amount) !== amount)) return control.getAttribute('data-number-say');
    }
    if (control.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return 'Please check this email address.';
    // The Blueprint needs one real example. Saying so here is kinder than after the preview.
    if (name === 'w1_example' && ![1, 2, 3].some(function (n) { return value('w' + n + '_example').replace(/[ \t]+/g, ' ').length >= 40; })) return 'Please add a little more: a sentence or two about what happened.';
    return '';
  }
  function check(control) {
    var message = problem(control);
    setError(control.closest('.ba__field'), control, control.getAttribute('data-choice') || control.name, message);
    return !message;
  }
  var CHECKED = '[data-need], [data-number], [data-server-error], select';
  all('.has-error').forEach(function (box) {
    var control = box.hasAttribute('data-choice') ? box : box.querySelector('input, select, textarea');
    var line = box.querySelector('.ba__error');
    if (control && line) control.setAttribute('data-server-error', line.textContent);
  });
  function firstProblem(step) {
    var wrong = all(CHECKED, steps[step]).filter(function (control) { return !check(control); });
    return wrong[0] || null;
  }
  function goTo(control) {
    for (var box = control.closest('details'); box; box = box.parentNode.closest('details')) box.open = true;
    var target = control.hasAttribute('data-choice') ? control.querySelector('input') : control;
    target.focus({ preventScroll: true });
    control.closest('.ba__field').scrollIntoView({ block: 'center' });
  }

  // ---------- Moving between steps. The address holds the step, so the browser's Back button works too. ----------
  function draw(open, move) {
    if (intro) intro.hidden = open;
    form.hidden = !open;
    steps.forEach(function (step, i) { step.hidden = i !== at; });
    tabs.forEach(function (tab, i) {
      tab.disabled = i > reached;
      tab.parentNode.className = i === at ? 'is-current' : i < reached || i < at ? 'is-done' : '';
      if (i === at) tab.setAttribute('aria-current', 'step'); else tab.removeAttribute('aria-current');
    });
    back.hidden = at === 0;
    next.hidden = at === last;
    submit.hidden = at !== last;
    if (move) {
      window.scrollTo(0, 0);
      if (open) steps[at].querySelector('legend').focus({ preventScroll: true });
    }
  }
  function wanted() {
    var hash = window.location.hash;
    if (hash === '#bpForm') return 0;
    var found = /^#step-([1-9])$/.exec(hash);
    return found ? Math.min(Number(found[1]) - 1, reached) : -1;
  }
  function open(step) {
    reached = Math.max(reached, step);
    var hash = step === 0 ? '#bpForm' : '#step-' + (step + 1);
    if (window.location.hash === hash) { at = step; draw(true, true); } else window.location.hash = hash;
  }
  function follow() {
    // Other addresses on the page, such as the skip link's #main, must not close the form.
    if (!/^(|#about|#bpForm|#step-[1-9])$/.test(window.location.hash)) return;
    var step = wanted();
    at = step >= 0 ? step : home;
    // Without a step in the address: the offer, or the step the server sent the customer back to.
    draw(step >= 0 || (returned && !window.location.hash), true);
  }
  function forward(target) {
    for (var step = at; step < target; step += 1) {
      var wrong = firstProblem(step);
      if (wrong) { if (step !== at) open(step); window.setTimeout(function () { goTo(wrong); }, 0); return; }
    }
    open(target);
  }

  next.addEventListener('click', function () { forward(at + 1); });
  back.addEventListener('click', function () { open(at - 1); });
  tabs.forEach(function (tab, i) { tab.addEventListener('click', function () { if (i > at) forward(i); else open(i); }); });
  form.querySelector('[data-bp-about]').addEventListener('click', function () { returned = false; window.location.hash = '#about'; });
  window.addEventListener('hashchange', follow);

  form.addEventListener('submit', function (event) {
    // Enter in a text field means "continue" until the last step.
    if (at !== last) { event.preventDefault(); forward(at + 1); return; }
    for (var step = 0; step <= last; step += 1) {
      var wrong = firstProblem(step);
      if (wrong) {
        event.preventDefault();
        if (step !== at) open(step);
        window.setTimeout(function () { goTo(wrong); }, 50);
        return;
      }
    }
    leaving = true;
  });

  // ---------- Small comforts ----------
  function edited(event) {
    dirty = true;
    var control = event.target.closest('[data-choice]') || event.target;
    control.removeAttribute('data-server-error');
    // Figures and choices can be put right by changing a related answer, so any edit reopens them. Text is about itself.
    all('[data-server-error]').forEach(function (other) { if (other.matches('[data-number], [data-choice], select')) other.removeAttribute('data-server-error'); });
    if (/_hours_basis$/.test(control.name || '') && control.value === 'per_person') form.elements[control.name.replace('hours_basis', 'people')].closest('details').open = true;
    var box = control.closest('.ba__field');
    if (box && box.classList.contains('has-error') && (control.name || control.hasAttribute('data-choice'))) check(control);
  }
  form.addEventListener('input', edited);
  form.addEventListener('change', edited);
  window.addEventListener('beforeunload', function (event) { if (dirty && !leaving) { event.preventDefault(); event.returnValue = ''; } });
  window.addEventListener('pageshow', function () { leaving = false; });

  // The third task is offered once the second is open, and an added task can be taken away again.
  var tasks = all('[data-bp-task]');
  function offerTasks() { if (tasks[1]) tasks[1].hidden = !tasks[0].open && !tasks[1].open; }
  tasks.forEach(function (task) {
    var remove = task.querySelector('[data-bp-remove]');
    remove.hidden = false;
    task.addEventListener('toggle', function (event) { if (event.target === task) offerTasks(); });
    // The heading of an open task is hidden, so move on to its first question.
    task.querySelector('summary').addEventListener('click', function () { window.setTimeout(function () { if (task.open) task.querySelector('textarea').focus(); }, 0); });
    remove.addEventListener('click', function () {
      all('input, select, textarea', task).forEach(function (control) { if (control.type === 'radio') control.checked = false; else control.value = ''; });
      all('.has-error', task).forEach(function (box) {
        var control = box.hasAttribute('data-choice') ? box : box.querySelector('input, select, textarea');
        control.removeAttribute('data-server-error');
        setError(box, control, control.getAttribute('data-choice') || control.name, '');
      });
      task.open = false;
      offerTasks();
      task.querySelector('summary').focus();
    });
  });
  offerTasks();

  form.querySelector('[data-bp-top]').hidden = false;
  form.querySelector('[data-bp-steps]').hidden = false;
  var again = document.querySelector('[data-bp-again]');
  if (again) again.hidden = false;

  // Open where the first problem is.
  var wrong = form.querySelector('.has-error');
  if (wrong) steps.forEach(function (step, i) { if (step.contains(wrong)) at = home = i; });
  var start = wanted();
  if (start >= 0) at = start;
  draw(start >= 0 || returned, false);
  if (notice) { notice.setAttribute('tabindex', '-1'); notice.focus(); }
  else if (start >= 0) window.setTimeout(function () { window.scrollTo(0, 0); }, 0);
})();
