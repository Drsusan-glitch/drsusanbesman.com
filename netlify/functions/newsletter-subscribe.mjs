// The REBUILD Letter sign-up. Adds a person to the Mailchimp audience ONLY when
// they asked for it: a newsletter form, or the optional box on the free guide
// form. Mailchimp then emails them a confirmation link (double opt-in): nobody
// is subscribed until they click it.
//
// Called by assets/signup.js at /api/subscribe (JSON), and directly by the
// newsletter forms when JavaScript is off (a normal form post, answered with a
// redirect). Guide downloads never depend on this function.
//
// The visitor is told the sign-up worked ONLY when Mailchimp answered with
// success: the person was added as "pending" (confirmation email sent), moved
// back to "pending" (re-subscribe, confirmation email sent), or is already
// subscribed or pending. Every other answer is shown as an error.
//
// Set these in Netlify (Project configuration > Environment variables,
// scope: Functions, all deploy contexts), then redeploy once:
//   MAILCHIMP_API_KEY        Mailchimp > Profile > Extras > API keys (mark as secret)
//   MAILCHIMP_SERVER_PREFIX  the "us1"-style part of your Mailchimp login address
//   MAILCHIMP_AUDIENCE_ID    Audience > Settings > Audience name and defaults > Audience ID
//
// What is sent to Mailchimp: email, first name, neutral tags (where on the site
// the sign-up happened and the consent wording version) and the sign-up time.
// Never phone numbers, health details, coaching or therapy requests or
// appointment information. Logs never contain names or email addresses.

import { createHash } from 'node:crypto';

export const CONSENT_VERSION = 'consent-2026-12-v2';
export const SOURCE_TAG = 'Website sign-up';
export const LETTER_TAG = 'The REBUILD Letter';

// Where on the site the sign-up happened. Neutral wording only: nothing about
// why someone visited, what they read or any health topic.
export const SOURCES = {
  newsletter: 'Source: Newsletter page',
  guide: 'Source: Free guide',
  home: 'Source: Home page',
  blog: 'Source: Blog page',
  article: 'Source: Blog article',
  method: 'Source: REBUILD Method page',
  about: 'Source: About page',
  footer: 'Source: Site footer',
  popup: 'Source: Pop-up',
};

const TIMEOUT_MS = 6000;
const MAX_BODY = 2000;
const RATE_LIMIT = 5;              // requests per address window, per server instance
const RATE_WINDOW_MS = 10 * 60 * 1000;
const hits = new Map();

const env = (key) => globalThis.Netlify?.env?.get(key) ?? process.env[key];

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

// Answer for a plain HTML form post (JavaScript off): send the visitor to a page.
const redirect = (status) =>
  new Response(null, {
    status: 303,
    headers: {
      Location: status === 'received' ? '/thank-you/?nl=confirm' : `/newsletter/?nl=${status}#join`,
      'Cache-Control': 'no-store',
    },
  });

export function validEmail(value) {
  return typeof value === 'string' && value.length <= 254 &&
    /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[A-Za-z]{2,}$/.test(value);
}

export function rateLimited(key, now = Date.now()) {
  const list = (hits.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now);
  hits.set(key, list);
  return list.length > RATE_LIMIT;
}
export function resetRateLimit() { hits.clear(); }

// Mailchimp's error text often repeats the address: never log it.
export function redact(text) {
  return String(text || '').replace(/[^\s"'<>(),;:]+@[^\s"'<>(),;:]+/g, '[email]').slice(0, 200);
}

// ISO 8601 without milliseconds, the form Mailchimp documents.
export function signupTime(date = new Date()) {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

// Turn a Mailchimp refusal into a short status the page can explain.
//   invalid      Mailchimp thinks the address is not real: ask for another
//   unavailable  our setup or Mailchimp itself: try again later
//   blocked      everything else Mailchimp won't do for this address
//                (permanently deleted, compliance hold, too many sign-ups)
export function classify(status, err = {}) {
  if ([401, 403, 404, 429].includes(status) || status >= 500) return 'unavailable';
  if (/fake|valid email|real email/i.test(String(err.detail || ''))) return 'invalid';
  return 'blocked';
}

async function readBody(req) {
  const text = await req.text();
  if (text.length > MAX_BODY) return null;
  const type = req.headers.get('content-type') || '';
  try {
    if (type.includes('application/json')) return JSON.parse(text);
    return Object.fromEntries(new URLSearchParams(text));
  } catch {
    return null;
  }
}

async function mailchimp(path, { method = 'GET', body } = {}) {
  const key = env('MAILCHIMP_API_KEY');
  const prefix = env('MAILCHIMP_SERVER_PREFIX');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    return await fetch(`https://${prefix}.api.mailchimp.com/3.0${path}`, {
      method,
      headers: {
        Authorization: 'Basic ' + Buffer.from(`anystring:${key}`).toString('base64'),
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

// Log why Mailchimp said no (without the address), return the page status.
async function refusal(res, step, source) {
  const err = await res.json().catch(() => ({}));
  const fields = Array.isArray(err.errors) ? err.errors.map((e) => e.field).filter(Boolean).join(',') : '';
  const status = classify(res.status, err);
  console.error(
    `Newsletter sign-up: Mailchimp refused the ${step} (${res.status} ${redact(err.title)}): ` +
    `${redact(err.detail)}${fields ? ` [fields: ${redact(fields)}]` : ''} -> ${status} (source: ${source}).`
  );
  return status;
}

const CODES = { received: 200, invalid: 422, blocked: 422, unavailable: 502, not_configured: 503,
  no_consent: 400, rate_limited: 429 };

export default async (req) => {
  if (req.method !== 'POST') return json(405, { ok: false, status: 'method_not_allowed' });

  const isForm = !(req.headers.get('content-type') || '').includes('application/json');
  const answer = (status) => isForm
    ? redirect(status)
    : json(CODES[status] || 400, { ok: status === 'received', status });

  const data = await readBody(req);
  if (!data) return answer('invalid');

  // Honeypot: bots fill the hidden "company" field. Pretend success, do nothing.
  if (data.company) return answer('received');

  // Newsletter forms are the opt-in themselves; the guide form sends consent only
  // when its optional box is ticked.
  if (data.consent !== 'yes') return answer('no_consent');
  const email = String(data.email || '').trim().toLowerCase();
  if (!validEmail(email)) return answer('invalid');
  const first = String(data.first ?? data['first-name'] ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 50);
  const source = Object.hasOwn(SOURCES, data.source) ? data.source : 'newsletter';

  const ip = req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for') || 'unknown';
  if (rateLimited(ip)) return answer('rate_limited');

  if (!env('MAILCHIMP_API_KEY') || !env('MAILCHIMP_SERVER_PREFIX') || !env('MAILCHIMP_AUDIENCE_ID')) {
    console.error('Newsletter sign-up: Mailchimp is not configured (missing environment variables). Nothing was sent.');
    return answer('not_configured');
  }

  const list = encodeURIComponent(env('MAILCHIMP_AUDIENCE_ID'));
  const hash = createHash('md5').update(email).digest('hex');

  try {
    // 1. Already known?
    const existing = await mailchimp(`/lists/${list}/members/${hash}`);
    if (existing.ok) {
      const member = await existing.json().catch(() => ({}));
      if (member.status === 'subscribed' || member.status === 'pending') {
        // Never change them. Same answer as for a new person, so the form
        // can't be used to find out who is on the list.
        console.log(`Newsletter sign-up: existing contact (${member.status}); left unchanged (source: ${source}).`);
        return answer('received');
      }
      // Unsubscribed, cleaned, archived or transactional: they asked again on
      // the form, so Mailchimp emails a fresh confirmation link. They stay
      // unsubscribed unless they click it.
      const again = await mailchimp(`/lists/${list}/members/${hash}`, {
        method: 'PATCH',
        body: { status: 'pending' },
      });
      if (again.ok) {
        console.log(`Newsletter sign-up: was ${member.status}; re-confirmation email requested (source: ${source}).`);
        return answer('received');
      }
      return answer(await refusal(again, 're-subscribe', source));
    }
    if (existing.status !== 404) {
      console.error(`Newsletter sign-up: Mailchimp lookup failed (${existing.status}) (source: ${source}).`);
      return answer('unavailable');
    }

    // 2. New person: add as "pending" so Mailchimp sends the confirmation email.
    //    skip_merge_validation: a required field in the audience (such as an
    //    address) must not block a first-name-and-email sign-up.
    const created = await mailchimp(`/lists/${list}/members?skip_merge_validation=true`, {
      method: 'POST',
      body: {
        email_address: email,
        status: 'pending',
        merge_fields: first ? { FNAME: first } : {},
        timestamp_signup: signupTime(),
        tags: [SOURCE_TAG, LETTER_TAG, SOURCES[source], CONSENT_VERSION],
      },
    });
    if (created.ok) {
      console.log(`Newsletter sign-up: confirmation email requested (source: ${source}).`);
      return answer('received');
    }
    return answer(await refusal(created, 'new contact', source));
  } catch (e) {
    console.error(`Newsletter sign-up: Mailchimp unreachable (${e.name}) (source: ${source}).`);
    return answer('unavailable');
  }
};

export const config = { path: '/api/subscribe' };
