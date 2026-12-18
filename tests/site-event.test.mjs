// Tests for netlify/functions/site-event.mjs (anonymous counts).
// Run: node --test tests/
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import handler, { label, pagePath, resetRateLimit } from '../netlify/functions/site-event.mjs';

let logs;
const send = (body, headers = {}) =>
  handler(new Request('https://example.test/api/event', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain', 'user-agent': 'Mozilla/5.0', 'x-nf-client-connection-ip': '203.0.113.5', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }));

beforeEach(() => { logs = []; resetRateLimit(); console.log = (...a) => logs.push(a.join(' ')); });

test('a valid event becomes one anonymous log line', async () => {
  const r = await send({ e: 'newsletter_ok', s: 'article', p: '/blog/holidays-after-divorce/?x=1', r: 'instagram.com', u: 'instagram', m: 'social', c: 'Dec Launch!' });
  assert.equal(r.status, 204);
  assert.deepEqual(logs, ['REBUILD event: newsletter_ok source=article page=/blog/holidays-after-divorce/ ref=instagram.com utm=instagram|social|dec-launch']);
});

test('unknown events, odd paths and junk are refused and not logged', async () => {
  assert.equal((await send({ e: 'email', s: '', p: '/' })).status, 400);
  assert.equal((await send({ e: 'pageview', s: '', p: 'https://evil.test/' })).status, 400);
  assert.equal((await send('not json')).status, 400);
  assert.equal((await send({ e: 'pageview', p: '/', r: 'x'.repeat(700) })).status, 400);
  assert.equal(logs.length, 0);
});

test('anything that looks personal never reaches the log', async () => {
  await send({ e: 'pageview', s: 'jane@example.com', p: '/', r: 'mail.google.com', u: 'jane@example.com', c: 'Call me 561 555 0123' });
  const all = logs.join('\n');
  assert.ok(!all.includes('@'), all);
  assert.ok(!/jane|555/.test(all), all);
  assert.doesNotMatch(all, /source=/);   // unknown source dropped
});

test('bots and non-POST requests are ignored', async () => {
  assert.equal((await send({ e: 'pageview', p: '/' }, { 'user-agent': 'Googlebot/2.1' })).status, 204);
  assert.equal(logs.length, 0);
  assert.equal((await handler(new Request('https://example.test/api/event'))).status, 405);
});

test('rate limit per connection', async () => {
  for (let i = 0; i < 60; i++) await send({ e: 'pageview', p: '/' });
  assert.equal((await send({ e: 'pageview', p: '/' })).status, 429);
});

test('helpers', () => {
  assert.equal(label('Instagram Stories!!'), 'instagram-stories');
  assert.equal(pagePath('/Blog/X/?utm=1#a'), '/blog/x/');
  assert.equal(pagePath('//evil'), '');
  assert.equal(label('a.b@example.com'), '');
  assert.equal(pagePath('javascript:alert(1)'), '');
});
