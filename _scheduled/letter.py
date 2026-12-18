"""The REBUILD Letter: the sign-up blocks used across the site.

One place for the wording and markup, so every page matches:
  card(source)      full card (newsletter page, home, blog, REBUILD Method,
                    About, end of each article)
  mid(source)       compact box placed in the middle of each article
  footer_band()     band at the top of every page footer
  insert_mid(body)  puts mid() before the middle <h2> of an article body
                    (publish.py calls this for every new scheduled post)

Every form posts to /api/subscribe (netlify/functions/newsletter-subscribe.mjs),
which only reports success when Mailchimp accepted the request. "source" is a
neutral label for where on the site the sign-up happened; it becomes a
Mailchimp tag such as "Source: Blog article". It must be one of the SOURCES
keys in that function. Only first name and email are asked for.
"""
import re

NAME = 'The REBUILD Letter'
BYLINE = 'With Dr. Susan Besman, PhD, LMFT'
TAGLINE = 'Your best chapter isn’t behind you. You’re still writing it.'
DESCRIPTION = ('A weekly letter for women 45+ navigating divorce, midlife transitions and new beginnings. '
               'Discover practical strategies to rebuild your confidence, strengthen your emotional resilience, '
               'improve your well-being and create a life you love.')
FINE = ('Free and weekly. You’ll confirm by email, and you can unsubscribe anytime. '
        'Educational, not therapy. <a href="/privacy/">Privacy</a>')
SOURCES = {'newsletter', 'guide', 'home', 'blog', 'article', 'method', 'about', 'footer', 'popup'}


def form(source, button):
    assert source in SOURCES, source
    return ('<form class="nform lform" name="newsletter" method="POST" action="/api/subscribe" data-signup>'
            '<input type="hidden" name="consent" value="yes">'
            f'<input type="hidden" name="source" value="{source}">'
            '<p hidden><label>Company <input name="company" tabindex="-1" autocomplete="off"></label></p>'
            '<label>First name<input name="first-name" autocomplete="given-name"></label>'
            '<label>Email<input type="email" name="email" required autocomplete="email"></label>'
            f'<button class="btn" type="submit">{button}</button>'
            '<p class="ferr" role="alert" hidden></p></form>')


def card(source, button='Join The REBUILD Letter', anchor='newsletter', style=''):
    st = f' style="{style}"' if style else ''
    return (f'<div class="letter" id="{anchor}"{st}><div><div class="rl-kicker">{NAME}</div>'
            f'<h2 class="rl-title">{TAGLINE}</h2><p>{DESCRIPTION}</p><p class="rl-by">{BYLINE}</p></div>'
            f'<div>{form(source, button)}<p class="rl-fine">{FINE}</p></div></div>')


def mid(source='article'):
    return ('<aside class="letter-mid" aria-label="The REBUILD Letter">'
            f'<div class="rl-kicker">{NAME}</div>'
            '<p class="rl-mtitle">Want more like this? Get one practical idea each week.</p>'
            '<p>For women 45+ navigating divorce, midlife transitions and new beginnings: simple ways to rebuild '
            'your confidence and create a life you love, from Dr. Susan Besman, PhD, LMFT.</p>'
            f'{form(source, "Start Your Next Chapter")}<p class="rl-fine">{FINE}</p></aside>')


def footer_band():
    return ('<div class="foot-letter"><div>'
            f'<div class="rl-kicker">{NAME}</div>'
            '<p class="fl-h">Weekly inspiration for your next chapter.</p>'
            '<p class="fl-p">A free weekly letter for women 45+ navigating divorce, midlife transitions and new '
            f'beginnings. {BYLINE}.</p></div>'
            f'<div>{form("footer", "Join The REBUILD Letter")}<p class="rl-fine">{FINE}</p></div></div>')


def insert_mid(body, source='article'):
    """Put the compact sign-up box before the <h2> nearest the middle of an
    article body. Bodies with fewer than two <h2>s get it after the middle
    paragraph. Does nothing if the body already has one."""
    if 'class="letter-mid"' in body:
        return body
    h2s = [m.start() for m in re.finditer(r'<h2[\s>]', body)]
    if len(h2s) >= 2:
        at = h2s[len(h2s) // 2] if len(h2s) > 2 else h2s[1]
    else:
        ends = [m.end() for m in re.finditer(r'</p>', body)]
        if len(ends) < 4:
            return body
        at = ends[len(ends) // 2]
    return body[:at] + mid(source) + '\n' + body[at:]
