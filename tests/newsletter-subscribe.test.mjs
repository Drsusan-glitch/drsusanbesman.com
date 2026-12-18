// Tests for netlify/functions/newsletter-subscribe.mjs with a fake Mailchimp.
// No network calls are made and no real contacts are created.
// Run: node --test tests/
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import handler, {
  resetRateLimit, CONSENT_VERSION, SOURCE_TAG, LETTER_TAG, SOURCES, redact, signupTime, classify,
} from '../netlify/functions/newsletter-subscribe.mjs';

const KEYS = { MAILCHIMP_API_KEY: 'test-key-us1', MAILCHIMP_SERVER_PREFIX: 'us1', MAILCHIMP_AUDIENCE_ID: 'aud123' };
const md5 = (s) => createHash('md5').update(s).digest('hex');
let calls, members, logs, outage, refuse;

// refuse: a Mailchimp error body to return for the next write (POST or PATCH)
function fakeMailchimp() {
  globalThis.fetch = async (url, opts = {}) => {
    const method = opts.method || 'GET';
    calls.push({ url, method, body: opts.body ? JSON.parse(opts.body) : null });
    if (outage === 'throw') throw Object.assign(new Error('down'), { name: 'TypeError' });
    if (outage === '500') return new Response('{}', { status: 500 });
    if (outage === '401') return Response.json({ title: 'API Key Invalid' }, { status: 401 });
    if (method !== 'GET' && refuse) return Response.json(refuse.body, { status: refuse.status });
    const m = url.match(/\/members\/([a-f0-9]{32})$/);
    if (m && method === 'GET') {
      const member = members.get(m[1]);
      return member ? Response.json(member) : Response.json({ title: 'Resource Not Found' }, { status: 404 });
    }
    if (m && method === 'PATCH') {
      const body = JSON.parse(opts.body);
      members.set(m[1], { ...members.get(m[1]), status: body.status });
      return Response.json({ status: body.status });
    }
    if (/\/members(\?|$)/.test(url) && method === 'POST') {
      const body = JSON.parse(opts.body);
      members.set(md5(body.email_address), { status: body.status });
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
const formPost = (fields, ip = '203.0.113.9') =>
  handler(new Request('https://example.test/api/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'x-nf-client-connection-ip': ip },
    body: new URLSearchParams(fields).toString(),
  }));
const read = async (res) => ({ code: res.status, ...(await res.json()) });
const optin = (email = 'new.person@example.com', extra = {}) =>
  ({ email, first: 'Jane', consent: 'yes', source: 'guide', company: '', ...extra });
const writes = () => calls.filter((c) => c.method !== 'GET');

beforeEach(() => {
  calls = []; members = new Map(); logs = []; outage = null; refuse = null;
  Object.assign(process.env, KEYS);
  resetRateLimit();
  fakeMailchimp();
  console.log = (...a) => logs.push(a.join(' '));
  console.error = (...a) => logs.push(a.join(' '));
});

test('no opt-in: refused, Mailchimp never called', async () => {
  const r = await read(await post({ email: 'a@example.com', first: 'A', consent: '', source: 'guide' }));
  assert.equal(r.code, 400); assert.equal(r.status, 'no_consent'); assert.equal(r.ok, false); assert.equal(calls.length, 0);
});

test('opt-in, new address: added as pending (double opt-in) with neutral tags and timestamp', async () => {
  const r = await read(await post(optin()));
  assert.equal(r.code, 200); assert.equal(r.status, 'received'); assert.equal(r.ok, true);
  const create = calls.find((c) => c.method === 'POST');
  assert.match(create.url, /\/lists\/aud123\/members\?skip_merge_validation=true$/);
  assert.equal(create.body.status, 'pending');
  assert.deepEqual(create.body.tags, [SOURCE_TAG, LETTER_TAG, SOURCES.guide, CONSENT_VERSION]);
  assert.match(create.body.timestamp_signup, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  assert.deepEqual(create.body.merge_fields, { FNAME: 'Jane' });
  assert.deepEqual(Object.keys(create.body).sort(), ['email_address', 'merge_fields', 'status', 'tags', 'timestamp_signup']);
});

test('source tags are neutral and unknown sources fall back to the newsletter page', async () => {
  for (const label of Object.values(SOURCES)) {
    assert.match(label, /^Source: (Newsletter page|Free guide|Home page|Blog page|Blog article|REBUILD Method page|About page|Site footer|Pop-up)$/);
  }
  await post(optin('p@example.com', { source: 'popup' }));
  await post(optin('q@example.com', { source: 'anxiety-article' }));
  const tags = calls.filter((c) => c.method === 'POST').map((c) => c.body.tags[2]);
  assert.deepEqual(tags, [SOURCES.popup, SOURCES.newsletter]);
});

test('opt-in sends no phone number, SMS choice or other fields to Mailchimp', async () => {
  await post(optin('x@example.com', { phone: '5615550123', 'sms-consent': 'yes', focus: 'private', message: 'my therapy' }));
  const sent = JSON.stringify(calls.map((c) => c.body));
  assert.ok(!sent.includes('5615550123')); assert.ok(!sent.includes('sms'));
  assert.ok(!sent.includes('private')); assert.ok(!sent.includes('therapy'));
});

test('Mailchimp refuses a new contact: the visitor is NOT told it worked', async () => {
  refuse = { status: 400, body: { title: 'Invalid Resource', detail: 'jane+x@example.com looks fake or invalid, please enter a real email address.' } };
  const fake = await read(await post(optin('jane+x@example.com')));
  assert.equal(fake.ok, false); assert.equal(fake.status, 'invalid'); assert.equal(fake.code, 422);

  refuse = { status: 400, body: { title: 'Invalid Resource', detail: 'Your merge fields were invalid.', errors: [{ field: 'ADDRESS', message: 'Please enter a complete address' }] } };
  const fields = await read(await post(optin('k@example.com')));
  assert.equal(fields.ok, false); assert.equal(fields.status, 'blocked');

  refuse = { status: 400, body: { title: 'Forgotten Email Not Subscribed', detail: 'k2@example.com was permanently deleted and cannot be re-imported.' } };
  const gone = await read(await post(optin('k2@example.com')));
  assert.equal(gone.ok, false); assert.equal(gone.status, 'blocked');

  refuse = { status: 400, body: { title: 'Member In Compliance State', detail: 'k3@example.com is in a compliance state.' } };
  assert.equal((await read(await post(optin('k3@example.com')))).ok, false);

  const all = logs.join('\n');
  assert.match(all, /Mailchimp refused the new contact \(400 Invalid Resource\): \[email\] looks fake/);
  assert.match(all, /\[fields: ADDRESS\]/);
  assert.ok(!/@/.test(all), all);
});

test('existing subscribed or pending address: left unchanged, same answer as new', async () => {
  members.set(md5('sub@example.com'), { status: 'subscribed' });
  members.set(md5('wait@example.com'), { status: 'pending' });
  assert.equal((await read(await post(optin('sub@example.com')))).status, 'received');
  assert.equal((await read(await post(optin('wait@example.com')))).status, 'received');
  assert.equal(writes().length, 0);
});

test('unsubscribed address that signs up again: only a fresh confirmation email, never subscribed directly', async () => {
  members.set(md5('gone@example.com'), { status: 'unsubscribed' });
  const r = await read(await post(optin('Gone@Example.com')));
  assert.equal(r.status, 'received');
  assert.deepEqual(writes().map((c) => [c.method, c.body]), [['PATCH', { status: 'pending' }]]);
  assert.equal(members.get(md5('gone@example.com')).status, 'pending');
  assert.ok(!JSON.stringify(calls).includes('"subscribed"'));
});

test('re-subscribe refused by Mailchimp (compliance hold) is reported as an error', async () => {
  members.set(md5('held@example.com'), { status: 'unsubscribed' });
  refuse = { status: 400, body: { title: 'Member In Compliance State', detail: 'held@example.com is in a compliance state.' } };
  const r = await read(await post(optin('held@example.com')));
  assert.equal(r.ok, false); assert.equal(r.status, 'blocked');
});

test('duplicate submissions create only one contact', async () => {
  await post(optin('dup@example.com')); await post(optin('dup@example.com')); await post(optin('dup@example.com'));
  assert.equal(calls.filter((c) => c.method === 'POST').length, 1);
});

test('missing credentials: no call, error status (never success)', async () => {
  delete process.env.MAILCHIMP_API_KEY;
  const r = await read(await post(optin()));
  assert.equal(r.ok, false); assert.equal(r.status, 'not_configured'); assert.equal(calls.length, 0);
});

test('Mailchimp outage, server error and bad API key are reported as unavailable', async () => {
  outage = 'throw';
  assert.equal((await read(await post(optin('a1@example.com')))).status, 'unavailable');
  outage = '500';
  assert.equal((await read(await post(optin('a2@example.com')))).status, 'unavailable');
  outage = '401';
  const r = await read(await post(optin('a3@example.com')));
  assert.equal(r.status, 'unavailable'); assert.equal(r.ok, false);
});

test('honeypot, bad email, wrong method and oversized body are rejected without calling Mailchimp', async () => {
  assert.equal((await read(await post(optin('bot@example.com', { company: 'Acme' })))).status, 'received');
  assert.equal((await read(await post(optin('not-an-email')))).status, 'invalid');
  const get = await handler(new Request('https://example.test/api/subscribe'));
  assert.equal(get.status, 405);
  const big = await handler(new Request('https://example.test/api/subscribe', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(optin('b@example.com', { first: 'x'.repeat(5000) })) }));
  assert.equal(big.status, 422);
  assert.equal(calls.length, 0);
});

test('rate limit: 6th request from the same address in 10 minutes is refused', async () => {
  for (let i = 0; i < 5; i++) assert.notEqual((await post(optin(`r${i}@example.com`), '198.51.100.7')).status, 429);
  assert.equal((await post(optin('r6@example.com'), '198.51.100.7')).status, 429);
});

test('plain form post (JavaScript off): redirects to thank-you only on success', async () => {
  const ok = await formPost({ 'first-name': 'Jane', email: 'plain@example.com', consent: 'yes', source: 'footer', company: '' });
  assert.equal(ok.status, 303); assert.equal(ok.headers.get('location'), '/thank-you/?nl=confirm');
  assert.equal(calls.find((c) => c.method === 'POST').body.merge_fields.FNAME, 'Jane');
  assert.equal(calls.find((c) => c.method === 'POST').body.tags[2], SOURCES.footer);

  refuse = { status: 400, body: { title: 'Invalid Resource', detail: 'looks fake or invalid' } };
  const bad = await formPost({ email: 'plain2@example.com', consent: 'yes', source: 'footer' });
  assert.equal(bad.status, 303); assert.equal(bad.headers.get('location'), '/newsletter/?nl=invalid#join');

  const typo = await formPost({ email: 'nope', consent: 'yes' });
  assert.equal(typo.headers.get('location'), '/newsletter/?nl=invalid#join');
});

test('logs never contain names or email addresses', async () => {
  await post(optin('private.person@example.com'));
  refuse = { status: 400, body: { title: 'Invalid Resource', detail: 'private.two@example.com looks fake' } };
  await post(optin('private.two@example.com'));
  refuse = null; outage = 'throw'; await post(optin('other.person@example.com'));
  delete process.env.MAILCHIMP_API_KEY; await post(optin('third@example.com'));
  const all = logs.join('\n');
  assert.ok(logs.length >= 4);
  assert.ok(!/@|Jane|private\.|other\.person|third/.test(all), all);
});

test('helpers: redact, signupTime, classify', () => {
  assert.equal(redact('a.b+c@d.co is fake'), '[email] is fake');
  assert.equal(signupTime(new Date('2026-12-18T15:36:47.123Z')), '2026-12-18T15:36:47Z');
  assert.equal(classify(400, { detail: 'x looks fake or invalid' }), 'invalid');
  assert.equal(classify(400, { detail: 'Please provide a valid email address.' }), 'invalid');
  assert.equal(classify(400, { title: 'Member Exists' }), 'blocked');
  assert.equal(classify(404, {}), 'unavailable');
  assert.equal(classify(503, {}), 'unavailable');
});
