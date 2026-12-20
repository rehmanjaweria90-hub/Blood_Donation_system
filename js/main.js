/* ==========================================================================
   LifeFlow shared UI  (js/main.js)  — loaded on EVERY page after store.js
   Handles: navbar/footer injection, dark mode, page loader, scroll reveal,
   animated counters, parallax, accordions, modals, toasts and live alerts.
   ========================================================================== */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- small UI toolkit other scripts can use: LF.ui ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toastRoot() {
    let root = $('.toasts');
    if (!root) {
      root = document.createElement('div');
      root.className = 'toasts';
      root.setAttribute('aria-live', 'polite');
      document.body.appendChild(root);
    }
    return root;
  }

  /** toast({title, text, type:'ok'|'error'|'alert', link:{href,label}, ms}) */
  function toast(opts) {
    const el = document.createElement('div');
    el.className = 'toast ' + (opts.type || '');
    const icon = opts.type === 'error' ? '⚠️' : opts.type === 'alert' ? '🩸' : '✅';
    el.innerHTML = '<span aria-hidden="true">' + icon + '</span><div><b>' + esc(opts.title) + '</b>' +
      (opts.text ? '<small>' + esc(opts.text) + '</small>' : '') +
      (opts.link ? ' <a href="' + esc(opts.link.href) + '">' + esc(opts.link.label) + '</a>' : '') + '</div>';
    toastRoot().appendChild(el);
    setTimeout(() => { el.style.transition = 'opacity .4s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 400); }, opts.ms || 5200);
  }

  function openModal(id) {
    const m = document.getElementById(id);
    if (!m) return;
    m.hidden = false;
    m._returnFocus = document.activeElement;
    const first = $('input, select, button, textarea', m);
    if (first) first.focus();
  }
  function closeModal(id) {
    const m = typeof id === 'string' ? document.getElementById(id) : id;
    if (!m) return;
    m.hidden = true;
    if (m._returnFocus && m._returnFocus.focus) m._returnFocus.focus();
  }
  // Close modals with Esc, a click on the dark backdrop, or any [data-close] button.
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $$('.modal:not([hidden])').forEach(closeModal); });
  document.addEventListener('click', (e) => {
    if (e.target.classList && e.target.classList.contains('modal')) closeModal(e.target);
    const c = e.target.closest && e.target.closest('[data-close]');
    if (c) closeModal(c.closest('.modal'));
  });

  /** HTML for one blood request card (used on Home + Requests pages). */
  function requestCard(r, opts) {
    opts = opts || {};
    const h = LF.hospital(r.hospitalId);
    const have = Math.min(r.responders.length, r.units);
    const pct = Math.round((have / r.units) * 100);
    const me = LF.currentDonor();
    const pledged = me && r.responders.some((p) => p.donorId === me.id);
    let action = '';
    if (!opts.compact) {
      action = '<div class="req-actions">' + (pledged
        ? '<button class="btn btn-ghost" disabled>You are committed ✓</button>'
        : '<button class="btn btn-primary" data-pledge="' + esc(r.id) + '">I can donate</button>') + '</div>';
    }
    return '<article class="card req urgency-' + r.urgency + '" id="req-' + esc(r.id) + '">' +
      '<div class="req-type" aria-label="Blood type ' + esc(r.bloodType) + '">' + esc(r.bloodType) + '</div>' +
      '<div><div class="req-top"><h3>' + esc(h.name) + '</h3><span class="tag tag-' + r.urgency + '">' + LF.URGENCY_LABEL[r.urgency] + '</span></div>' +
      '<p class="muted">' + esc(h.city) + ' · posted ' + LF.timeAgo(r.createdAt) + '</p>' +
      (r.note ? '<p>' + esc(r.note) + '</p>' : '') +
      '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><span style="width:' + pct + '%"></span></div>' +
      '<small>' + have + ' of ' + r.units + ' donors committed</small></div>' + action + '</article>';
  }

  window.LF.ui = { $, $$, esc, toast, openModal, closeModal, requestCard };

  /* ---------- navbar + footer (injected so every page stays in sync) ---------- */
  function buildChrome() {
    const page = document.body.dataset.page || '';
    const donor = LF.currentDonor();
    const links = [
      ['index.html', 'Home', 'home'],
      ['requests.html', 'Live requests', 'requests'],
      ['learn.html', 'Learn', 'learn'],
      ['hospital.html', 'For hospitals', 'hospital']
    ];
    const linkHtml = links.map((l) => '<a href="' + l[0] + '"' + (l[2] === page ? ' aria-current="page"' : '') + '>' + l[1] + '</a>').join('');
    const unread = donor ? LF.unreadCount(donor.id) : 0;

    const header = document.createElement('div');
    header.className = 'nav-wrap';
    header.innerHTML =
      '<header class="nav">' +
      '<a class="brand" href="index.html"><img src="assets/logo.svg" alt="" width="28" height="28">LifeFlow</a>' +
      '<nav class="nav-links" id="navLinks" aria-label="Main">' + linkHtml + '</nav>' +
      '<div class="nav-actions">' +
      (donor ? '<a class="icon-btn" href="dashboard.html#alerts" id="bell" aria-label="Alerts">🔔<span class="dot" id="bellDot"' + (unread ? '' : ' hidden') + '>' + unread + '</span></a>' : '') +
      '<button class="icon-btn" id="themeBtn" aria-label="Toggle dark mode"></button>' +
      (donor ? '<a class="btn btn-primary btn-sm" href="dashboard.html">My dashboard</a>' : '<a class="btn btn-primary btn-sm" href="register.html">Become a donor</a>') +
      '<button class="icon-btn burger" id="burger" aria-label="Open menu" aria-expanded="false" aria-controls="navLinks">☰</button>' +
      '</div></header>';
    document.body.prepend(header);

    const footer = document.createElement('footer');
    footer.className = 'footer';
    footer.innerHTML =
      '<div class="container"><div class="grid">' +
      '<div><a class="brand" href="index.html"><img src="assets/logo.svg" alt="" width="28" height="28">LifeFlow</a>' +
      '<p>Connecting blood donors with hospitals in real time. Every drop counts.</p></div>' +
      '<div><h4>Explore</h4><ul><li><a href="requests.html">Live requests</a></li><li><a href="register.html">Become a donor</a></li><li><a href="learn.html">Learn &amp; eligibility</a></li></ul></div>' +
      '<div><h4>Partners</h4><ul><li><a href="hospital.html">Hospital portal</a></li><li><a href="learn.html#faq">FAQ</a></li></ul></div>' +
      '</div><div class="copy">© <span id="year"></span> LifeFlow. Demo project: sample hospitals and figures. In a real emergency call your local emergency number.</div></div>';
    document.body.appendChild(footer);
    $('#year').textContent = new Date().getFullYear();

    // Mobile menu
    const burger = $('#burger'), menu = $('#navLinks');
    burger.addEventListener('click', () => {
      const open = menu.classList.toggle('open');
      burger.setAttribute('aria-expanded', open);
      burger.textContent = open ? '✕' : '☰';
    });

    // Dark / light toggle
    const themeBtn = $('#themeBtn');
    const paint = () => { themeBtn.textContent = document.documentElement.dataset.theme === 'dark' ? '☀️' : '🌙'; };
    paint();
    themeBtn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('lifeflow:theme', JSON.stringify(next)); } catch (e) {}
      paint();
    });
  }

  /* ---------- page loader (beating drop) ---------- */
  function buildLoader() {
    const l = document.createElement('div');
    l.className = 'loader';
    l.innerHTML = '<img src="assets/logo.svg" alt="Loading" width="70" height="70">';
    document.body.prepend(l);
    const hide = () => { l.classList.add('done'); setTimeout(() => l.remove(), 600); };
    window.addEventListener('load', () => setTimeout(hide, 350));
    setTimeout(hide, 2500); // safety net if an image is slow
  }

  /* ---------- scroll reveal, counters, parallax ---------- */
  function animateCounter(el) {
    const target = Number(el.dataset.count) || 0;
    if (reduceMotion) { el.textContent = target.toLocaleString(); return; }
    const start = performance.now(), dur = 1600;
    (function tick(now) {
      const t = Math.min((now - start) / dur, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - t, 3))).toLocaleString();
      if (t < 1) requestAnimationFrame(tick);
    })(start);
  }

  // One observer reveals elements and starts counters when they scroll into view.
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      if (en.target.dataset.count) animateCounter(en.target);
      io.unobserve(en.target);
    });
  }, { threshold: 0.15 });

  function observeNew() {
    $$('.reveal:not(.in), [data-count]:not([data-seen])').forEach((el) => {
      if (el.dataset.count) el.dataset.seen = '1';
      io.observe(el);
    });
  }

  function initParallax() {
    const layers = $$('[data-parallax]');
    if (!layers.length || reduceMotion) return;
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        layers.forEach((el) => { el.style.transform = 'translateY(' + (y * Number(el.dataset.parallax)).toFixed(1) + 'px)'; });
        ticking = false;
      });
    }, { passive: true });
  }

  // Page scripts call this after they add new .reveal / [data-count] elements.
  LF.ui.refreshReveal = observeNew;

  /* ---------- accordions (FAQ) ---------- */
  function initAccordions() {
    document.addEventListener('click', (e) => {
      const q = e.target.closest('.acc-q');
      if (!q) return;
      q.setAttribute('aria-expanded', q.getAttribute('aria-expanded') !== 'true');
    });
  }

  /* ---------- live alerts: bell badge + toast + optional device notification ---------- */
  function initLiveAlerts() {
    const seen = new Set();
    const first = LF.currentDonor();
    if (first) LF.notifications(first.id).forEach((n) => seen.add(n.id)); // don't toast old alerts on page load

    function refresh() {
      const d = LF.currentDonor();
      if (!d) return;
      const dot = $('#bellDot');
      if (dot) { const c = LF.unreadCount(d.id); dot.textContent = c; dot.hidden = !c; }
      LF.notifications(d.id).forEach((n) => {
        if (seen.has(n.id)) return;
        seen.add(n.id);
        toast({ title: n.title, text: LF.hospital((LF.requests().find((r) => r.id === n.requestId) || {}).hospitalId).name + ' needs you.', type: 'alert', link: { href: 'requests.html#req-' + n.requestId, label: 'View request' }, ms: 8000 });
        if ('Notification' in window && Notification.permission === 'granted') {
          try { new Notification(n.title, { body: n.body, icon: 'assets/logo.svg' }); } catch (e) {}
        }
      });
    }
    window.addEventListener('lf:update', refresh);
    // Another browser tab (e.g. the hospital portal) changed data:
    window.addEventListener('storage', (e) => {
      if (e.key && e.key.indexOf('lifeflow:') === 0) window.dispatchEvent(new CustomEvent('lf:update'));
    });
  }

  /* ---------- boot ---------- */
  buildLoader();
  buildChrome();
  initAccordions();
  initLiveAlerts();
  observeNew();
  initParallax();
})();
