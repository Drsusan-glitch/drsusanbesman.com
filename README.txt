DRSUSANBESMAN.COM - WEBSITE FOLDER

WHAT'S INSIDE
  index.html ............... Home
  about/ ................... About Dr. Besman
  rebuild-method/ .......... The REBUILD Method
  services/ ................ Services overview + service pages
  services/life-coaching/ .. Life Coaching (online, anywhere) + request form
  book/ .................... Request a Consultation (links to Alma)
  blog/ .................... The Journal + 3 articles
  privacy/ ................. Website Privacy Policy
  sms-privacy-policy/ ...... SMS Privacy Policy (for your texting service)
  thank-you/ ............... Shown after a newsletter sign-up (guide download)
  guide-thank-you/ ......... Shown after a guide sign-up (download button)
  coaching-thank-you/ ...... Shown after a coaching request
  404.html ................. "Page not found"
  assets/ .................. Photos, logo, garden video, chat assistant
  assets/insurance.js ...... "Check your insurance" box (Home and Book pages)
  assets/rebuilding-after-divorce-guide.pdf ... The free guide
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
    <link rel="stylesheet" href="/assets/site.css?v=3">
    <script src="/assets/site.js?v=3" defer></script>
  Already added to every page.
  site.js also adds "Prefer to talk first? Call (561) 445-4787" under the
  green booking band at the bottom of pages that book through Alma.
  To remove the upgrades from a page, delete those two lines.

  IMPORTANT when you change a file in assets/ (site.css, site.js, chat.js,
  signup.js, insurance.js): visitors' browsers keep these files for up to a
  week. Change "?v=3" to "?v=4" in every page that loads the file, so
  everyone gets the new version right away. (chat.js also loads
  insurance.js, so change the number inside chat.js too.)

MAILCHIMP (guide and newsletter sign-ups)
  assets/signup.js sends each guide sign-up AND each newsletter sign-up to
  Mailchimp (audience "Dr. Susan Besman") and to Netlify Forms as a backup,
  then shows a page with the guide download. The welcome emails are a
  Mailchimp Customer Journey that starts when someone signs up.
  Every newsletter box now offers the free guide too ("Send me the guide"),
  and thank-you/ hands over the download, so both lists get the same gift.
  WHICH PAGE BROUGHT THEM: each sign-up in Netlify Forms has a "source"
  field with the page it came from (for example
  /services/divorce-recovery-therapy/). Check it now and then to see which
  pages and articles bring in sign-ups.
  Free-guide boxes ("Not ready to talk yet?") also sit near the bottom of
  the Services page, the six main therapy service pages and the REBUILD
  Method page, for visitors who aren't ready to book yet.

INSURANCE CHECKER (assets/insurance.js, added Dec 2026)
  The "Check your insurance" box on the Home and Book pages, and the chat
  assistant, answer from the plan list in assets/insurance.js. It must match
  the "Health insurance plans" list on book/index.html. When you join or
  leave a plan, change BOTH, then bump ?v=3 as above.
  Only Blue Cross Blue Shield of Massachusetts is listed, so other Blue
  Cross plans, and Medicare, Medicaid and TRICARE, get a "please call me"
  answer with private-pay prices: $200 individual, $250 couples or
  co-parenting. If your fees change, search every file for "$200" and
  "$250": they are in page text, in the hidden Google info on every page
  ("priceRange"), and in insurance.js and chat.js.

CHAT ASSISTANT (assets/chat.js)
  The "Questions?" bubble answers from a fixed list of questions and
  answers near the top of chat.js. It sends nothing anywhere: no AI, no
  data saved. Crisis words always get the 988 / 911 answer first.

BOOKING BOX AT THE END OF ARTICLES
  Each article ends with a short "Schedule a Free Consultation" box (the
  part inside <div class="med">). New articles copy it from the newest
  article, and the "related_html" entries in _scheduled/posts.json hold
  the same box. If you reword it, change it in both places.

COACHING REQUEST FORM (services/life-coaching/, added Dec 2026)
  Short link for Instagram and messages: drsusanbesman.com/coaching
  Each request reaches you two ways:
  1. EMAIL (Netlify form notifications)
     Netlify -> Forms -> Form notifications. If your email notification
     says "Any form", you're set. If it names one form, add another
     Email notification for the form "coaching". Replying to that email
     goes straight to the person who wrote in.
  2. TEXT (switches on after a one-time setup)
     netlify/functions/coaching-text-alert.mjs texts your cell, like:
       "New coaching request from Jane (Ohio). Details are in your email."
     The text never includes what the person wrote; that stays in email.
     Setup: Netlify -> Project configuration -> Environment variables,
     scope "Functions" (mark the auth token as secret), then redeploy once:
       TWILIO_ACCOUNT_SID   from your Twilio console
       TWILIO_AUTH_TOKEN    from your Twilio console
       TWILIO_FROM_NUMBER   your Twilio number, like +15615551234
       COACHING_ALERT_TO    your cell, like +15615551234
     The text alert only runs when the site is published from GitHub
     (the usual way now), not from a drag-and-drop upload.
  Check Forms -> "Spam submissions" now and then; a real request can land there.
