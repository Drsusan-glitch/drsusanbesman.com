/* ==========================================================================
   insurance.js — "Check your insurance" for drsusanbesman.com

   1. The list of in-network plans and EAPs. Keep it the same as the list
      on book/index.html ("Insurance plans I accept").
   2. A small checker: any element with  data-inscheck  becomes a box where
      visitors type their plan and get an answer right away.
   3. window.SBInsurance, which the chat assistant (chat.js) uses too.

   TO UPDATE YOUR PLANS: edit PLANS or EAPS below, and the list on the
   booking page. "keys" are the words people might type for that plan.
   ========================================================================== */
(function () {
  'use strict';

  var ALMA = 'https://secure.helloalma.com/providers/susan-albinder/';
  var PHONE = '(561) 445-4787';
  var TEL = 'tel:+15614454787';

  var PLANS = [
    { name: 'Aetna', keys: ['aetna'] },
    { name: 'AllSavers UHC', keys: ['allsavers', 'all savers'] },
    { name: 'Allied Benefit Systems – Aetna', keys: ['allied'] },
    { name: 'Allied Benefit Systems – Cigna', keys: ['allied'] },
    { name: 'Blue Cross Blue Shield of Massachusetts', keys: ['massachusetts', 'bcbs ma', 'bcbsma'] },
    { name: 'Carelon Behavioral Health', keys: ['carelon', 'beacon'] },
    { name: 'Centivo', keys: ['centivo'] },
    { name: 'Christian Brothers Services – Aetna', keys: ['christian brothers'] },
    { name: 'Cigna', keys: ['cigna'] },
    { name: 'EVHC – Aetna', keys: ['evhc'] },
    { name: 'EVHC – Cigna', keys: ['evhc'] },
    { name: 'Government Employees Health Association (GEHA)', keys: ['geha', 'government employees'] },
    { name: 'Health Scope – Aetna', keys: ['health scope', 'healthscope'] },
    { name: 'Luminare Health – Aetna', keys: ['luminare'] },
    { name: 'Luminare Health – Cigna', keys: ['luminare'] },
    { name: 'Meritain', keys: ['meritain'] },
    { name: 'NYC Employees PPO Plan', keys: ['nyc employees', 'new york city employees'] },
    { name: 'Nippon', keys: ['nippon'] },
    { name: 'Optum', keys: ['optum'] },
    { name: 'Oscar', keys: ['oscar'] },
    { name: 'Oxford Health Plans', keys: ['oxford'] },
    { name: 'Surest (formerly Bind)', keys: ['surest', 'bind'] },
    { name: 'Sutter Health Plan', keys: ['sutter'] },
    { name: 'Trustmark Small Business Benefits – Aetna', keys: ['trustmark'] },
    { name: 'UHC Student Resources', keys: ['student resources', 'uhc student'] },
    { name: 'UMR', keys: ['umr'] },
    { name: 'UnitedHealthcare', keys: ['unitedhealthcare', 'united healthcare', 'united health care', 'unitedhealth', 'united health', 'uhc', 'united'] },
    { name: 'UnitedHealthcare Global', keys: ['uhc global', 'unitedhealthcare global', 'united healthcare global'] },
    { name: 'UnitedHealthcare Shared Services', keys: ['shared services'] }
  ];
  var EAPS = [
    { name: 'Confide Enhanced EAP', keys: ['confide'] },
    { name: 'Optum Emotional Wellbeing Solutions (EWS) – Core EAP', keys: ['optum eap', 'optum ews', 'ews', 'emotional wellbeing', 'emotional well being'] },
    { name: 'Optum Emotional Wellbeing Solutions (EWS) – Premium EAP', keys: ['optum eap', 'optum ews', 'ews', 'emotional wellbeing', 'emotional well being'] },
    { name: 'Resources for Living EAP', keys: ['resources for living'] }
  ];
  var ALL = PLANS.concat(EAPS);
  // Blue Cross is in network only through Blue Cross Blue Shield of Massachusetts
  var BLUE = ['blue cross', 'bluecross', 'blue shield', 'bcbs', 'florida blue', 'anthem'];
  // Government plans aren't on the list
  var GOV = ['medicare', 'medicaid', 'tricare', 'champva'];

  function norm(s) {
    return ' ' + String(s || '').toLowerCase()
      .replace(/[‘’']/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim() + ' ';
  }
  function has(q, key) { return q.indexOf(norm(key)) !== -1; }
  function isEap(p) { return EAPS.indexOf(p) !== -1; }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  // The longest of a plan's words found in the text ('' if none)
  function matchedKey(p, q) {
    var best = '';
    p.keys.concat([p.name]).forEach(function (k) {
      var nk = norm(k);
      if (q.indexOf(nk) !== -1 && nk.length > best.length) best = nk;
    });
    return best;
  }

  /* lookup(text) -> { status, matches, eap, all }
     status: 'yes'   one or more listed plans or EAPs were found
             'blue'  a Blue Cross plan other than Massachusetts
             'gov'   Medicare, Medicaid or TRICARE
             'no'    nothing on the list matches
             'empty' nothing was typed */
  function lookup(text) {
    var q = norm(text);
    if (!q.trim()) return { status: 'empty', matches: [] };
    if (GOV.some(function (k) { return has(q, k); })) return { status: 'gov', matches: [] };
    var hits = ALL.filter(function (p) { return norm(p.name) === q; });
    if (!hits.length) {
      var found = ALL.map(function (p) { return { p: p, k: matchedKey(p, q) }; }).filter(function (x) { return x.k; });
      // "UHC Global" means that plan, not every UnitedHealthcare plan
      hits = found.filter(function (x) {
        return !found.some(function (y) { return y.k !== x.k && y.k.indexOf(x.k) !== -1; });
      }).map(function (x) { return x.p; });
    }
    if (hits.length) return { status: 'yes', matches: hits.map(function (p) { return p.name; }), eap: hits.every(isEap) };
    if (has(q, 'eap') || has(q, 'employee assistance')) {
      return { status: 'yes', matches: EAPS.map(function (p) { return p.name; }), eap: true, all: true };
    }
    if (BLUE.some(function (k) { return has(q, k); })) return { status: 'blue', matches: [] };
    return { status: 'no', matches: [] };
  }

  var BOOK = '<a class="btn" href="' + ALMA + '" target="_blank" rel="noopener">Schedule a Free Consultation<span class="sr-only"> (opens in a new tab)</span></a>';
  var CALL = '<a href="' + TEL + '">' + PHONE + '</a>';
  var PRIVATE = 'Private pay is $200 per individual session and $250 per couples or co-parenting session.';

  /* answer(text, opts) -> { status, html }: the reply, in Dr. Besman's voice.
     opts.compact: no booking button (the chat adds its own links)
     opts.name:    what to call the plan in a "not on my list" reply */
  function answer(text, opts) {
    opts = opts || {};
    var r = lookup(text);
    var allPlans = /\/book\/?$/.test(location.pathname) ? '' : ' <a href="/book/#insurance">See every plan I accept</a>.';
    var html;
    if (r.status === 'yes') {
      var head = r.all ? 'I accept these employee assistance programs (EAPs):'
        : r.matches.length === 1 ? '<b>Good news:</b> ' + esc(r.matches[0]) + ' is on my in-network list.'
        : '<b>Good news:</b> these are on my in-network list:';
      var list = r.matches.length > 1 ? '<ul>' + r.matches.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>' : '';
      var body = r.eap
        ? 'An EAP may cover a set number of counseling sessions. Check with your employer or HR for details.'
        : 'Billing is handled through Alma, and your copay depends on your plan. You can confirm your coverage on Alma when you book.';
      html = '<p>' + head + '</p>' + list + '<p>' + body + '</p>' + (opts.compact ? '' : '<p class="ic-cta">' + BOOK + '</p>');
    } else if (r.status === 'blue') {
      html = '<p>The Blue Cross plan on my list is <b>Blue Cross Blue Shield of Massachusetts</b>. If your card shows a different Blue Cross plan, such as Florida Blue, please call ' + CALL + ' and we’ll talk about options.</p><p>' + PRIVATE + '</p>';
    } else if (r.status === 'gov') {
      html = '<p>Medicare, Medicaid and TRICARE aren’t on my in-network list. Please call ' + CALL + ' and we’ll talk about options.</p><p>' + PRIVATE + '</p>';
    } else if (r.status === 'no') {
      var name = esc(String(opts.name || text).trim().slice(0, 60));
      html = '<p>I don’t see “' + name + '” on my in-network list. Please call ' + CALL + ' and we’ll talk about options.</p><p>' + PRIVATE + allPlans + '</p>';
    } else {
      html = '<p>Type the name on your insurance card, like Aetna, Cigna or UnitedHealthcare.</p>';
    }
    return { status: r.status, html: html };
  }

  window.SBInsurance = { lookup: lookup, answer: answer, plans: PLANS, eaps: EAPS };

  /* ---------- The checker box ---------- */
  var count = 0;
  function mount(box) {
    if (box.getAttribute('data-ready')) return;
    box.setAttribute('data-ready', '1');
    count += 1;
    var id = 'ic-q-' + count, lid = 'ic-l-' + count;
    box.innerHTML =
      '<form class="ic-form" novalidate>' +
        '<label for="' + id + '">Check your insurance</label>' +
        '<div class="ic-row"><input id="' + id + '" list="' + lid + '" autocomplete="off" enterkeyhint="go" placeholder="Type your plan, like Aetna or Cigna">' +
        '<button class="btn" type="submit">Check</button></div>' +
        '<datalist id="' + lid + '">' + ALL.map(function (p) { return '<option value="' + esc(p.name) + '">'; }).join('') + '</datalist>' +
      '</form>' +
      '<div class="ic-out" aria-live="polite"></div>';
    var form = box.querySelector('form'), input = box.querySelector('input'), out = box.querySelector('.ic-out');
    var show = function () {
      var a = answer(input.value);
      out.className = 'ic-out ic-' + a.status;
      out.innerHTML = a.html;
    };
    form.addEventListener('submit', function (e) { e.preventDefault(); show(); });
    // Picking a plan from the suggestions checks it right away
    input.addEventListener('change', function () {
      var v = norm(input.value);
      if (ALL.some(function (p) { return norm(p.name) === v; })) show();
    });
  }
  function init() { document.querySelectorAll('[data-inscheck]').forEach(mount); }
  if (document.readyState !== 'loading') init();
  else document.addEventListener('DOMContentLoaded', init);
})();
