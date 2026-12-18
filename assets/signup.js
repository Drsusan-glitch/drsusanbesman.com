/* ==========================================================================
   signup.js — The REBUILD Letter, the free guide form, the pop-up and
   anonymous site counts.

   The REBUILD Letter (forms named "newsletter", anywhere on the site):
     • Sent to /api/subscribe (a Netlify Function), which asks Mailchimp to
       email a confirmation link (double opt-in).
     • The visitor sees "check your inbox" ONLY when Mailchimp accepted the
       request. Otherwise the form stays put and explains what went wrong.
     • Without JavaScript the form posts straight to /api/subscribe, which
       answers with the right page, so the same rule holds.
   Free guide (form named "guide"):
     • Always saved to Netlify Forms, then the visitor goes straight to the
       download page. The guide never depends on email marketing.
     • Only if the visitor ticks the optional box are the email and first name
       also sent to /api/subscribe.
   Phone numbers and text-message choices stay in Netlify Forms only; they are
   never sent to Mailchimp. Nothing personal is put in a web address.

   Anonymous counts (/api/event): page views, sign-ups, guide requests and
   clicks on the booking link or phone number, with the page, the referring
   website and any utm_ campaign labels. No names, email addresses, cookies,
   IP addresses or device fingerprints. Skipped when the browser sends Do Not
   Track or Global Privacy Control.
   ========================================================================== */
(function () {
  'use strict';

  var TIMEOUT_MS = 9000;
  var ERRORS = {
    invalid: 'Please check your email address. That one couldn’t be accepted.',
    blocked: 'We couldn’t add this email address. Please try a different one, or write to drsusan@drsusanbesman.com.',
    unavailable: 'Sign-up isn’t working right this minute. Please try again shortly.',
    not_configured: 'Sign-up isn’t working right this minute. Please try again shortly.',
    rate_limited: 'Too many tries in a short time. Please wait a few minutes and try again.',
    no_consent: 'Please try again.',
    error: 'We couldn’t reach the sign-up service. Please check your connection and try again.'
  };

  /* ---------- small helpers ---------- */
  function store(key, val) {
    try {
      if (val === undefined) return window.localStorage.getItem(key);
      if (val === null) window.localStorage.removeItem(key); else window.localStorage.setItem(key, val);
    } catch (e) { return null; }
  }
  function session(key, val) {
    try {
      if (val === undefined) return window.sessionStorage.getItem(key);
      window.sessionStorage.setItem(key, val);
    } catch (e) { return null; }
  }
  function withTimeout(p, fallback) {
    return Promise.race([p, new Promise(function (r) { setTimeout(function () { r(fallback); }, TIMEOUT_MS); })]);
  }
  // US numbers only: returns "+1XXXXXXXXXX" or null
  function normalizePhone(raw) {
    var d = String(raw || '').replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    return d.length === 10 ? '+1' + d : null;
  }

  /* ---------- anonymous counts ---------- */
  var noTrack = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1';
  var clean = function (v) { return String(v || '').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').slice(0, 40); };

  // Where this visit came from: remembered for the visit (this tab) only.
  var origin = (function () {
    var saved = session('rl-origin');
    if (saved) { try { return JSON.parse(saved); } catch (e) { /* ignore */ } }
    var q = new URLSearchParams(location.search);
    var ref = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { ref = ''; }
    if (ref === location.hostname) ref = '';
    var o = { r: clean(ref.replace(/^www\./, '')), u: clean(q.get('utm_source')), m: clean(q.get('utm_medium')), c: clean(q.get('utm_campaign')) };
    session('rl-origin', JSON.stringify(o));
    return o;
  })();

  function track(event, source) {
    if (noTrack || !navigator.sendBeacon) return;
    var data = { e: event, s: source || '', p: location.pathname, r: origin.r, u: origin.u, m: origin.m, c: origin.c };
    try { navigator.sendBeacon('/api/event', JSON.stringify(data)); } catch (e) { /* never block the page */ }
  }
  window.rebuildTrack = track;

  /* ---------- sign-up requests ---------- */
  // Returns a short status word, never throws.
  function subscribe(fields) {
    return fetch('/api/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fields)
    }).then(function (r) {
      return r.json().then(function (d) { return (d && d.status) || 'error'; }, function () { return 'error'; });
    }, function () { return 'error'; });
  }
  function sendToNetlify(form) {
    var body = new URLSearchParams(new FormData(form)).toString();
    return fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body
    });
  }
  function joined() {
    store('rl-joined', '1');
    closePopup(false);
  }

  function wire(form) {
    if (form.dataset.wired) return;
    form.dataset.wired = '1';
    var kind = form.getAttribute('name') === 'newsletter' ? 'newsletter' : 'guide';
    var phone = form.querySelector('[name="phone"]');
    var consent = form.querySelector('[name="sms-consent"]');
    var optin = form.querySelector('[name="newsletter-optin"]');
    var box = form.querySelector('.smsc');
    var err = form.querySelector('.ferr');
    var button = form.querySelector('button[type="submit"]');
    var srcInput = form.querySelector('[name="source"]');
    var source = (srcInput && srcInput.value) || (kind === 'guide' ? 'guide' : 'newsletter');
    var busy = false;

    function setButton(on) {
      if (!button) return;
      if (on) { button.dataset.label = button.dataset.label || button.textContent; button.disabled = true; button.textContent = 'Sending…'; }
      else { button.disabled = false; if (button.dataset.label) button.textContent = button.dataset.label; }
    }
    function showError(msg, focusEl) {
      if (err) { err.textContent = msg; err.hidden = false; }
      if (focusEl) focusEl.focus();
      // site.js may already have switched the button to "Sending…": undo that
      setTimeout(function () { setButton(false); }, 0);
    }
    function clearError() { if (err) { err.hidden = true; err.textContent = ''; } }

    // Show the text-message consent only once someone starts typing a number
    if (phone && box) {
      var sync = function () { box.classList.toggle('off', !phone.value.trim() && !(consent && consent.checked)); };
      sync();
      phone.addEventListener('input', function () { sync(); clearError(); });
      if (consent) consent.addEventListener('change', clearError);
    }
    form.addEventListener('input', function (e) { if (e.target && e.target.name === 'email') clearError(); });

    form.addEventListener('submit', function (e) {
      if (busy) { e.preventDefault(); return; }   // ignore double clicks
      var phoneVal = phone ? phone.value.trim() : '';
      var wantsSms = !!(consent && consent.checked);

      // Validate the optional text-message part
      if (phoneVal || wantsSms) {
        var sms = normalizePhone(phoneVal);
        if (!phoneVal) { e.preventDefault(); showError('Please add your mobile number, or uncheck the text message box.', phone); return; }
        if (!sms) { e.preventDefault(); showError('Please enter a 10-digit US mobile number, like (561) 555-0123.', phone); return; }
        if (!wantsSms) { e.preventDefault(); showError('To get texts, please check the box. Or clear the number to skip texts.', consent); return; }
      }
      clearError();

      // Bots that fill the hidden honeypot get the plain submission (filtered on the server)
      var trap = form.querySelector('[name="company"]');
      if (trap && trap.value) return;
      if (!window.fetch || !window.Promise || !window.URLSearchParams || !window.FormData) return; // very old browser: normal submit

      e.preventDefault();
      busy = true;
      setButton(true);
      var email = ((form.querySelector('[name="email"]') || {}).value || '').trim();
      var first = ((form.querySelector('[name="first-name"]') || {}).value || '').trim();
      var wantsEmail = kind === 'newsletter' || !!(optin && optin.checked);
      var request = { email: email, first: first, consent: 'yes', source: source, company: '' };

      if (kind === 'newsletter') {
        track('newsletter_submit', source);
        withTimeout(subscribe(request), 'error').then(function (status) {
          busy = false;
          if (status === 'received') {
            track('newsletter_ok', source);
            joined();
            window.location.href = '/thank-you/?nl=confirm';
            return;
          }
          track('newsletter_error', status);
          showError(ERRORS[status] || ERRORS.error, form.querySelector('[name="email"]'));
        });
        return;
      }

      // Free guide: the download never waits on Mailchimp's answer being good.
      track('guide_submit', 'guide');
      if (wantsEmail) track('newsletter_submit', 'guide');
      var next = form.getAttribute('action') || '/';
      var netlify = sendToNetlify(form).then(function (r) { return r.ok ? 'ok' : 'failed'; }, function () { return 'failed'; });
      var mail = wantsEmail ? withTimeout(subscribe(request), 'error') : Promise.resolve('none');

      Promise.all([withTimeout(netlify, 'ok'), mail]).then(function (r) {
        if (wantsEmail) {
          if (r[1] === 'received') { track('newsletter_ok', 'guide'); joined(); }
          else track('newsletter_error', r[1]);
        }
        if (r[0] === 'failed') {
          // Netlify couldn't be reached by script: submit the form the normal way instead
          busy = false;
          HTMLFormElement.prototype.submit.call(form);
          return;
        }
        // Tell the next page only whether a confirmation email was requested.
        var nl = !wantsEmail ? 'no' : (r[1] === 'received' ? 'confirm' : 'later');
        window.location.href = next + (next.indexOf('?') < 0 ? '?' : '&') + 'nl=' + nl;
      });
    });
  }

  /* ---------- the pop-up ----------
     A small, dismissible card (not a full-screen overlay). Shown at most once
     a week, never again for 30 days after "No thanks", never to anyone who
     joined, never on the guide, newsletter, booking, legal or thank-you pages,
     and only after the reader has spent real time on the page. */
  var pop = null;
  var POP_PAGES = /^\/(?:$|index\.html$|blog\/|about\/|rebuild-method\/)/;
  var DAY = 864e5;

  function closePopup(dismissed) {
    if (!pop) return;
    pop.classList.remove('in');
    document.body.classList.remove('rl-open');
    if (dismissed) { store('rl-pop-until', String(Date.now() + 30 * DAY)); track('popup_dismissed', 'popup'); }
    var el = pop; pop = null;
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 400);
  }

  function showPopup() {
    if (pop || store('rl-joined')) return;
    var a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;   // someone is typing: not now
    store('rl-pop-until', String(Date.now() + 7 * DAY));
    pop = document.createElement('aside');
    pop.className = 'rl-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-labelledby', 'rl-pop-h');
    pop.innerHTML =
      '<button type="button" class="rl-x" aria-label="Close">&times;</button>' +
      '<div class="rl-kicker">The REBUILD Letter</div>' +
      '<p class="rl-h" id="rl-pop-h">Your best chapter isn’t behind you. You’re still writing it.</p>' +
      '<p class="rl-p">A free weekly letter for women 45+ navigating divorce, midlife transitions and new beginnings, with Dr. Susan Besman, PhD, LMFT.</p>' +
      '<form class="nform rl-form" name="newsletter" method="POST" action="/api/subscribe" data-signup>' +
      '<input type="hidden" name="consent" value="yes"><input type="hidden" name="source" value="popup">' +
      '<p hidden><label>Company <input name="company" tabindex="-1" autocomplete="off"></label></p>' +
      '<label><span>First name</span><input name="first-name" autocomplete="given-name" placeholder="First name"></label>' +
      '<label><span>Email</span><input type="email" name="email" required autocomplete="email" placeholder="Email address"></label>' +
      '<button class="btn" type="submit">Send Me Weekly Inspiration</button>' +
      '<p class="ferr" role="alert" hidden></p></form>' +
      '<p class="rl-fine">You’ll confirm by email. Unsubscribe anytime. <a href="/privacy/">Privacy</a></p>' +
      '<button type="button" class="rl-no">No thanks</button>';
    document.body.appendChild(pop);
    wire(pop.querySelector('form'));
    pop.querySelector('.rl-x').addEventListener('click', function () { closePopup(true); });
    pop.querySelector('.rl-no').addEventListener('click', function () { closePopup(true); });
    document.addEventListener('keydown', function esc(e) {
      if (e.key === 'Escape' && pop) { closePopup(true); document.removeEventListener('keydown', esc); }
    });
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      if (pop) { pop.classList.add('in'); document.body.classList.add('rl-open'); }
    }); });
    track('popup_shown', 'popup');
  }

  function schedulePopup() {
    if (!POP_PAGES.test(location.pathname) || store('rl-joined')) return;
    if (Number(store('rl-pop-until') || 0) > Date.now()) return;
    if (/[?&]nl=/.test(location.search)) return;
    var start = Date.now(), ready = false, scrolled = false, fired = false;
    function letterInView() {   // a sign-up box is already on screen: no need to interrupt
      var els = document.querySelectorAll('.letter, .letter-mid, .foot-letter, form[name="guide"]');
      for (var i = 0; i < els.length; i++) {
        var r = els[i].getBoundingClientRect();
        if (r.bottom > 0 && r.top < window.innerHeight) return true;
      }
      return false;
    }
    function maybe() {
      if (fired || !ready || !scrolled || letterInView()) return;
      fired = true;
      window.removeEventListener('scroll', onScroll);
      showPopup();
    }
    function onScroll() {
      var doc = document.documentElement;
      var depth = (window.scrollY + window.innerHeight) / Math.max(doc.scrollHeight, 1);
      if (depth > 0.45) scrolled = true;
      maybe();
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    setTimeout(function () { ready = true; maybe(); }, 25000);       // at least 25 seconds of reading
    setTimeout(function () { if (!fired && Date.now() - start >= 60000) { scrolled = true; maybe(); } }, 60000);
  }

  /* ---------- start ---------- */
  document.querySelectorAll('form[data-signup]').forEach(wire);

  // Thank-you and error messages after a plain (no-JavaScript) form post
  var nl = /[?&]nl=([a-z_]+)/.exec(location.search);
  if (nl && location.pathname.indexOf('/newsletter/') === 0 && ERRORS[nl[1]]) {
    var f = document.querySelector('#join form[name="newsletter"] .ferr');
    if (f) { f.textContent = ERRORS[nl[1]]; f.hidden = false; }
  }
  if (nl && nl[1] === 'confirm') store('rl-joined', '1');

  track('pageview', '');
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (/calendar\.google\.com\/calendar\/appointments/.test(href)) track('consult_click', '');
    else if (/^tel:/.test(href)) track('call_click', '');
  });
  schedulePopup();
})();
