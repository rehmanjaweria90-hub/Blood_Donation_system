/* ==========================================================================
   LifeFlow data layer  (js/store.js)
   --------------------------------------------------------------------------
   Everything the site "knows" lives in the browser's localStorage, so the
   project runs with ZERO backend and zero cost. Every other script talks to
   data ONLY through the global `LF` object defined here.

   To upgrade to a real database later (Supabase / Firebase), replace the
   read() / write() helpers and keep the rest of the functions the same.

   !! DEMO NOTE: passwords are only lightly scrambled below. Never ship real
   !! user passwords from the browser — use Supabase Auth / Firebase Auth.
   ========================================================================== */
window.LF = (function () {
  'use strict';

  const PREFIX = 'lifeflow:';
  const BLOOD_TYPES = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'];

  // Red-cell compatibility: key = donor type, value = recipient types they can give to.
  const DONATE_TO = {
    'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
    'O+': ['O+', 'A+', 'B+', 'AB+'],
    'A-': ['A-', 'A+', 'AB-', 'AB+'],
    'A+': ['A+', 'AB+'],
    'B-': ['B-', 'B+', 'AB-', 'AB+'],
    'B+': ['B+', 'AB+'],
    'AB-': ['AB-', 'AB+'],
    'AB+': ['AB+']
  };

  // Donation rules (change these to match your country's blood service).
  const RULES = { minAge: 18, maxAge: 65, minWeight: 50, daysBetween: 56 };

  // Partner hospitals (sample data). Demo access code for the hospital portal:
  const HOSPITAL_CODE = 'HOSPITAL2026';
  const HOSPITALS = [
    { id: 'h1', name: 'Lifeline General Hospital', city: 'Northgate', phone: '(555) 010-0101' },
    { id: 'h2', name: 'St. Aurelia Medical Center', city: 'Riverside', phone: '(555) 010-0102' },
    { id: 'h3', name: 'Crescent Children\'s Hospital', city: 'Eastfield', phone: '(555) 010-0103' },
    { id: 'h4', name: 'Unity Trauma Institute', city: 'Downtown', phone: '(555) 010-0104' },
    { id: 'h5', name: 'Harbor View Clinic', city: 'Bayside', phone: '(555) 010-0105' },
    { id: 'h6', name: 'Meridian Heart Centre', city: 'Westbrook', phone: '(555) 010-0106' }
  ];

  const NOTES = [
    'Emergency surgery in progress. Donors needed within hours.',
    'Road accident patient in the trauma unit.',
    'Scheduled operation tomorrow morning, units needed to prepare.',
    'Patient with severe anaemia needs urgent transfusion.',
    'Maternity ward needs blood after a complicated delivery.',
    'Regular transfusion patient (thalassemia) is due this week.'
  ];

  /* ---------- storage helpers ---------- */
  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }

  function write(key, value) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch (e) { /* storage full / blocked */ }
    // Tell every script on THIS page something changed (other tabs get the native "storage" event).
    window.dispatchEvent(new CustomEvent('lf:update', { detail: { key: key } }));
  }

  const uid = (p) => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  const minutesAgo = (m) => Date.now() - m * 60000;

  // Tiny non-secure hash, only so plain-text passwords aren't sitting in storage.
  function scramble(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return 'x' + (h >>> 0).toString(36);
  }

  /* ---------- first-run seed data ---------- */
  function seed() {
    if (read('seeded', false)) return;
    write('requests', [
      { id: 'r1', hospitalId: 'h4', bloodType: 'O-', units: 6, urgency: 'critical', note: NOTES[1], createdAt: minutesAgo(14), status: 'open', responders: [] },
      { id: 'r2', hospitalId: 'h1', bloodType: 'A+', units: 4, urgency: 'urgent', note: NOTES[3], createdAt: minutesAgo(55), status: 'open', responders: [] },
      { id: 'r3', hospitalId: 'h3', bloodType: 'B+', units: 3, urgency: 'urgent', note: NOTES[5], createdAt: minutesAgo(130), status: 'open', responders: [] },
      { id: 'r4', hospitalId: 'h2', bloodType: 'AB-', units: 2, urgency: 'critical', note: NOTES[0], createdAt: minutesAgo(200), status: 'open', responders: [] },
      { id: 'r5', hospitalId: 'h6', bloodType: 'O+', units: 5, urgency: 'normal', note: NOTES[2], createdAt: minutesAgo(380), status: 'open', responders: [] },
      { id: 'r6', hospitalId: 'h5', bloodType: 'A-', units: 2, urgency: 'normal', note: NOTES[4], createdAt: minutesAgo(600), status: 'open', responders: [] }
    ]);
    write('donors', []);
    write('notifications', []);
    write('donations', []);
    write('seeded', true);
  }

  /* ---------- helpers ---------- */
  const canDonateTo = (donorType, recipientType) => (DONATE_TO[donorType] || []).includes(recipientType);
  const canReceiveFrom = (recipientType) => BLOOD_TYPES.filter((t) => canDonateTo(t, recipientType));
  const hospital = (id) => HOSPITALS.find((h) => h.id === id) || { name: 'Partner hospital', city: '', phone: '' };

  function ageFrom(dob) {
    const d = new Date(dob);
    if (isNaN(d)) return 0;
    const now = new Date();
    let age = now.getFullYear() - d.getFullYear();
    if (now < new Date(now.getFullYear(), d.getMonth(), d.getDate())) age--;
    return age;
  }

  function timeAgo(ts) {
    const m = Math.round((Date.now() - ts) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60);
    if (h < 24) return h + ' hr ago';
    return Math.round(h / 24) + ' day' + (Math.round(h / 24) > 1 ? 's' : '') + ' ago';
  }

  /** Is this donor allowed to give blood right now? */
  function eligibility(d) {
    const age = ageFrom(d.dob);
    if (age < RULES.minAge || age > RULES.maxAge) {
      return { ok: false, daysLeft: null, progress: 0, reason: 'Donors must be between ' + RULES.minAge + ' and ' + RULES.maxAge + ' years old.' };
    }
    if (Number(d.weight) < RULES.minWeight) {
      return { ok: false, daysLeft: null, progress: 0, reason: 'Donors must weigh at least ' + RULES.minWeight + ' kg.' };
    }
    if (d.lastDonation) {
      const days = Math.floor((Date.now() - new Date(d.lastDonation).getTime()) / 864e5);
      if (days < RULES.daysBetween) {
        return { ok: false, daysLeft: RULES.daysBetween - days, progress: days / RULES.daysBetween, reason: 'You can donate again in ' + (RULES.daysBetween - days) + ' days.' };
      }
    }
    return { ok: true, daysLeft: 0, progress: 1, reason: 'You are ready to donate.' };
  }

  /* ---------- donors & session ---------- */
  const donors = () => read('donors', []);
  const getDonor = (id) => donors().find((d) => d.id === id) || null;

  function currentDonor() {
    const s = read('session', null);
    return s ? getDonor(s.donorId) : null;
  }

  function register(data) {
    const list = donors();
    if (list.some((d) => d.email.toLowerCase() === data.email.toLowerCase())) {
      throw new Error('An account with this email already exists. Try logging in.');
    }
    const donor = Object.assign({}, data, { id: uid('d_'), password: scramble(data.password), createdAt: Date.now(), available: true });
    list.push(donor);
    write('donors', list);
    write('session', { donorId: donor.id });
    return donor;
  }

  function login(email, password) {
    const d = donors().find((x) => x.email.toLowerCase() === email.toLowerCase() && x.password === scramble(password));
    if (!d) throw new Error('Email or password is incorrect.');
    write('session', { donorId: d.id });
    return d;
  }

  const logout = () => write('session', null);

  function updateDonor(id, patch) {
    const list = donors().map((d) => (d.id === id ? Object.assign({}, d, patch) : d));
    write('donors', list);
  }

  /* ---------- requests ---------- */
  const requests = () => read('requests', []);
  const openRequests = () => requests().filter((r) => r.status === 'open');
  const URGENCY_RANK = { critical: 0, urgent: 1, normal: 2 };
  const URGENCY_LABEL = { critical: 'Critical', urgent: 'Urgent', normal: 'Planned' };

  /** Create a request AND alert every matching, available, eligible donor. */
  function addRequest(data) {
    const req = Object.assign({ id: uid('r_'), createdAt: Date.now(), status: 'open', responders: [] }, data);
    write('requests', [req].concat(requests()));
    const count = notifyMatching(req);
    return { request: req, count: count };
  }

  function updateRequest(id, patch) {
    write('requests', requests().map((r) => (r.id === id ? Object.assign({}, r, patch) : r)));
  }

  function countMatching(bloodType) {
    return donors().filter((d) => d.available && canDonateTo(d.bloodType, bloodType) && eligibility(d).ok).length;
  }

  function notifyMatching(req) {
    const h = hospital(req.hospitalId);
    const targets = donors().filter((d) => d.available && canDonateTo(d.bloodType, req.bloodType) && eligibility(d).ok);
    const all = notificationsAll();
    targets.forEach((d) => {
      all.unshift({
        id: uid('n_'), donorId: d.id, requestId: req.id, read: false, createdAt: Date.now(), level: req.urgency,
        title: URGENCY_LABEL[req.urgency] + ': ' + req.bloodType + ' blood needed',
        body: h.name + ' needs ' + req.units + ' unit' + (req.units > 1 ? 's' : '') + '. Your ' + d.bloodType + ' blood can help. ' + (req.note || '')
      });
    });
    write('notifications', all);
    return targets.length;
  }

  /** A donor promises to come in. Returns false if they already did. */
  function pledge(requestId, donor, slot) {
    const r = requests().find((x) => x.id === requestId);
    if (!r || r.responders.some((p) => p.donorId === donor.id)) return false;
    r.responders.push({ donorId: donor.id, name: donor.name, phone: donor.phone, bloodType: donor.bloodType, slot: slot, at: Date.now() });
    updateRequest(requestId, { responders: r.responders });
    return true;
  }

  /** Demo helper: pretend a hospital just posted an emergency that THIS donor can help with. */
  function simulateEmergency(donor) {
    const h = HOSPITALS[Math.floor(Math.random() * HOSPITALS.length)];
    const types = DONATE_TO[donor.bloodType];
    const type = types[Math.floor(Math.random() * types.length)];
    return addRequest({
      hospitalId: h.id, bloodType: type, units: 2 + Math.floor(Math.random() * 4), urgency: 'critical',
      note: NOTES[Math.floor(Math.random() * NOTES.length)]
    });
  }

  /* ---------- notifications ---------- */
  const notificationsAll = () => read('notifications', []);
  const notifications = (donorId) => notificationsAll().filter((n) => n.donorId === donorId);
  const unreadCount = (donorId) => notifications(donorId).filter((n) => !n.read).length;
  function markAllRead(donorId) {
    write('notifications', notificationsAll().map((n) => (n.donorId === donorId ? Object.assign({}, n, { read: true }) : n)));
  }
  function markRead(id) {
    write('notifications', notificationsAll().map((n) => (n.id === id ? Object.assign({}, n, { read: true }) : n)));
  }

  /* ---------- donations ---------- */
  const donations = (donorId) => read('donations', []).filter((x) => x.donorId === donorId).sort((a, b) => new Date(b.date) - new Date(a.date));
  function logDonation(donorId, entry) {
    const all = read('donations', []);
    all.push(Object.assign({ id: uid('o_'), donorId: donorId }, entry));
    write('donations', all);
    const newest = donations(donorId)[0];
    updateDonor(donorId, { lastDonation: newest.date });
  }

  /* ---------- community stats (base numbers are SAMPLE figures for the demo) ---------- */
  function stats() {
    const closed = requests().filter((r) => r.status === 'closed').length;
    return {
      donors: 12480 + donors().length,
      lives: 31900 * 3 + read('donations', []).length * 3,
      hospitals: HOSPITALS.length,
      fulfilled: 8214 + closed
    };
  }

  seed();

  return {
    BLOOD_TYPES, DONATE_TO, RULES, HOSPITALS, HOSPITAL_CODE, URGENCY_RANK, URGENCY_LABEL,
    read, write, hospital, canDonateTo, canReceiveFrom, ageFrom, timeAgo, eligibility,
    donors, getDonor, currentDonor, register, login, logout, updateDonor,
    requests, openRequests, addRequest, updateRequest, countMatching, pledge, simulateEmergency,
    notifications, unreadCount, markAllRead, markRead,
    donations, logDonation, stats
  };
})();
