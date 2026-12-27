"""Refresh the repositories in projects.html from GitHub: academic ones as cards, others as a list.

Run by .github/workflows/update.yml, or by hand: python3 scripts/update_repos.py
Covers every public repository that has no handwritten project card.
"""
import html
import json
import os
import re
import time
import urllib.error
import urllib.request
from datetime import datetime

from update_articles import ROOT, replace

USER = 'fssudipta'

# Repository names to keep off the site
HIDE = {'fssudipta', 'portfolio', 'fatima-sad-sudipta-portfolio', 'fssudipta.github.io'}

# A repository counts as academic if its name looks like a term (3-1), it has the
# topic "academic" on GitHub, or its title or summary mentions one of these
ACADEMIC = re.compile(r'\bBUET\b|coursework|\bLevel \d|\bCSE ?\d{3}\b', re.I)


# Pixel icons for academic cards, drawn in motion.js. Term repositories show
# their number, and anything not named here gets a book.
ICONS = {'MIPS': 'gate', 'solutions': 'terminal'}

AUTO = r'(<!-- academic repositories: start[^\n]*-->\n)(?:.*?)(<!-- academic repositories: end -->)'


def get(url):
    headers = {'User-Agent': 'portfolio-updater'}
    if url.startswith('https://api.github.com/') and os.environ.get('GH_TOKEN'):
        headers['Authorization'] = 'Bearer ' + os.environ['GH_TOKEN']
    for wait in (3, 10, 30, None):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as r:
                return r.read().decode('utf-8', 'replace')
        except OSError as e:
            # 4xx answers are final; busy servers and dropped connections get another try
            if wait is None or 400 <= getattr(e, 'code', 500) < 500:
                raise
            time.sleep(wait)


def all_repos():
    repos, page = [], 1
    while True:
        batch = json.loads(get(f'https://api.github.com/users/{USER}/repos?per_page=100&sort=pushed&page={page}'))
        repos += batch
        if len(batch) < 100:
            return repos
        page += 1


def plain(text):
    text = re.sub(r'<[^>]+>', '', text)
    text = re.sub(r'!?\[([^\]]*)\]\([^)]*\)', r'\1', text)
    text = ' '.join(re.sub(r'[*`]|\\(?=\W)', '', text).split())
    return re.sub(r'\s*—\s*', ', ', text)  # no em dashes on the site


def readme(repo):
    """Title and first sentence of a repository's README."""
    try:
        text = get(f'https://raw.githubusercontent.com/{USER}/{repo["name"]}/{repo["default_branch"]}/README.md')
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return '', ''
        raise
    text = re.sub(r'<!--.*?-->|```.*?```', '', text, flags=re.S)
    title = re.search(r'^# +(.+)$', text, re.M)
    body = text[title.end():] if title else text
    for block in re.split(r'\n\s*\n', body):
        block = block.strip()
        if block and re.match(r'[\w*`"“\'[]', block):
            return plain(title[1]) if title else '', re.split(r'(?<=[.!?])\s', plain(block))[0]
    return plain(title[1]) if title else '', ''


def row(repo, title, text):
    pushed = datetime.fromisoformat(repo['pushed_at'].replace('Z', '+00:00'))
    esc = lambda t: html.escape(t, quote=False)
    return (f'        <li><div><a href="{html.escape(repo["html_url"])}">{esc(title)}</a>'
            + (f'<p>{esc(text)}</p>' if text else '')
            + (f'<p class="tech">{esc(repo["language"])}</p>' if repo['language'] else '')
            + f'</div><time datetime="{pushed:%Y-%m}">{pushed:%b %Y}</time></li>\n')


def card(repo, title, text):
    esc = lambda t: html.escape(t, quote=False)
    term = re.match(r'\d-\d', repo['name'])
    level = re.search(r'Level \d, Term \d', title)
    title = level[0] if level else title.split(', ')[0]
    icon = term[0] if term else ICONS.get(repo['name'], 'book')
    tech = 'BUET coursework' if term else repo['language'] or 'University work'
    return (f'    <article data-kind="academic" data-icon="{icon}">\n'
            f'      <h3><a href="{html.escape(repo["html_url"])}">{esc(title)}</a></h3>\n'
            + (f'      <p>{esc(text)}</p>\n' if text else '')
            + f'      <p class="tech">{esc(tech)}</p>\n    </article>\n')


def main():
    page = ROOT / 'projects.html'
    p = page.read_text('utf-8')
    by_hand = re.sub(AUTO, '', p, flags=re.S)
    cards = {u.lower() for u in re.findall(r'<h3><a href="([^"]+)"', by_hand)}
    academic, more = [], ''
    for repo in all_repos():
        if repo['private'] or repo['fork'] or repo['archived'] or repo['name'] in HIDE or repo['html_url'].lower() in cards:
            continue
        title, text = readme(repo)
        title, text = title or repo['name'], text or plain(repo['description'] or '')
        term = re.match(r'\d-\d', repo['name'])
        if term or 'academic' in repo.get('topics', []) or ACADEMIC.search(f'{title} {text}'):
            academic.append((term[0] if term else '', repo['name'], card(repo, title, text)))
        else:
            more += row(repo, title, text)
    if not academic and not more:
        raise SystemExit('GitHub returned no repositories; nothing updated')
    # Latest term first, then everything else by name
    academic.sort(key=lambda a: a[1].lower())
    academic.sort(key=lambda a: a[0], reverse=True)
    p = replace(AUTO, ''.join(a[2] for a in academic), p)
    p = replace(r'(<section id="more".*?<ul class="articles repos">\n)(?:(?!</ul>).)*?(    </ul>)', more, p)
    page.write_text(p, 'utf-8')
    print(f'{len(academic)} academic cards, {more.count("<li>")} other repositories')


if __name__ == '__main__':
    main()
