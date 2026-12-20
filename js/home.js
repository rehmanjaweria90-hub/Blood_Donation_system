/* Home page: blood type picker, live stats, urgent request preview. */
(function () {
  'use strict';
  const { $, esc, requestCard } = LF.ui;

  /* ---- 1. Hero blood type picker ---- */
  const grid = $('#heroTypes');
  const result = $('#pickResult');
  const dropText = $('#dropType');

  grid.innerHTML = LF.BLOOD_TYPES.map((t) =>
    '<button type="button" class="bt" aria-pressed="' + (t === 'O+') + '" data-type="' + t + '">' + t + '</button>').join('');

  function chips(list) {
    return '<div class="chips">' + list.map((t, i) => '<span class="chip" style="animation-delay:' + i * 40 + 'ms">' + esc(t) + '</span>').join('') + '</div>';
  }

  function select(type) {
    grid.querySelectorAll('.bt').forEach((b) => b.setAttribute('aria-pressed', b.dataset.type === type));
    dropText.textContent = type;
    const give = LF.DONATE_TO[type];
    const get = LF.canReceiveFrom(type);
    let fact = '';
    if (type === 'O-') fact = 'You are the universal donor. Hospitals ask for you in emergencies.';
    if (type === 'AB+') fact = 'You are the universal recipient and can receive from every type.';
    result.innerHTML =
      '<b>You can donate to</b>' + chips(give) +
      '<b>You can receive from</b>' + chips(get) +
      (fact ? '<p style="margin-top:.8rem;color:rgba(255,255,255,.8)">' + fact + '</p>' : '');
  }
  grid.addEventListener('click', (e) => {
    const b = e.target.closest('.bt');
    if (b) select(b.dataset.type);
  });
  select('O+');

  /* ---- 2. Stats (counters animate when scrolled into view) ---- */
  const s = LF.stats();
  $('#sDonors').dataset.count = s.donors;
  $('#sLives').dataset.count = s.lives;
  $('#sHosp').dataset.count = s.hospitals;
  $('#sFul').dataset.count = s.fulfilled;

  /* ---- 3. Most urgent open requests ---- */
  const box = $('#homeRequests');
  function renderRequests() {
    const list = LF.openRequests()
      .sort((a, b) => LF.URGENCY_RANK[a.urgency] - LF.URGENCY_RANK[b.urgency] || b.createdAt - a.createdAt)
      .slice(0, 3);
    box.innerHTML = list.length
      ? list.map((r) => requestCard(r, { compact: true })).join('')
      : '<div class="empty"><div class="big">🎉</div><p>No open requests right now. Thank you for being ready.</p></div>';
  }
  renderRequests();
  window.addEventListener('lf:update', renderRequests);
})();
