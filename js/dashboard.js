/* Dashboard: profile, eligibility ring, hospital alerts, commitments, history, badges. */
(function () {
  'use strict';
  const { $, esc, toast, openModal, closeModal } = LF.ui;

  let me = LF.currentDonor();
  if (!me) { location.replace('register.html#login'); return; } // must be signed in

  const CIRC = 327; // circumference of the progress ring (2 * PI * 52)
  let filter = 'all';

  /* ---- Profile card ---- */
  function renderProfile() {
    me = LF.currentDonor();
    if (!me) return;
    const first = me.name.split(' ')[0];
    $('#hello').textContent = 'Welcome back, ' + first;
    $('#avatar').textContent = me.name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
    $('#profTitle').textContent = me.name;
    $('#profEmail').textContent = me.email;
    $('#profList').innerHTML =
      '<div><dt>Blood type</dt><dd><span class="tag tag-critical" style="font-size:.95rem">' + esc(me.bloodType) + '</span></dd></div>' +
      '<div><dt>City</dt><dd>' + esc(me.city) + '</dd></div>' +
      '<div><dt>Phone</dt><dd>' + esc(me.phone) + '</dd></div>' +
      '<div><dt>Age</dt><dd>' + LF.ageFrom(me.dob) + '</dd></div>' +
      '<div><dt>Weight</dt><dd>' + esc(me.weight) + ' kg</dd></div>';
    $('#availSwitch').checked = !!me.available;
  }

  /* ---- Eligibility ring ---- */
  function renderEligibility() {
    const e = LF.eligibility(me);
    const bar = $('#ringBar');
    bar.style.strokeDashoffset = CIRC * (1 - Math.min(Math.max(e.progress, 0), 1));
    if (e.ok) {
      $('#ringText').innerHTML = '✓<small>ready</small>';
      $('#eligText').textContent = 'You can donate today. Check the live requests for a match.';
    } else if (e.daysLeft != null) {
      $('#ringText').innerHTML = e.daysLeft + '<small>days left</small>';
      $('#eligText').textContent = e.reason;
    } else {
      $('#ringText').innerHTML = '!<small>not eligible</small>';
      $('#eligText').textContent = e.reason;
    }
  }

  /* ---- Alerts ---- */
  const ICON = { critical: '🚨', urgent: '⚠️', normal: '🩸' };
  function renderAlerts() {
    const all = LF.notifications(me.id);
    const unread = all.filter((n) => !n.read).length;
    const tag = $('#unreadTag');
    tag.hidden = !unread;
    tag.textContent = unread + ' new';

    const list = all.filter((n) => filter === 'all' || !n.read);
    $('#notifList').innerHTML = list.length ? list.map((n) =>
      '<div class="notif ' + (n.read ? '' : 'unread') + '">' +
      '<div class="ico" aria-hidden="true">' + (ICON[n.level] || '🩸') + '</div>' +
      '<div style="flex:1"><h4>' + esc(n.title) + '</h4><p>' + esc(n.body) + '</p>' +
      '<small>' + LF.timeAgo(n.createdAt) + '</small> ' +
      '<a class="btn btn-primary btn-sm" style="margin-left:.6rem" href="requests.html#req-' + esc(n.requestId) + '" data-read="' + esc(n.id) + '">View request</a></div></div>').join('')
      : '<div class="empty"><div class="big">📭</div><p><b>No alerts yet.</b></p><p>You will be notified when a hospital needs your blood type. Try "Simulate an emergency" to see how it works.</p></div>';
  }

  $('#notifList').addEventListener('click', (e) => {
    const a = e.target.closest('[data-read]');
    if (a) LF.markRead(a.dataset.read);
  });
  $('#readBtn').addEventListener('click', () => { LF.markAllRead(me.id); toast({ title: 'All alerts marked as read' }); });

  $('#simBtn').addEventListener('click', () => {
    const res = LF.simulateEmergency(me);
    if (res.count === 0) {
      toast({ title: 'No alert sent', text: 'You are unavailable or not eligible right now: ' + LF.eligibility(me).reason, type: 'error', ms: 7000 });
    }
    // On success, main.js shows the live "alert" toast automatically.
  });

  // Browser/device notifications (works while the site is open in a tab).
  const devBtn = $('#devBtn');
  function paintDevBtn() {
    if (!('Notification' in window)) { devBtn.hidden = true; return; }
    if (Notification.permission === 'granted') { devBtn.textContent = 'Device alerts on ✓'; devBtn.disabled = true; }
  }
  devBtn.addEventListener('click', () => {
    Notification.requestPermission().then((p) => {
      paintDevBtn();
      toast(p === 'granted' ? { title: 'Device alerts enabled' } : { title: 'Permission not granted', text: 'You can allow notifications in your browser settings.', type: 'error' });
    });
  });
  paintDevBtn();

  // Alert filter: switch between all / unread by clicking the heading tag
  $('#unreadTag').addEventListener('click', () => { filter = filter === 'all' ? 'unread' : 'all'; renderAlerts(); });
  $('#unreadTag').style.cursor = 'pointer';
  $('#unreadTag').title = 'Click to show only unread alerts';

  /* ---- Availability + logout ---- */
  $('#availSwitch').addEventListener('change', (e) => {
    LF.updateDonor(me.id, { available: e.target.checked });
    toast({ title: e.target.checked ? 'You will receive alerts' : 'Alerts paused', text: e.target.checked ? 'Hospitals can reach you again.' : 'Turn this back on when you are free.' });
  });
  $('#logoutBtn').addEventListener('click', () => { LF.logout(); location.href = 'index.html'; });

  /* ---- Commitments ---- */
  function renderPledges() {
    const mine = LF.requests().filter((r) => r.status === 'open' && r.responders.some((p) => p.donorId === me.id));
    $('#stPledges').textContent = mine.length;
    $('#pledgeList').innerHTML = mine.length ? mine.map((r) => {
      const h = LF.hospital(r.hospitalId);
      const p = r.responders.find((x) => x.donorId === me.id);
      return '<div class="notif"><div class="ico" aria-hidden="true">📍</div><div><h4>' + esc(h.name) + ' (' + esc(r.bloodType) + ')</h4><p>' + esc(h.city) + ' · arriving: ' + esc(p.slot) + ' · hospital phone ' + esc(h.phone) + '</p></div></div>';
    }).join('') : '<p class="muted">No active commitments. Browse <a href="requests.html">live requests</a> to help someone today.</p>';
  }

  /* ---- Donation history + log form ---- */
  function renderHistory() {
    const list = LF.donations(me.id);
    $('#stDon').textContent = list.length;
    $('#stLives').textContent = list.length * 3;
    $('#histBox').innerHTML = list.length
      ? '<table><thead><tr><th>Date</th><th>Location</th><th>Units</th></tr></thead><tbody>' +
        list.map((d) => '<tr><td>' + esc(new Date(d.date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })) + '</td><td>' + esc(d.place) + '</td><td>' + esc(d.units) + '</td></tr>').join('') + '</tbody></table>'
      : '<p class="muted">No donations logged yet. After you donate, log it here to start your countdown and earn badges.</p>';
    return list.length;
  }

  $('#logHosp').innerHTML = LF.HOSPITALS.map((h) => '<option>' + esc(h.name) + '</option>').join('') + '<option>Other blood bank</option>';
  $('#logBtn').addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    $('#logDate').value = today;
    $('#logDate').max = today;
    openModal('logModal');
  });
  $('#logForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const date = $('#logDate').value;
    if (!date || new Date(date) > new Date()) { $('#logDate').closest('.field').classList.add('invalid'); $('#logDate').nextElementSibling.textContent = 'Choose a date that is not in the future.'; return; }
    $('#logDate').closest('.field').classList.remove('invalid');
    $('#logDate').nextElementSibling.textContent = '';
    LF.logDonation(me.id, { date: date, place: $('#logHosp').value, units: Number($('#logUnits').value) || 1 });
    closeModal('logModal');
    toast({ title: 'Donation saved', text: 'Thank you. Your next-donation countdown has started.' });
  });

  /* ---- Badges ---- */
  function renderBadges() {
    const n = LF.donations(me.id).length;
    const pledged = LF.requests().some((r) => r.responders.some((p) => p.donorId === me.id));
    const defs = [
      ['🩸', 'First drop', '1 donation', n >= 1],
      ['🔁', 'Regular', '3 donations', n >= 3],
      ['🦸', 'Hero', '5 donations', n >= 5],
      ['👑', 'Legend', '10 donations', n >= 10],
      ['🤝', 'First responder', 'Answer a request', pledged],
      ['🌍', 'Universal donor', 'Blood type O-', me.bloodType === 'O-']
    ];
    $('#badges').innerHTML = defs.map((b) => '<div class="badge ' + (b[3] ? 'earned' : '') + '"><span aria-hidden="true">' + b[0] + '</span><b>' + b[1] + '</b><small>' + b[2] + '</small></div>').join('');
  }

  /* ---- Master render (re-runs whenever data changes, also from other tabs) ---- */
  function renderAll() {
    me = LF.currentDonor();
    if (!me) { location.replace('register.html#login'); return; }
    renderProfile(); renderEligibility(); renderAlerts(); renderPledges(); renderHistory(); renderBadges();
  }
  window.addEventListener('lf:update', renderAll);
  renderAll();

  // Opened via the bell icon (dashboard.html#alerts)
  if (location.hash === '#alerts') setTimeout(() => $('#alerts').scrollIntoView({ behavior: 'smooth' }), 400);
})();
