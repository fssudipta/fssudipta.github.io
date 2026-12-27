"""Refresh writing.html and the article count from the TBS Graduates RSS feed.

Run by .github/workflows/update.yml, or by hand: python3 scripts/update_articles.py
Uses only the Python standard library.
"""
import html
import re
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from datetime import timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

SITE = 'https://tbsgraduates.net/'
FEED = SITE + 'author/fatima-sad-sudipta/feed/'
ROOT = Path(__file__).resolve().parent.parent
DHAKA = timezone(timedelta(hours=6))

# Paste an article's full link here to keep it off the site
HIDE = set()


def fetch(page):
    """One feed page, or None when there are no more pages."""
    request = urllib.request.Request(f'{FEED}?paged={page}', headers={'User-Agent': 'Mozilla/5.0 (portfolio article updater)'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=30) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404 and page > 1:
                return None
            error = e
        except OSError as e:
            error = e
        time.sleep(5 * (attempt + 1))
    raise SystemExit(f'Could not read the feed, page {page}: {error}')


def read_feed():
    found = {}
    for page in range(1, 101):
        data = fetch(page)
        items = ET.fromstring(data).findall('./channel/item') if data else []
        for item in items:
            link = item.findtext('link', '').strip()
            title = ' '.join(html.unescape(item.findtext('title', '')).split())
            if link.startswith(SITE) and title and link not in HIDE:
                day = parsedate_to_datetime(item.findtext('pubDate')).astimezone(DHAKA)
                found[link] = (day, link, title)
        if not items:
            return list(found.values())
    raise SystemExit('The feed never ended')


def section(link, title):
    parts = link[len(SITE):].split('/')
    if parts[0] in ('interviews', 'success-story'):
        return 'interviews'
    if 'diaries-of-an-admission-season' in parts:
        return 'admission'
    if 'reviews' in parts:
        return 'reviews'
    return 'bangla' if re.search('[\u0980-\u09ff]', title) else 'essays'


def row(day, link, title):
    lang = ' lang="bn"' if re.search('[\u0980-\u09ff]', title) else ''
    return (f'        <li><a href="{html.escape(link)}"{lang}>{html.escape(title, quote=False)}</a>'
            f'<time datetime="{day:%Y-%m-%d}">{day.day} {day:%b %Y}</time></li>\n')


def replace(pattern, new, text):
    text, n = re.subn(pattern, lambda m: m[1] + new + m[2], text, count=1, flags=re.S)
    if n != 1:
        raise SystemExit(f'Page layout changed, nothing updated: no match for {pattern}')
    return text


def main():
    writing, index = ROOT / 'writing.html', ROOT / 'index.html'
    w, i = writing.read_text('utf-8'), index.read_text('utf-8')
    articles = read_feed()
    before = len(re.findall(r'<li><a href="' + re.escape(SITE), w))
    # A half-empty feed is a fault at their end, not a reason to drop articles
    if len(articles) < before * .8:
        raise SystemExit(f'Feed has {len(articles)} articles but the page has {before}; nothing updated')

    for name in ('interviews', 'essays', 'admission', 'reviews', 'bangla'):
        # Newest first, except the admission series, which reads from Part I
        group = sorted((a for a in articles if section(a[1], a[2]) == name), reverse=name != 'admission')
        w = replace(rf'(<section id="{name}".*?<ul class="articles">\n)(?:(?!</ul>).)*?(    </ul>)', ''.join(row(*a) for a in group), w)
    w = replace(r'(I’ve written )\d+( articles)', str(len(articles)), w)
    i = replace(r'(Contributor, )\d+( articles published)', str(len(articles)), i)
    writing.write_text(w, 'utf-8')
    index.write_text(i, 'utf-8')
    print(f'{len(articles)} articles (page had {before})')


if __name__ == '__main__':
    sys.exit(main())
