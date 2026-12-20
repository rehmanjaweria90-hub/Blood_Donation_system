/* Register page: tabs, blood type picker, form validation, sign up + log in. */
(function () {
  'use strict';
  const { $, $$, toast } = LF.ui;

  // Already signed in? Go straight to the dashboard.
  if (LF.currentDonor()) { location.replace('dashboard.html'); return; }

  /* ---- Tabs (Sign up / Log in); #login in the URL opens the login tab ---- */
  const tabs = { signup: $('#tabSignup'), login: $('#tabLogin') };
  const panels = { signup: $('#panelSignup'), login: $('#panelLogin') };
  function showTab(name) {
    Object.keys(tabs).forEach((k) => {
      tabs[k].setAttribute('aria-selected', k === name);
      panels[k].hidden = k !== name;
    });
  }
  tabs.signup.addEventListener('click', () => showTab('signup'));
  tabs.login.addEventListener('click', () => showTab('login'));
  if (location.hash === '#login') showTab('login');

  /* ---- Blood type picker ---- */
  let bloodType = '';
  const picker = $('#signupTypes');
  picker.innerHTML = LF.BLOOD_TYPES.map((t) => '<button type="button" class="bt" aria-pressed="false" data-type="' + t + '">' + t + '</button>').join('');
  picker.addEventListener('click', (e) => {
    const b = e.target.closest('.bt');
    if (!b) return;
    bloodType = b.dataset.type;
    $$('.bt', picker).forEach((x) => x.setAttribute('aria-pressed', x === b));
    setError($('#typeField'), '');
  });

  /* ---- Validation helpers ---- */
  function setError(field, msg) {
    field.classList.toggle('invalid', !!msg);
    const out = $('.error', field);
    if (out) out.textContent = msg || '';
  }
  const fieldOf = (id) => $('#' + id).closest('.field');

  const rules = {
    name: (v) => (v.trim().length < 2 ? 'Enter your full name.' : ''),
    email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Enter a valid email address.'),
    phone: (v) => (v.replace(/\D/g, '').length >= 7 ? '' : 'Enter a phone number hospitals can call.'),
    password: (v) => (v.length >= 8 ? '' : 'Use at least 8 characters.'),
    city: (v) => (v.trim().length < 2 ? 'Enter your city.' : ''),
    dob: (v) => {
      if (!v) return 'Enter your date of birth.';
      const age = LF.ageFrom(v);
      if (age < LF.RULES.minAge) return 'You must be at least ' + LF.RULES.minAge + ' to donate.';
      if (age > LF.RULES.maxAge) return 'Donors must be ' + LF.RULES.maxAge + ' or younger.';
      return '';
    },
    weight: (v) => {
      if (!v) return 'Enter your weight in kg.';
      return Number(v) < LF.RULES.minWeight ? 'You must weigh at least ' + LF.RULES.minWeight + ' kg to donate.' : '';
    },
    lastDonation: (v) => (v && new Date(v) > new Date() ? 'Date cannot be in the future.' : '')
  };

  // Validate each field when the user leaves it.
  Object.keys(rules).forEach((id) => {
    const el = $('#' + id);
    el.addEventListener('blur', () => { setError(fieldOf(id), rules[id](el.value)); updateEligibility(); });
    el.addEventListener('input', () => { if (fieldOf(id).classList.contains('invalid')) setError(fieldOf(id), rules[id](el.value)); });
  });

  /* ---- Live eligibility hint under the form ---- */
  function updateEligibility() {
    const box = $('#eligNote');
    const dob = $('#dob').value, weight = $('#weight').value;
    if (!dob || !weight) { box.hidden = true; return; }
    const res = LF.eligibility({ dob: dob, weight: weight, lastDonation: $('#lastDonation').value });
    box.hidden = false;
    box.className = 'field full notice ' + (res.ok ? 'ok' : 'warn');
    box.textContent = res.ok ? 'Great, you meet the basic requirements to donate.' : res.reason + ' You can still create a profile and we will alert you when you are eligible.';
  }

  /* ---- Sign up ---- */
  $('#signupForm').addEventListener('submit', (e) => {
    e.preventDefault();
    let firstBad = null;
    let bad = false;

    Object.keys(rules).forEach((id) => {
      const msg = rules[id]($('#' + id).value);
      setError(fieldOf(id), msg);
      if (msg && !firstBad) firstBad = $('#' + id);
      if (msg) bad = true;
    });
    if (!bloodType) { setError($('#typeField'), 'Choose your blood type.'); bad = true; firstBad = firstBad || $('.bt', picker); }
    if (!$('#consent').checked) { setError(fieldOf('consent'), 'Please agree to continue.'); bad = true; firstBad = firstBad || $('#consent'); } else setError(fieldOf('consent'), '');
    if (bad) { if (firstBad) firstBad.focus(); return; }

    try {
      LF.register({
        name: $('#name').value.trim(), email: $('#email').value.trim(), phone: $('#phone').value.trim(),
        password: $('#password').value, bloodType: bloodType, city: $('#city').value.trim(),
        dob: $('#dob').value, weight: Number($('#weight').value), lastDonation: $('#lastDonation').value || ''
      });
      toast({ title: 'Welcome to LifeFlow', text: 'Your donor profile is ready.' });
      setTimeout(() => { location.href = 'dashboard.html'; }, 700);
    } catch (err) {
      setError(fieldOf('email'), err.message);
      $('#email').focus();
    }
  });

  /* ---- Log in ---- */
  $('#loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = $('#lEmail').value.trim(), pass = $('#lPass').value;
    setError(fieldOf('lEmail'), email ? '' : 'Enter your email.');
    setError(fieldOf('lPass'), pass ? '' : 'Enter your password.');
    if (!email || !pass) return;
    try {
      LF.login(email, pass);
      location.href = 'dashboard.html';
    } catch (err) {
      setError(fieldOf('lPass'), err.message);
    }
  });
})();
