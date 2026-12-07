# Scheduled blog posts

Posts listed in `posts.json` publish automatically on their date. A check
runs every day just after midnight Eastern (see
`.github/workflows/publish-scheduled.yml`), and Netlify puts them live.

GitHub often starts these runs hours late, so posts are dated the Sunday
before their Monday social posts. That way each article is always live first.

- Change a date: edit `date` in `posts.json`.
- Cancel a post: remove its entry from `posts.json`.
- Edit a post before it goes live: edit `posts/<slug>.html`.
- Preview what is due: `FAKE_DATE=2026-12-07 python3 _scheduled/publish.py --dry-run`

This folder is blocked from public view by `netlify.toml`.
