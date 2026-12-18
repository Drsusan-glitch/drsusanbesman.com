/* ==========================================================================
   next-step.js — "Find your next step" guide at drsusanbesman.com/start/

   A few multiple-choice questions point a visitor to the right place to
   begin: a free 15-minute call, a coaching request, a service page, the
   free workbook, or crisis help.

   Privacy: everything happens in the visitor's browser. Answers are never
   stored, sent anywhere, or put in a web address.

   To change wording or where a choice leads, edit TOPICS, STEPS or result()
   below. Without JavaScript, the page shows simple links instead.
   ========================================================================== */
(function () {
  'use strict';

  var box = document.getElementById('ns');
  if (!box) return;

  var BOOK = 'https://calendar.google.com/calendar/appointments/schedules/AcZssZ1EtlQBmJpS2s8lw8XtHh37Zzqsn5ilU_A1S8I5J6yT3A6fQ-6rTK8H1D7CsruJLR4GjS61avsA';
  var PHONE = '<a href="tel:+15614454787">(561) 445-4787</a>';
  var DIRECTORY = 'https://www.psychologytoday.com/us/therapists';
  var COACH_FORM = '/services/life-coaching/#request';

  var TOPICS = {
    divorce: { label: 'Divorce or separation', page: '/services/divorce-recovery-therapy/', name: 'divorce recovery therapy', guide: true },
    coparent: { label: 'Co-parenting after divorce', page: '/services/co-parenting-counseling/', name: 'co-parenting counseling', guide: true },
    midlife: { label: 'Midlife change or an empty nest', page: '/services/midlife-empty-nest-therapy/', name: 'midlife and empty nest therapy', guide: true },
    couple: { label: 'My relationship or marriage', page: '/services/couples-therapy/', name: 'couples counseling' },
    stress: { label: 'Stress or worry that’s hard to shake', page: '/services/anxiety-therapy/', name: 'therapy for anxiety' },
    teen: { label: 'My teenager', page: '/services/teen-therapy/', name: 'therapy for teens' },
    health: { label: 'Health, energy and daily habits', page: '/services/health-wellness-coaching/', name: 'health and wellness coaching' },
    other: { label: 'Something else, or I’m not sure', page: '/services/', name: 'all my services', guide: true }
  };

  var STEPS = {
    safe: {
      q: 'Before we start: are you in crisis, or thinking about harming yourself?',
      opts: [['no', 'No, I’m okay to continue'], ['yes', 'Yes, I need help right now']]
    },
    where: {
      q: 'Where will you be during our sessions?',
      hint: 'My therapy license covers clients who are located in Florida.',
      opts: [['fl', 'In Florida'], ['us', 'In another US state'], ['intl', 'Outside the US']]
    },
    topic: {
      q: 'What’s on your mind most right now?',
      hint: 'Choose the closest one. We can talk about everything else later.',
      opts: Object.keys(TOPICS).map(function (k) { return [k, TOPICS[k].label]; })
    },
    kind: {
      q: 'What kind of support sounds right to you?',
      opts: [
        ['therapy', 'Therapy: talking through what’s hard with a licensed therapist'],
        ['coaching', 'Coaching: goals, routines and accountability'],
        ['unsure', 'I’m not sure yet']
      ]
    },
    pay: {
      q: 'How would you like to pay for therapy?',
      opts: [
        ['ins', 'With insurance or an employee assistance program (EAP)'],
        ['self', 'Private pay'],
        ['unsure', 'I’m not sure yet']
      ]
    }
  };

  var answers = {};
  var history = [];   // step names shown so far, in order
  var current = 'safe';

  // Which step comes after this one, or null when it's time for a result
  function nextStep(step, a) {
    if (step === 'safe') return a.safe === 'yes' ? null : 'where';
    if (step === 'where') return 'topic';
    if (step === 'topic') {
      if (a.where !== 'fl') return null;
      return a.topic === 'teen' ? 'pay' : 'kind';   // no coaching for teens
    }
    if (step === 'kind') return a.kind === 'coaching' ? null : 'pay';
    return null;
  }

  // Rough number of questions on this path, for the progress bar
  function totalSteps(a) {
    if (a.safe === 'yes') return 1;
    if (a.where && a.where !== 'fl') return 3;
    if (a.topic === 'teen' || a.kind === 'coaching') return 4;
    return 5;
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  function bookBtn(label) {
    return '<a class="btn" href="' + BOOK + '" target="_blank" rel="noopener">' + (label || 'Schedule a free 15-minute call') +
      '<span class="sr-only"> (opens in a new tab)</span></a>';
  }

  function directoryLink(a, text) {
    if (a.where === 'us') {
      return '<a href="' + DIRECTORY + '" target="_blank" rel="noopener">' + text + '<span class="sr-only"> (opens in a new tab)</span></a>';
    }
    return text;
  }

  // Builds the recommendation for the visitor's answers
  function result(a) {
    var t = TOPICS[a.topic] || TOPICS.other;
    var read = '<p class="ns-read">You might like to read about <a href="' + t.page + '">' + esc(t.name) + '</a> first.</p>';
    var guide = t.guide
      ? '<p class="ns-alt">Not ready to talk yet? <a href="/guide/">Get my free guide and workbook</a>, <em>Rebuilding After Divorce</em>.</p>'
      : '';

    if (a.safe === 'yes') {
      return {
        cls: 'ns-crisis',
        h: 'Please reach out for help now',
        body: '<p>Call or text <b>988</b>, the Suicide &amp; Crisis Lifeline, to talk with someone right away, any time of day or night. ' +
          'If you’re in immediate danger, call <b>911</b> or go to the nearest emergency room.</p>' +
          '<div class="row"><a class="btn" href="tel:988">Call 988</a><a class="more" href="sms:988">Text 988</a><a class="more" href="tel:911">Call 911</a></div>' +
          '<p class="ns-alt">This website can’t provide emergency help, and messages here aren’t monitored. When you’re safe, I’m here to talk about next steps.</p>'
      };
    }

    // Outside Florida: coaching may be an option; therapy needs a local therapist
    if (a.where !== 'fl') {
      var findTherapist = a.where === 'us'
        ? directoryLink(a, 'Find a licensed therapist where you live')
        : 'Your doctor or local health service can suggest a licensed therapist where you live.';
      if (a.topic === 'teen') {
        return {
          h: 'Look for a therapist where your teen lives',
          body: '<p>My therapy services are only for people located in Florida, because my license covers clients in Florida, and I don’t offer coaching for teens. ' +
            'A licensed therapist near you is the best place to start.</p>' +
            (a.where === 'us'
              ? '<div class="row"><a class="btn" href="' + DIRECTORY + '" target="_blank" rel="noopener">Find a therapist near you<span class="sr-only"> (opens in a new tab)</span></a></div>'
              : '<p>' + findTherapist + '</p>') +
            '<p class="ns-alt">Want support for yourself as a parent? <a href="' + COACH_FORM + '">Ask about coaching</a>. Availability depends on your location and goals.</p>'
        };
      }
      var coachIntro = '<p>My therapy services are only for people located in Florida, because my license covers clients in Florida. ' +
        'Outside Florida, I offer coaching online by video. Availability depends on your location and goals.</p>' +
        '<p>Coaching focuses on your goals, routines and next steps. It’s educational, not therapy, and it’s private pay at $200 per session.</p>';
      if (a.topic === 'stress') {
        return {
          h: 'A therapist where you live may fit best',
          body: '<p>If stress or worry is affecting your sleep, work or daily life, therapy with a licensed therapist near you may fit better than coaching. ' +
            'My therapy services are only for people located in Florida, because my license covers clients in Florida.</p>' +
            (a.where === 'us'
              ? '<div class="row"><a class="btn" href="' + DIRECTORY + '" target="_blank" rel="noopener">Find a therapist near you<span class="sr-only"> (opens in a new tab)</span></a></div>'
              : '<p>' + findTherapist + '</p>') +
            '<p class="ns-alt">Looking for help with goals and routines instead? <a href="' + COACH_FORM + '">Ask about coaching</a>. Availability depends on your location and goals.</p>'
        };
      }
      return {
        h: 'Coaching online may be an option',
        body: coachIntro +
          (a.topic === 'couple' ? '<p>For couples therapy, look for a licensed therapist where you live. Coaching can help with your own goals and next steps.</p>' : '') +
          '<div class="row"><a class="btn" href="' + COACH_FORM + '">Ask about coaching</a><a class="more" href="/services/life-coaching/">How coaching works</a></div>' +
          '<p class="ns-alt">Looking for therapy instead? ' + findTherapist + (a.where === 'us' ? '.' : '') + '</p>' + guide
      };
    }

    // Florida, coaching
    if (a.kind === 'coaching') {
      if (a.topic === 'health') {
        return {
          h: 'Health &amp; wellness coaching may be a good fit',
          body: '<p>Wellness coaching works on the daily habits that help you feel steadier, such as sleep, movement, nutrition and stress. ' +
            'It’s a separate service from therapy and is billed separately.</p>' +
            '<div class="row">' + bookBtn() + '<a class="more" href="' + t.page + '">About wellness coaching</a></div>' +
            '<p class="small">Prefer to call? ' + PHONE + '.</p>'
        };
      }
      return {
        h: 'Coaching may be a good fit',
        body: '<p>Coaching focuses on your goals, routines and next steps. It’s educational, not therapy, and it’s private pay at $200 per session. ' +
          'Send a short request with your name, email and where you live, and I’ll reply by email.</p>' +
          '<div class="row"><a class="btn" href="' + COACH_FORM + '">Ask about coaching</a><a class="more" href="/services/life-coaching/">How coaching works</a></div>' +
          '<p class="ns-alt">Not sure whether you need therapy or coaching? A free 15-minute call can help you decide. <a href="' + BOOK + '" target="_blank" rel="noopener">Schedule a call<span class="sr-only"> (opens in a new tab)</span></a> or call ' + PHONE + '.</p>' + guide
      };
    }

    // Florida, therapy or not sure
    var pay = {
      ins: '<div><b>Insurance</b>I’m in network with many plans through Alma, including Aetna, Cigna, UnitedHealthcare, Optum, Oxford, UMR, Oscar, Meritain, Carelon and GEHA, plus several EAPs. <a href="/book/#insurance">See all plans</a>.</div>',
      self: '<div><b>Private pay</b>$200 per individual session; $250 per couples or co-parenting session.</div>',
      unsure: '<div><b>Paying</b>Use in-network insurance through Alma, or pay privately: $200 per individual session, $250 per couples or co-parenting session.</div>'
    }[a.pay] || '';
    var unsure = a.kind === 'unsure';
    return {
      h: 'Start with a free 15-minute call',
      body: '<p>' + (unsure
        ? 'A short phone call is the easiest way to decide what kind of support fits. We’ll talk about what’s going on and what you’d like to be different.'
        : 'In a short phone call, we’ll talk about what’s going on and whether we’re a good fit.') +
        ' There’s no cost and no pressure to commit.</p>' +
        '<div class="row">' + bookBtn() + '</div>' +
        '<p class="small">Pick any open time on my booking page. Prefer to call? ' + PHONE + '.</p>' +
        '<div class="facts">' + pay +
        '<div><b>Where</b>In person in Boca Raton, or by secure video anywhere in Florida.</div>' +
        '<div><b>Next</b>If we decide to work together, you’ll complete intake forms through my secure Alma portal.</div></div>' +
        read + guide
    };
  }

  function progress() {
    var done = history.length;
    var total = Math.max(totalSteps(answers), done + 1);
    return Math.round((done / total) * 100);
  }

  function render(focus) {
    var html;
    if (current) {
      var s = STEPS[current];
      html = '<div class="ns-bar" aria-hidden="true"><i style="width:' + progress() + '%"></i></div>' +
        '<p class="ns-count">Question ' + (history.length + 1) + '</p>' +
        '<h2 id="ns-q" tabindex="-1">' + s.q + '</h2>' +
        (s.hint ? '<p class="ns-hint">' + s.hint + '</p>' : '') +
        '<div class="ns-opts" role="group" aria-labelledby="ns-q">' +
        s.opts.map(function (o) {
          return '<button type="button" class="ns-opt" data-v="' + o[0] + '" aria-pressed="' + (answers[current] === o[0]) + '">' + esc(o[1]) + '</button>';
        }).join('') + '</div>' +
        (history.length ? '<div class="ns-nav"><button type="button" class="ns-link" data-act="back">← Back</button></div>' : '');
    } else {
      var r = result(answers);
      html = '<div class="ns-res ' + (r.cls || '') + '">' +
        '<div class="ns-bar" aria-hidden="true"><i style="width:100%"></i></div>' +
        '<p class="ns-count">' + (r.cls === 'ns-crisis' ? 'Help is available' : 'Your next step') + '</p>' +
        '<h2 id="ns-q" tabindex="-1">' + r.h + '</h2>' + r.body +
        '<div class="ns-nav"><button type="button" class="ns-link" data-act="back">← Back</button>' +
        '<button type="button" class="ns-link" data-act="restart">Start over</button></div></div>';
    }
    box.innerHTML = html;
    if (focus) {
      var h = document.getElementById('ns-q');
      if (h) h.focus({ preventScroll: true });
      var top = box.getBoundingClientRect().top;
      if (top < 80 || top > window.innerHeight * 0.6) {
        box.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      }
    }
  }

  box.addEventListener('click', function (e) {
    var opt = e.target.closest('.ns-opt');
    var act = e.target.closest('[data-act]');
    if (opt && current) {
      answers[current] = opt.getAttribute('data-v');
      // A changed answer can change the path, so forget later answers
      var keep = history.concat(current);
      Object.keys(answers).forEach(function (k) { if (keep.indexOf(k) < 0) delete answers[k]; });
      history.push(current);
      current = nextStep(current, answers);
      render(true);
    } else if (act && act.getAttribute('data-act') === 'back' && history.length) {
      current = history.pop();
      render(true);
    } else if (act && act.getAttribute('data-act') === 'restart') {
      answers = {}; history = []; current = 'safe';
      render(true);
    }
  });

  box.classList.add('on');
  render(false);
})();
