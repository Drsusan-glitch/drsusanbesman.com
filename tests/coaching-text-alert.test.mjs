// Tests for netlify/functions/coaching-text-alert.mjs with a fake Twilio.
// No network calls are made and no texts are sent.
// Run: node --test tests/*.test.mjs
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import handler, { alertText, isAlertForm } from '../netlify/functions/coaching-text-alert.mjs';

const KEYS = { TWILIO_ACCOUNT_SID: 'AC123', TWILIO_AUTH_TOKEN: 'tok', TWILIO_FROM_NUMBER: '+15615550000', COACHING_ALERT_TO: '+15615551111' };
let sent, logs;

beforeEach(() => {
  sent = []; logs = [];
  Object.assign(process.env, KEYS);
  globalThis.fetch = async (url, opts) => {
    sent.push({ url, body: Object.fromEntries(new URLSearchParams(opts.body)) });
    return new Response('{}', { status: 201 });
  };
  console.log = (...a) => logs.push(a.join(' '));
  console.error = (...a) => logs.push(a.join(' '));
});

test('coaching text names the person and place only', () => {
  const text = alertText({ 'form-name': 'coaching', name: 'Jane  Doe', location: 'Georgia', 'heard-from': 'Google', email: 'jane@example.com' });
  assert.equal(text, 'New coaching request from Jane Doe (Georgia). Details are in your email.');
  assert.ok(!text.includes('example.com'));
});

test('partner text names the professional, profession and firm', () => {
  const text = alertText({ 'form-name': 'partner', name: 'Alex Smith', profession: 'Family-law attorney', practice: 'Smith Law', email: 'a@example.com', message: 'hello' });
  assert.equal(text, 'New referral partner request from Alex Smith (Family-law attorney, Smith Law). Details are in your email.');
  assert.ok(!text.includes('hello'));
});

test('partner text without a firm', () => {
  assert.equal(alertText({ 'form-name': 'partner', name: 'Pat', profession: 'Mediator' }),
    'New referral partner request from Pat (Mediator). Details are in your email.');
});

test('only coaching and partner forms send texts', async () => {
  assert.equal(isAlertForm({ 'form-name': 'guide' }), false);
  assert.equal(isAlertForm({ 'form-name': 'newsletter' }), false);
  await handler.formSubmitted({ data: { 'form-name': 'guide', name: 'X' } });
  assert.equal(sent.length, 0);
  await handler.formSubmitted({ data: { 'form-name': 'partner', name: 'Alex', profession: 'Mediator' } });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].body.To, KEYS.COACHING_ALERT_TO);
  assert.match(sent[0].body.Body, /^New referral partner request from Alex/);
});

test('without Twilio settings, nothing is sent', async () => {
  delete process.env.TWILIO_AUTH_TOKEN;
  await handler.formSubmitted({ data: { 'form-name': 'coaching', name: 'Jane' } });
  assert.equal(sent.length, 0);
  assert.ok(logs.some((l) => l.includes('not set up yet')));
});
