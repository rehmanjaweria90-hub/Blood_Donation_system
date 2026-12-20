/* Requests page: filter by blood type / urgency / search, sort, and pledge to donate. */
(function () {
  'use strict';
  const { $, esc, toast, openModal, closeModal, requestCard } = LF.ui;

  const state = { type: 'all', urgency: 'all', q: '', sort: 'urgency' };
  let pendingId = null; // request the donor is about to commit to

  /* ---- Blood type filter chips ---- */
  const chipBox = $('#typeFilter');
  chipBox.innerHTML = ['all'].concat(LF.BLOOD_TYPES).map((t) =>
    '<button type="button" aria-pressed="' + (t === 'all') + '" data-type="' + t + '">' + (t === 'all' ? 'All types' : t) + '</button>').join('');
  chipBox.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    state.type = b.dataset.type;
    chipBox.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    render();
  });

  $('#search').addEventListener('input', (e) => { state.q = e.target.value.trim().toLowerCase(); render(); });
  $('#urgency').addEventListener('change', (e) => { state.urgency = e.target.value; render(); });
  $('#sort').addEventListener('change', (e) => { state.sort = e.target.value; render(); });

  /* ---- Personal note: tells a logged-in donor which requests they can fill ---- */
  function renderMatchNote() {
    const me = LF.currentDonor(), note = $('#matchNote');
    if (!me) {
      note.hidden = false;
      note.innerHTML = 'You are browsing as a guest. <a href="register.html"><b>Create a donor profile</b></a> to commit to a request.';
      return;
    }
    const e = LF.eligibility(me);
    note.hidden = false;
    note.className = 'notice ' + (e.ok ? 'ok' : 'warn');
    note.innerHTML = 'Signed in as <b>' + esc(me.name) + '</b> (' + esc(me.bloodType) + '). Your blood can help patients with ' + LF.DONATE_TO[me.bloodType].join(', ') + '. ' + esc(e.reason);
  }

  /* ---- Render the filtered list ---- */
  function render() {
    const me = LF.currentDonor();
    let list = LF.openRequests().filter((r) => {
      const h = LF.hospital(r.hospitalId);
      if (state.type !== 'all' && r.bloodType !== state.type) return false;
      if (state.urgency !== 'all' && r.urgency !== state.urgency) return false;
      if (state.q && (h.name + ' ' + h.city).toLowerCase().indexOf(state.q) === -1) return false;
      return true;
    });

    list.sort((a, b) => {
      if (state.sort === 'new') return b.createdAt - a.createdAt;
      if (state.sort === 'need') return (b.units - b.responders.length) - (a.units - a.responders.length);
      return LF.URGENCY_RANK[a.urgency] - LF.URGENCY_RANK[b.urgency] || b.createdAt - a.createdAt;
    });

    // Requests the signed-in donor can fill float to the top within the same urgency.
    if (me && state.sort === 'urgency') {
      list.sort((a, b) => LF.URGENCY_RANK[a.urgency] - LF.URGENCY_RANK[b.urgency] ||
        (LF.canDonateTo(me.bloodType, b.bloodType) - LF.canDonateTo(me.bloodType, a.bloodType)));
    }

    $('#count').textContent = list.length + ' open request' + (list.length === 1 ? '' : 's');
    $('#list').innerHTML = list.length
      ? list.map((r) => requestCard(r)).join('')
      : '<div class="empty"><div class="big">🔍</div><p><b>No requests match your filters.</b></p><p>Try another blood type or clear the search.</p></div>';
    renderMatchNote();
  }

  /* ---- "I can donate" flow ---- */
  $('#list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pledge]');
    if (!btn) return;
    const me = LF.currentDonor();

    if (!me) {
      toast({ title: 'Create a profile first', text: 'We need your blood type to confirm a match.', type: 'error', link: { href: 'register.html', label: 'Sign up' } });
      return;
    }
    const r = LF.requests().find((x) => x.id === btn.dataset.pledge);
    if (!r) return;
    const h = LF.hospital(r.hospitalId);

    if (!LF.canDonateTo(me.bloodType, r.bloodType)) {
      toast({ title: 'Blood type mismatch', text: 'Your ' + me.bloodType + ' blood cannot be given to a ' + r.bloodType + ' patient. Look for requests marked ' + LF.DONATE_TO[me.bloodType].join(', ') + '.', type: 'error', ms: 7000 });
      return;
    }
    const el = LF.eligibility(me);
    if (!el.ok) { toast({ title: 'Not eligible yet', text: el.reason, type: 'error', ms: 7000 }); return; }

    pendingId = r.id;
    $('#pledgeInfo').textContent = h.name + ' (' + h.city + ') needs ' + r.units + ' unit' + (r.units > 1 ? 's' : '') + ' of ' + r.bloodType + '. They will see your name and phone number.';
    openModal('pledgeModal');
  });

  $('#pledgeOk').addEventListener('click', () => {
    const me = LF.currentDonor();
    if (!me || !pendingId) return;
    const ok = LF.pledge(pendingId, me, $('#slot').value);
    closeModal('pledgeModal');
    toast(ok ? { title: 'Thank you, ' + me.name.split(' ')[0], text: 'The hospital knows you are coming.' } : { title: 'Already committed', text: 'You already responded to this request.' });
    pendingId = null;
  });

  window.addEventListener('lf:update', render);
  render();

  // Opened from an alert (requests.html#req-123)? Scroll to it and flash it.
  if (location.hash.indexOf('#req-') === 0) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) { target.scrollIntoView({ block: 'center' }); target.classList.add('flash'); }
  }
})();
