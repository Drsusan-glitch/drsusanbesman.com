// Texts Dr. Besman when someone sends the coaching request form
// (drsusanbesman.com/services/life-coaching/) or the referral partner form
// for attorneys and other professionals (drsusanbesman.com/refer/).
// The email copy of every request comes from Netlify's form notifications;
// this adds a short text message.
//
// It stays switched off until these four environment variables are set in
// Netlify (Project configuration > Environment variables, scope: Functions):
//   TWILIO_ACCOUNT_SID   from the Twilio console
//   TWILIO_AUTH_TOKEN    from the Twilio console (mark it as a secret)
//   TWILIO_FROM_NUMBER   your Twilio number, like +15615550123
//   COACHING_ALERT_TO    the cell phone to text, like +15615550123
// After adding them, redeploy the site once so the function can see them.
//
// The text only says who wrote in and where they live (or, for a referral
// partner, their profession and firm). Everything else stays in the email,
// so nothing private sits in your text messages.

const env = (key) => globalThis.Netlify?.env?.get(key) ?? process.env[key];

const clean = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export function isAlertForm(data) {
  return data['form-name'] === 'coaching' || data['request-type'] === 'coaching' || data['form-name'] === 'partner';
}

export function alertText(data) {
  const name = clean(data.name, 40) || 'Someone';
  if (data['form-name'] === 'partner') {
    const detail = [clean(data.profession, 45), clean(data.practice, 40)].filter(Boolean).join(', ');
    return `New referral partner request from ${name}${detail ? ` (${detail})` : ''}. Details are in your email.`;
  }
  const where = clean(data.location, 40);
  const intro = data['intro-call'] ? ' Wants a free intro call first.' : '';
  return `New coaching request from ${name}${where ? ` (${where})` : ''}.${intro} Details are in your email.`;
}

export default {
  async formSubmitted(event) {
    const data = event?.data ?? {};
    if (!isAlertForm(data)) return;

    const sid = env('TWILIO_ACCOUNT_SID');
    const token = env('TWILIO_AUTH_TOKEN');
    const from = env('TWILIO_FROM_NUMBER');
    const to = env('COACHING_ALERT_TO');
    if (!sid || !token || !from || !to) {
      console.log('Form request received. Text alerts are not set up yet, so only the email was sent.');
      return;
    }

    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: to, From: from, Body: alertText(data) }),
    });
    if (!response.ok) {
      console.error(`Text alert failed (${response.status}): ${await response.text()}`);
    }
  },
};
