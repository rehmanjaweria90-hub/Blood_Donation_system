/* Learn page: compatibility matrix, eligibility checker, myth/fact flip cards. */
(function () {
  'use strict';
  const { $, $$, esc, refreshReveal } = LF.ui;

  /* ---- 1. Compatibility matrix (rows = donors, columns = patients) ---- */
  const types = LF.BLOOD_TYPES;
  const table = $('#matrix');
  table.innerHTML =
    '<thead><tr><th scope="col">Donor ↓ / Patient →</th>' + types.map((t) => '<th scope="col">' + t + '</th>').join('') + '</tr></thead>' +
    '<tbody>' + types.map((d) =>
      '<tr data-type="' + d + '" tabindex="0"><th scope="row">' + d + '</th>' +
      types.map((r) => LF.canDonateTo(d, r) ? '<td class="yes" aria-label="' + d + ' can donate to ' + r + '">✓</td>' : '<td class="no" aria-label="' + d + ' cannot donate to ' + r + '">–</td>').join('') + '</tr>').join('') +
    '</tbody>';

  function pick(row) {
    $$('#matrix tr.hl').forEach((r) => r.classList.remove('hl'));
    row.classList.add('hl');
    const t = row.dataset.type;
    $('#matrixNote').innerHTML = '<b>' + t + '</b> donors can give red blood cells to: <b>' + LF.DONATE_TO[t].join(', ') + '</b>. They can receive from: <b>' + LF.canReceiveFrom(t).join(', ') + '</b>.';
  }
  table.addEventListener('click', (e) => { const r = e.target.closest('tbody tr'); if (r) pick(r); });
  table.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { const r = e.target.closest('tbody tr'); if (r) { e.preventDefault(); pick(r); } } });
  pick($('#matrix tbody tr[data-type="O-"]'));

  /* ---- 2. Eligibility checker ---- */
  $('#checker').addEventListener('submit', (e) => {
    e.preventDefault();
    const age = Number($('#cAge').value), weight = Number($('#cWeight').value), weeks = Number($('#cWeeks').value || 0);
    const well = $('#cWell').checked, ink = $('#cInk').checked;
    const box = $('#checkResult');
    const issues = [];

    if (!age || !weight) { box.hidden = false; box.className = 'result-box notice warn'; box.textContent = 'Please enter your age and weight first.'; return; }
    if (age < LF.RULES.minAge || age > LF.RULES.maxAge) issues.push('Donors are usually ' + LF.RULES.minAge + ' to ' + LF.RULES.maxAge + ' years old.');
    if (weight < LF.RULES.minWeight) issues.push('Donors need to weigh at least ' + LF.RULES.minWeight + ' kg.');
    if (weeks > 0 && weeks * 7 < LF.RULES.daysBetween) issues.push('Wait at least ' + LF.RULES.daysBetween / 7 + ' weeks between donations (' + Math.ceil((LF.RULES.daysBetween - weeks * 7) / 7) + ' more week(s)).');
    if (!well) issues.push('You should feel healthy and well on the day you donate.');
    if (ink) issues.push('Many blood services ask you to wait about 4 months after a tattoo, piercing or surgery.');

    box.hidden = false;
    if (!issues.length) {
      box.className = 'result-box notice ok';
      box.innerHTML = '<b>Good news, you may be able to donate today.</b> <a href="register.html">Create your donor profile</a> or see <a href="requests.html">live requests</a>.';
    } else {
      box.className = 'result-box notice warn';
      box.innerHTML = '<b>You may need to wait:</b><ul style="margin:.4rem 0 0;padding-left:1.1rem">' + issues.map((i) => '<li>' + esc(i) + '</li>').join('') + '</ul>';
    }
  });

  /* ---- 3. Myth vs fact flip cards ---- */
  const myths = [
    ['Myth: Donating makes you weak', 'Fact: Most people feel normal after a short rest. Drink fluids and skip heavy exercise for the day.'],
    ['Myth: Only some blood types are needed', 'Fact: Every type is needed. O- is vital in emergencies, and A and B patients rely on matching donors.'],
    ['Myth: You can catch a disease from donating', 'Fact: A new sterile needle and kit are used for every donor and then thrown away.'],
    ['Myth: Vegetarians cannot donate', 'Fact: Diet does not matter as long as your haemoglobin is in the healthy range.'],
    ['Myth: One donation is not enough to matter', 'Fact: A single donation can be separated into components that help up to three patients.'],
    ['Myth: Donating takes all day', 'Fact: The donation takes about ten minutes. The whole visit is usually under an hour.']
  ];
  $('#myths').innerHTML = myths.map((m, i) =>
    '<button type="button" class="flip reveal" style="--d:' + (i % 3) * 0.08 + 's" aria-label="' + esc(m[0] + '. ' + m[1]) + '">' +
    '<span class="flip-in"><span class="face front"><strong class="ft">' + esc(m[0]) + '</strong><small class="muted">Tap to reveal the fact</small></span>' +
    '<span class="face back"><b>' + esc(m[1]) + '</b></span></span></button>').join('');
  $('#myths').addEventListener('click', (e) => { const f = e.target.closest('.flip'); if (f) f.classList.toggle('on'); });

  refreshReveal(); // animate the newly added cards when they scroll into view
})();
