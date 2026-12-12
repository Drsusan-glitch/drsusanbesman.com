// Adds a person to the Mailchimp newsletter list ONLY when they ticked the
// newsletter box (or used a newsletter-only form). Mailchimp then emails them a
// confirmation link (double opt-in): nobody is subscribed until they click it.
//
// Called by assets/signup.js at /api/subscribe. Guide downloads never depend on
// this function: if it is not set up or Mailchimp is down, the visitor still
// gets the workbook.
//
// Set these in Netlify (Project configuration > Environment variables,
// scope: Functions), then redeploy once:
//   MAILCHIMP_API_KEY        Mailchimp > Profile > Extras > API keys (mark as secret)
//   MAILCHIMP_SERVER_PREFIX  the "us1"-style part of your Mailchimp login address
//   MAILCHIMP_AUDIENCE_ID    Audience > Settings > Audience name and defaults > Audience ID
//
// What is sent to Mailchimp: email, first name, a neutral source tag, a consent
// version tag and the sign-up time. Never phone numbers, health details,
// coaching requests or appointment information.
// Logs never contain names or email addresses.

import { createHash } from 'node:crypto';

export const CONSENT_VERSION = 'consent-2026-12-v1';
export const SOURCE_TAG = 'Website sign-up';
const ALLOWED_SOURCES = new Set(['guide', 'newsletter']);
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

export default async (req) => {
  if (req.method !== 'POST') return json(405, { ok: false, status: 'method_not_allowed' });

  const data = await readBody(req);
  if (!data) return json(400, { ok: false, status: 'invalid' });

  // Honeypot: bots fill the hidden "company" field. Pretend success, do nothing.
  if (data.company) return json(200, { ok: true, status: 'received' });

  if (data.consent !== 'yes') return json(400, { ok: false, status: 'no_consent' });
  const email = String(data.email || '').trim().toLowerCase();
  if (!validEmail(email)) return json(400, { ok: false, status: 'invalid' });
  const first = String(data.first || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 50);
  const source = ALLOWED_SOURCES.has(data.source) ? data.source : 'newsletter';

  const ip = req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for') || 'unknown';
  if (rateLimited(ip)) return json(429, { ok: false, status: 'rate_limited' });

  if (!env('MAILCHIMP_API_KEY') || !env('MAILCHIMP_SERVER_PREFIX') || !env('MAILCHIMP_AUDIENCE_ID')) {
    console.log('Newsletter opt-in received, but Mailchimp is not configured yet. Nothing was sent.');
    return json(200, { ok: false, status: 'not_configured' });
  }

  const list = encodeURIComponent(env('MAILCHIMP_AUDIENCE_ID'));
  const hash = createHash('md5').update(email).digest('hex');

  try {
    // 1. Already known? Never change an existing person's status: subscribed
    //    people stay subscribed, and anyone who unsubscribed stays unsubscribed.
    const existing = await mailchimp(`/lists/${list}/members/${hash}`);
    if (existing.ok) {
      const member = await existing.json();
      console.log(`Newsletter opt-in: existing contact (${member.status}); left unchanged.`);
      // Same answer as for a new person, so the form can't be used to find out who is on the list.
      return json(200, { ok: true, status: 'received' });
    }
    if (existing.status !== 404) {
      console.error(`Newsletter opt-in: Mailchimp lookup failed (${existing.status}).`);
      return json(502, { ok: false, status: 'unavailable' });
    }

    // 2. New person: add as "pending" so Mailchimp sends the confirmation email.
    const created = await mailchimp(`/lists/${list}/members`, {
      method: 'POST',
      body: {
        email_address: email,
        status: 'pending',
        merge_fields: first ? { FNAME: first } : {},
        timestamp_signup: new Date().toISOString(),
        tags: [SOURCE_TAG, CONSENT_VERSION],
      },
    });
    if (created.ok) {
      console.log(`Newsletter opt-in: confirmation requested (source: ${source}).`);
      return json(200, { ok: true, status: 'received' });
    }
    // Mailchimp refuses addresses that were permanently deleted or look fake.
    const err = await created.json().catch(() => ({}));
    console.error(`Newsletter opt-in: Mailchimp refused (${created.status} ${err.title || ''}).`);
    return json(200, { ok: true, status: 'received' });
  } catch (e) {
    console.error(`Newsletter opt-in: Mailchimp unreachable (${e.name}).`);
    return json(502, { ok: false, status: 'unavailable' });
  }
};

export const config = { path: '/api/subscribe' };
