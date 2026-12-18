DRSUSANBESMAN.COM - WEBSITE FOLDER

WHAT'S INSIDE
  index.html ............... Home
  about/ ................... About Dr. Besman
  rebuild-method/ .......... The REBUILD Method
  services/ ................ Services overview + service pages
  services/life-coaching/ .. Life Coaching (online, anywhere) + request form
  book/ .................... Request a Consultation (links to Alma)
  start/ ................... Find your next step: a few questions that point
                             visitors to a free call, coaching or the guide
  refer/ ................... For attorneys and other professionals + form
  refer/thank-you/ ......... Shown after a referral partner request
  blog/ .................... The Journal + 3 articles
  privacy/ ................. Website Privacy Policy
  sms-privacy-policy/ ...... SMS Privacy Policy (for your texting service)
  thank-you/ ............... Shown after a newsletter sign-up
  guide-thank-you/ ......... Shown after a guide sign-up (download button)
  coaching-thank-you/ ...... Shown after a coaching request
  404.html ................. "Page not found"
  assets/ .................. Photos, logo, garden video, chat assistant
  assets/rebuilding-after-divorce-guide.pdf ... The free guide
  assets/dr-susan-besman-referral-sheet.pdf ... One-page referral sheet
  assets/next-step.js ...... The questions and answers on start/
  _print/ .................. Source of the referral sheet (not public)
  assets/site.css + site.js  Shared polish: mobile menu, sticky header,
                             animations, accessibility (added Nov 2026)
  sitemap.xml, robots.txt .. For Google
  netlify.toml ............. Netlify settings (redirects, caching)
  netlify/functions/ ....... Text alert for coaching requests (see below)

UPDATE THE SITE ON NETLIFY
  1. app.netlify.com -> your site -> Deploys tab.
  2. Drag this whole "website" folder onto the box at the bottom.
  3. Wait for "Published".

TURN ON THE SIGN-UP FORMS (one time)
  1. Netlify -> your site -> Site configuration -> Forms -> Enable form detection.
  2. Upload the folder again so Netlify finds the forms ("guide" and "newsletter").
  3. Forms -> Form notifications -> Add notification -> Email notification
     -> drsusan@drsusanbesman.com.
  Sign-ups appear under Forms (free: 100 per month). Export to Mailchimp anytime as CSV.

AFTER CONNECTING DRSUSANBESMAN.COM
  - Google Search Console: add the site, submit https://drsusanbesman.com/sitemap.xml
  - Texting service policy link: https://drsusanbesman.com/sms-privacy-policy/

SHARED POLISH FILES (assets/site.css, assets/site.js)
  Any page that has these two lines in its <head>, right after </style>,
  gets the mobile menu, sticky header, phone link, animations and
  accessibility upgrades:
    <link rel="stylesheet" href="/assets/site.css">
    <script src="/assets/site.js" defer></script>
  Already added to: index.html, 404.html.
  To remove the upgrades from a page, delete those two lines.

WORKBOOK AND NEWSLETTER SIGN-UPS (assets/signup.js + netlify/functions/newsletter-subscribe.mjs)
  Free workbook (homepage #guide and drsusanbesman.com/guide/):
    - Every sign-up is saved in Netlify Forms ("guide") and goes straight to
      the download page. The workbook never depends on email marketing.
    - Only if the visitor ticks "Yes, send me Dr. Susan's weekly REBUILD
      emails...", their email and first name go to /api/subscribe, which asks
      Mailchimp to send a confirmation email (double opt-in). Nobody is added
      as subscribed until they click it. Existing contacts are never changed,
      and people who unsubscribed are never re-added.
    - Phone numbers and text-message consent stay in Netlify Forms only. They
      are not sent to Mailchimp. Send texts from your texting service using the
      Netlify Forms export.
  Newsletter boxes (blog posts, blog page, About): the form itself is the
  opt-in, and also uses /api/subscribe with double opt-in.
  To switch Mailchimp on, add these in Netlify > Project configuration >
  Environment variables (scope: Functions), then redeploy:
    MAILCHIMP_API_KEY        (mark as secret)
    MAILCHIMP_SERVER_PREFIX  e.g. us1
    MAILCHIMP_AUDIENCE_ID
  Until then, opt-ins are recorded in Netlify Forms (field newsletter-optin)
  and visitors still get the workbook. Tests: node --test tests/*.test.mjs

FIND YOUR NEXT STEP AND REFERRALS (added Dec 2026)
  drsusanbesman.com/start asks a few multiple-choice questions (crisis check,
  where the person is, what's on their mind, therapy or coaching, insurance)
  and shows one next step. Answers stay in the visitor's browser: nothing is
  stored or sent. To change wording or where a choice leads, edit
  assets/next-step.js (TOPICS, STEPS and result()).

  drsusanbesman.com/refer is for attorneys, mediators, financial
  professionals and physicians. Short links that go there: /professionals,
  /attorneys, /referrals. Its form is called "partner" and asks only for the
  professional's own details, never a client's.
    - Netlify -> Forms -> Form notifications: make sure an email notification
      covers the "partner" form (one set to "Any form" already does).
    - The coaching text alert also texts you about partner requests (name,
      profession and firm only) once Twilio is set up.
  The coaching form now has two optional questions, "How did you hear about
  me?" and "Who referred you?", so you can see which partners send people.
  Tip: add the same "How did you hear about me?" question to the Google
  booking page (Booking form -> add a question), then update the privacy
  policy line about Google booking.

  Referral sheet PDF: edit _print/referral-sheet.html, then open it in Chrome,
  Print -> Save as PDF, margins None, Background graphics on, and save it as
  assets/dr-susan-besman-referral-sheet.pdf. Its QR code opens /start/.
