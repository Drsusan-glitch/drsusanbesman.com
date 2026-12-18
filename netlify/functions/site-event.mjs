// Anonymous site counts: page views, REBUILD Letter sign-ups, guide requests,
// pop-up views, and clicks on the booking link or phone number.
//
// Sent by assets/signup.js (navigator.sendBeacon) to /api/event. Each accepted
// event becomes ONE log line, readable in Netlify > Logs & metrics > Functions
// > site-event, or by searching the logs for "REBUILD event".
//
// Privacy: only the event name, a site area, the page path (no query string),
// the referring website's name (no path) and utm_ campaign labels are kept.
// No names, email addresses, IP addresses, cookies, user agents or device
// fingerprints are logged or stored. Nothing is sent to advertising platforms.

const EVENTS = new Set([
  'pageview', 'newsletter_submit', 'newsletter_ok', 'newsletter_error', 'guide_submit',
  'popup_shown', 'popup_dismissed', 'consult_click', 'call_click',
]);
// Sign-up areas (see newsletter-subscribe.mjs) plus error codes for newsletter_error.
const SOURCES = new Set([
  '', 'newsletter', 'guide', 'home', 'blog', 'article', 'method', 'about', 'footer', 'popup',
  'invalid', 'blocked', 'unavailable', 'not_configured', 'rate_limited', 'no_consent', 'error',
]);
const BOTS = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|monitor/i;
const MAX_BODY = 600;
const RATE_LIMIT = 60;                 // events per minute, per connection, per server instance
const hits = new Map();

export function label(value, max = 40) {
  const v = String(value || '');
  if (/@|\d{3}\D{0,3}\d{3}\D{0,3}\d{4}/.test(v)) return '';   // looks like an email or phone number: drop it
  return v.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max);
}
export function pagePath(value) {
  const p = String(value || '').split(/[?#]/)[0].toLowerCase();
  return /^\/(?!\/)[a-z0-9\-/._]{0,100}$/.test(p) ? p : '';
}
export function resetRateLimit() { hits.clear(); }

function limited(key, now = Date.now()) {
  const list = (hits.get(key) || []).filter((t) => now - t < 60000);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return list.length > RATE_LIMIT;
}

const done = (status = 204) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

export default async (req) => {
  if (req.method !== 'POST') return done(405);
  if (BOTS.test(req.headers.get('user-agent') || '')) return done();
  const ip = req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for') || 'unknown';
  if (limited(ip)) return done(429);

  const text = await req.text();
  if (text.length > MAX_BODY) return done(400);
  let d;
  try { d = JSON.parse(text); } catch { return done(400); }
  if (!d || !EVENTS.has(d.e)) return done(400);
  const source = SOURCES.has(d.s) ? d.s : '';
  const page = pagePath(d.p);
  if (!page) return done(400);

  const ref = label(d.r, 60);
  const utm = [label(d.u), label(d.m), label(d.c)];
  console.log(
    `REBUILD event: ${d.e}` +
    (source ? ` source=${source}` : '') +
    ` page=${page}` +
    (ref ? ` ref=${ref}` : '') +
    (utm.some(Boolean) ? ` utm=${utm.join('|')}` : '')
  );
  return done();
};

export const config = { path: '/api/event' };
