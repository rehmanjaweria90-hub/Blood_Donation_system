/* Hospital portal: sign in with an access code, post requests, alert matching donors, track responses. */
(function () {
  'use strict';
  const { $, esc, toast } = LF.ui;

  let bloodType = '';

  /* ---- Gate (demo sign-in) ---- */
  $('#hospSel').innerHTML = LF.HOSPITALS.map((h) => '<option value="' + h.id + '">' + esc(h.name) + ' (' + esc(h.city) + ')</option>').join('');

  function session() { return LF.read('hospitalSession', null); }

  function showState() {
    const s = session();
    $('#gate').hidden = !!s;
    $('#portal').hidden = !s;
    if (s) {
      $('#portalName').textContent = LF.hospital(s.hospitalId).name;
      renderMine();
    }
  }

  $('#gateForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const field = $('#code').closest('.field');
    if ($('#code').value.trim() !== LF.HOSPITAL_CODE) {
      field.classList.add('invalid');
      $('.error', field).textContent = 'Incorrect access code. Use the demo code shown below the form.';
      return;
    }
    field.classList.remove('invalid');
    $('.error', field).textContent = '';
    LF.write('hospitalSession', { hospitalId: $('#hospSel').value });
    $('#code').value = '';
  });

  $('#gateOut').addEventListener('click', () => LF.write('hospitalSession', null));

  /* ---- Blood type picker + live "how many donors will be alerted" preview ---- */
  const picker = $('#reqTypes');
  picker.innerHTML = LF.BLOOD_TYPES.map((t) => '<button type="button" class="bt" aria-pressed="false" data-type="' + t + '">' + t + '</button>').join('');

  function updatePreview() {
    const box = $('#matchPreview');
    if (!bloodType) { box.textContent = 'Choose a blood type to see how many donors will be alerted.'; return; }
    const n = LF.countMatching(bloodType);
    box.innerHTML = n
      ? '<b>' + n + ' registered donor' + (n > 1 ? 's' : '') + '</b> are eligible and will be alerted instantly.'
      : 'No registered donors match yet. The request will still be visible to everyone on the live requests page.';
  }

  picker.addEventListener('click', (e) => {
    const b = e.target.closest('.bt');
    if (!b) return;
    bloodType = b.dataset.type;
    picker.querySelectorAll('.bt').forEach((x) => x.setAttribute('aria-pressed', x === b));
    $('#rtField').classList.remove('invalid');
    $('.error', $('#rtField')).textContent = '';
    updatePreview();
  });

  /* ---- Post a request ---- */
  $('#reqForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const s = session();
    if (!s) return;
    const units = Number($('#units').value);
    let bad = false;

    if (!bloodType) { $('#rtField').classList.add('invalid'); $('.error', $('#rtField')).textContent = 'Choose the blood type you need.'; bad = true; }
    const uf = $('#units').closest('.field');
    if (!(units >= 1 && units <= 20)) { uf.classList.add('invalid'); $('.error', uf).textContent = 'Enter between 1 and 20 units.'; bad = true; }
    else { uf.classList.remove('invalid'); $('.error', uf).textContent = ''; }
    if (bad) return;

    const res = LF.addRequest({ hospitalId: s.hospitalId, bloodType: bloodType, units: units, urgency: $('#urg').value, note: $('#note').value.trim() });
    toast({ title: 'Request sent', text: res.count + ' donor' + (res.count === 1 ? '' : 's') + ' alerted.' });
    $('#note').value = '';
  });

  /* ---- Active requests for this hospital ---- */
  function renderMine() {
    const s = session();
    if (!s) return;
    const mine = LF.requests().filter((r) => r.hospitalId === s.hospitalId && r.status === 'open');
    $('#myReqs').innerHTML = mine.length ? mine.map((r) => {
      const people = r.responders.length
        ? '<ul style="margin:.6rem 0 0;padding-left:1.1rem">' + r.responders.map((p) =>
          '<li><b>' + esc(p.name) + '</b> (' + esc(p.bloodType) + ') · ' + esc(p.phone) + ' · arriving: ' + esc(p.slot) + '</li>').join('') + '</ul>'
        : '<p class="muted" style="margin:.6rem 0 0">No donors have responded yet.</p>';
      return '<article class="card" style="margin-bottom:1rem">' +
        '<div class="req-top"><h3 style="margin:0">' + esc(r.bloodType) + ' · ' + r.units + ' unit' + (r.units > 1 ? 's' : '') + '</h3>' +
        '<span class="tag tag-' + r.urgency + '">' + LF.URGENCY_LABEL[r.urgency] + '</span></div>' +
        '<p class="muted" style="margin:.3rem 0">Posted ' + LF.timeAgo(r.createdAt) + (r.note ? ' · ' + esc(r.note) : '') + '</p>' +
        '<b>' + r.responders.length + ' donor' + (r.responders.length === 1 ? '' : 's') + ' committed</b>' + people +
        '<div style="display:flex;gap:.5rem;margin-top:1rem;flex-wrap:wrap">' +
        '<button class="btn btn-primary btn-sm" data-done="' + esc(r.id) + '">Mark fulfilled</button>' +
        '<button class="btn btn-ghost btn-sm" data-cancel="' + esc(r.id) + '">Cancel request</button></div></article>';
    }).join('') : '<div class="empty"><div class="big">📋</div><p><b>No active requests.</b></p><p>Post a request and matching donors are alerted instantly.</p></div>';
  }

  $('#myReqs').addEventListener('click', (e) => {
    const done = e.target.closest('[data-done]');
    const cancel = e.target.closest('[data-cancel]');
    if (done) { LF.updateRequest(done.dataset.done, { status: 'closed', closedAt: Date.now() }); toast({ title: 'Marked as fulfilled', text: 'Thank you for keeping donors informed.' }); }
    if (cancel) { LF.updateRequest(cancel.dataset.cancel, { status: 'cancelled' }); toast({ title: 'Request cancelled' }); }
  });

  window.addEventListener('lf:update', () => { renderMine(); updatePreview(); });
  showState();
  window.addEventListener('lf:update', (e) => { if (e.detail && e.detail.key === 'hospitalSession') showState(); });
})();
