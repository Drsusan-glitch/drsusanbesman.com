/* ==========================================================================
   signup.js — free workbook and newsletter forms.

   Workbook (form name "guide"):
     • Always saved to Netlify Forms, then the visitor goes straight to the
       download page. The workbook never depends on email marketing.
     • Only if the visitor ticks the optional newsletter box, the email and
       first name are also sent to /api/subscribe (a Netlify Function), which
       asks Mailchimp to email a confirmation link (double opt-in).
   Newsletter (form name "newsletter"):
     • The form itself is the opt-in, so it always goes to /api/subscribe too.

   Phone numbers and text-message choices stay in Netlify Forms only; they are
   never sent to Mailchimp. Nothing personal is put in a web address.
   If anything goes wrong (no JavaScript, slow network, Mailchimp down or not
   set up), the form falls back to a normal Netlify submission, so the visitor
   always reaches the next page.
   ========================================================================== */
(function () {
  'use strict';

  var TIMEOUT_MS = 5000;

  // US numbers only: returns "+1XXXXXXXXXX" or null
  function normalizePhone(raw) {
    var d = String(raw || '').replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    return d.length === 10 ? '+1' + d : null;
  }

  function sendToNetlify(form) {
    var body = new URLSearchParams(new FormData(form)).toString();
    return fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body
    });
  }

  // Newsletter opt-in only. Returns a short status word, never throws.
  function subscribe(fields) {
    return fetch('/api/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fields)
    }).then(function (r) {
      return r.json().then(function (d) { return (d && d.status) || 'error'; }, function () { return 'error'; });
    }, function () { return 'error'; });
  }

  function withTimeout(p, fallback) {
    return Promise.race([p, new Promise(function (r) { setTimeout(function () { r(fallback); }, TIMEOUT_MS); })]);
  }

  function wire(form) {
    var kind = form.getAttribute('name') === 'newsletter' ? 'newsletter' : 'guide';
    var phone = form.querySelector('[name="phone"]');
    var consent = form.querySelector('[name="sms-consent"]');
    var optin = form.querySelector('[name="newsletter-optin"]');
    var box = form.querySelector('.smsc');
    var err = form.querySelector('.ferr');
    var busy = false;

    function showError(msg, focusEl) {
      if (err) { err.textContent = msg; err.hidden = false; }
      if (focusEl) focusEl.focus();
      // site.js may already have switched the button to "Sending…": undo that
      setTimeout(function () {
        var b = form.querySelector('button[type="submit"]');
        if (b && b.disabled) { b.disabled = false; if (b.dataset.label) b.textContent = b.dataset.label; }
      }, 0);
    }
    function clearError() { if (err) { err.hidden = true; err.textContent = ''; } }

    // Show the text-message consent only once someone starts typing a number
    if (phone && box) {
      var sync = function () { box.classList.toggle('off', !phone.value.trim() && !(consent && consent.checked)); };
      sync();
      phone.addEventListener('input', function () { sync(); clearError(); });
      if (consent) consent.addEventListener('change', clearError);
    }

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

      // Bots that fill the hidden honeypot get the plain Netlify submission (Netlify filters them)
      var trap = form.querySelector('[name="company"]');
      if (trap && trap.value) return;
      if (!window.fetch || !window.Promise || !window.URLSearchParams) return; // very old browser: normal submit

      e.preventDefault();
      busy = true;
      var email = ((form.querySelector('[name="email"]') || {}).value || '').trim();
      var first = ((form.querySelector('[name="first-name"]') || {}).value || '').trim();
      var next = form.getAttribute('action') || '/';
      var wantsEmail = kind === 'newsletter' || !!(optin && optin.checked);

      var netlify = sendToNetlify(form).then(function (r) { return r.ok ? 'ok' : 'failed'; }, function () { return 'failed'; });
      var mail = wantsEmail
        ? withTimeout(subscribe({ email: email, first: first, consent: 'yes', source: kind, company: '' }), 'error')
        : Promise.resolve('none');

      Promise.all([withTimeout(netlify, 'ok'), mail]).then(function (r) {
        if (r[0] === 'failed') {
          // Netlify couldn't be reached by script: submit the form the normal way instead
          busy = false;
          HTMLFormElement.prototype.submit.call(form);
          return;
        }
        // Tell the next page only whether a confirmation email was requested.
        // "received": Mailchimp was asked to send a confirmation (or the person is already on the list).
        var nl = !wantsEmail ? 'no' : (r[1] === 'received' ? 'confirm' : 'later');
        window.location.href = next + (next.indexOf('?') < 0 ? '?' : '&') + 'nl=' + nl;
      });
    });
  }

  document.querySelectorAll('form[data-signup]').forEach(wire);
})();
