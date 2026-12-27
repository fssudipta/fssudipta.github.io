# Portfolio

Fatima Sad Sudipta's portfolio. Plain HTML, CSS and a little JavaScript, no build step: open `index.html`.

- `index.html`: path-finding hero, selected projects, about, education, achievements, skills, work
- `projects.html`: project cards written by hand, then academic repositories as cards and other public ones as a list, both automatic.
- `academics.html`: education, admission tests and milestones, written by hand.
- `writing.html`: every TBS Graduates article, plus the article count here and on the home page.

A new public repository appears by itself. Its text comes from the README's title and first sentence, or the GitHub description if there is no README. Add the topic `academic` on GitHub to file it under Academic.

## Automatic updates

`.github/workflows/update.yml` runs twice a day and refreshes the articles (`scripts/update_articles.py`) and the repository lists (`scripts/update_repos.py`). Don't edit those lists by hand. To leave something out, add it to `HIDE` in the matching script.

## Files

- `motion.js`: the path-finding hero, photo effect, pixel icons, animations and the project filter. They switch off for visitors who prefer reduced motion.
