// Tests for netlify/functions/newsletter-subscribe.mjs with a fake Mailchimp.
// No network calls are made and no real contacts are created.
// Run: node --test tests/
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import handler, { resetRateLimit, CONSENT_VERSION, SOURCE_TAG } from '../netlify/functions/newsletter-subscribe.mjs';

const KEYS = { MAILCHIMP_API_KEY: 'test-key-us1', MAILCHIMP_SERVER_PREFIX: 'us1', MAILCHIMP_AUDIENCE_ID: 'aud123' };
let calls, members, logs, outage;

function fakeMailchimp() {
  globalThis.fetch = async (url, opts = {}) => {
    calls.push({ url, method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : null });
    if (outage === 'throw') throw Object.assign(new Error('down'), { name: 'TypeError' });
    if (outage === '500') return new Response('{}', { status: 500 });
    const m = url.match(/\/members\/([a-f0-9]{32})$/);
    if (m && (opts.method || 'GET') === 'GET') {
      const member = members.get(m[1]);
      return member ? Response.json(member) : new Response('{}', { status: 404 });
    }
    if (url.endsWith('/members') && opts.method === 'POST') {
      const body = JSON.parse(opts.body);
      const { createHash } = await import('node:crypto');
      members.set(createHash('md5').update(body.email_address).digest('hex'), { status: body.status });
      return Response.json({ status: body.status });
    }
    return new Response('{}', { status: 400 });
  };
}

const post = (body, ip = '203.0.113.1') =>
  handler(new Request('https://example.test/api/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-nf-client-connection-ip': ip },
    body: JSON.stringify(body),
  }));
const read = async (res) => ({ code: res.status, ...(await res.json()) });
const optin = (email = 'new.person@example.com', extra = {}) =>
  ({ email, first: 'Jane', consent: 'yes', source: 'guide', company: '', ...extra });

beforeEach(() => {
  calls = []; members = new Map(); logs = []; outage = null;
  Object.assign(process.env, KEYS);
  resetRateLimit();
  fakeMailchimp();
  console.log = (...a) => logs.push(a.join(' '));
  console.error = (...a) => logs.push(a.join(' '));
});

test('no opt-in: refused, Mailchimp never called', async () => {
  const r = await read(await post({ email: 'a@example.com', first: 'A', consent: '', source: 'guide' }));
  assert.equal(r.code, 400); assert.equal(r.status, 'no_consent'); assert.equal(calls.length, 0);
});

test('opt-in, new address: added as pending (double opt-in) with neutral tags and timestamp', async () => {
  const r = await read(await post(optin()));
  assert.equal(r.code, 200); assert.equal(r.status, 'received');
  const create = calls.find((c) => c.method === 'POST');
  assert.equal(create.body.status, 'pending');
  assert.deepEqual(create.body.tags, [SOURCE_TAG, CONSENT_VERSION]);
  assert.ok(!Number.isNaN(Date.parse(create.body.timestamp_signup)));
  assert.deepEqual(create.body.merge_fields, { FNAME: 'Jane' });
  assert.deepEqual(Object.keys(create.body).sort(), ['email_address', 'merge_fields', 'status', 'tags', 'timestamp_signup']);
});

test('opt-in sends no phone number, SMS choice or other fields to Mailchimp', async () => {
  await post(optin('x@example.com', { phone: '5615550123', 'sms-consent': 'yes', focus: 'private' }));
  const sent = JSON.stringify(calls.map((c) => c.body));
  assert.ok(!sent.includes('5615550123')); assert.ok(!sent.includes('sms')); assert.ok(!sent.includes('private'));
});

test('existing subscribed address: left unchanged, same answer as new', async () => {
  await post(optin('sub@example.com'));
  calls = [];
  const r = await read(await post(optin('sub@example.com')));
  assert.equal(r.status, 'received'); assert.equal(calls.filter((c) => c.method !== 'GET').length, 0);
});

test('unsubscribed address: never re-added', async () => {
  const { createHash } = await import('node:crypto');
  members.set(createHash('md5').update('gone@example.com').digest('hex'), { status: 'unsubscribed' });
  const r = await read(await post(optin('Gone@Example.com')));
  assert.equal(r.status, 'received');
  assert.equal(calls.filter((c) => c.method !== 'GET').length, 0);
  assert.equal(members.get(createHash('md5').update('gone@example.com').digest('hex')).status, 'unsubscribed');
});

test('duplicate submissions create only one contact', async () => {
  await post(optin('dup@example.com')); await post(optin('dup@example.com')); await post(optin('dup@example.com'));
  assert.equal(calls.filter((c) => c.method === 'POST').length, 1);
});

test('missing credentials: no call, clear status, no crash', async () => {
  delete process.env.MAILCHIMP_API_KEY;
  const r = await read(await post(optin()));
  assert.equal(r.code, 200); assert.equal(r.status, 'not_configured'); assert.equal(calls.length, 0);
});

test('Mailchimp outage (network error) and server error are handled', async () => {
  outage = 'throw';
  assert.equal((await read(await post(optin('a1@example.com')))).status, 'unavailable');
  outage = '500';
  assert.equal((await read(await post(optin('a2@example.com')))).status, 'unavailable');
});

test('honeypot, bad email, wrong method and oversized body are rejected without calling Mailchimp', async () => {
  assert.equal((await read(await post(optin('bot@example.com', { company: 'Acme' })))).status, 'received');
  assert.equal((await read(await post(optin('not-an-email')))).status, 'invalid');
  const get = await handler(new Request('https://example.test/api/subscribe'));
  assert.equal(get.status, 405);
  const big = await handler(new Request('https://example.test/api/subscribe', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(optin('b@example.com', { first: 'x'.repeat(5000) })) }));
  assert.equal(big.status, 400);
  assert.equal(calls.length, 0);
});

test('rate limit: 6th request from the same address in 10 minutes is refused', async () => {
  for (let i = 0; i < 5; i++) assert.notEqual((await post(optin(`r${i}@example.com`), '198.51.100.7')).status, 429);
  assert.equal((await post(optin('r6@example.com'), '198.51.100.7')).status, 429);
});

test('logs never contain names or email addresses', async () => {
  await post(optin('private.person@example.com'));
  outage = 'throw'; await post(optin('other.person@example.com'));
  delete process.env.MAILCHIMP_API_KEY; await post(optin('third@example.com'));
  const all = logs.join('\n');
  assert.ok(logs.length >= 3);
  assert.ok(!/@|Jane|private\.person|other\.person|third/.test(all), all);
});
