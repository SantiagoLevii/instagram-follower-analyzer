# Instagram Follower Analyzer

**See who doesn't follow you back. Paste. Done.**

No account, no download, no server. Your data never leaves your browser.

[![CI](https://github.com/SantiagoLevii/instagram-follower-analyzer/actions/workflows/ci.yml/badge.svg)](https://github.com/SantiagoLevii/instagram-follower-analyzer/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

---

## Quick start

**1. Open [instagram.com](https://instagram.com) in your browser and log in.**

**2. Open the developer console:**

| OS              | Shortcut                    |
| --------------- | --------------------------- |
| Windows / Linux | `F12` or `Ctrl + Shift + J` |
| Mac             | `Cmd + Option + J`          |

Then click the **Console** tab.

**3. Go to the [landing page](https://santiagolevii.github.io/instagram-follower-analyzer/), click `COPY CODE`, paste it in the console, press Enter.**

A floating panel appears in the top-right of Instagram. Click **SCAN** and wait.

> Tip: Re-paste the same code to hide/show the panel.

### Prefer a bookmarklet?

On the [landing page](https://santiagolevii.github.io/instagram-follower-analyzer/), drag the **IFA Bookmarklet** link to your bookmarks bar. Click it on any Instagram page to open the panel.

---

## What you can do

- See who doesn't follow you back (and who you don't follow back)
- See your mutual followers
- Bulk unfollow or bulk follow with built-in anti-ban delays
- Pause, resume, or stop a running bulk action at any time
- Resume a cancelled scan from where it left off
- Protect accounts with a whitelist (star icon) - never accidentally unfollow them
- Save snapshots of your followers over time and compare them
- Export any list as CSV, TXT, or JSON
- Light and dark mode

---

## Anti-ban protection

The tool enforces minimum cooldowns that you cannot lower, only raise. Defaults:

- Scan: random 800-1500ms between requests, 10s pause every 10 requests
- Unfollow: 3s between actions, 15s pause every 10 unfollows
- On HTTP 429 (rate limit): exponential backoff on scans, 120s pause on unfollows
- Pause/stop any bulk action at any time from the status bar

The built-in safeguards reduce risk but **cannot guarantee** your account won't be affected. Use at your own risk.

---

## Privacy

- All data stays in your browser (`localStorage`)
- No passwords or tokens are sent anywhere
- No telemetry, no analytics, no tracking
- Nothing happens without your explicit action

The script uses Instagram's own internal API with the session cookies already in your browser. There is no authentication bypass - it works because you are already logged in.

---

## Disclaimer

Not affiliated with Instagram or Meta. Automating Instagram actions may violate their Terms of Service. Use at your own risk.

---

## For developers

Requires Node.js 20+ (see `.nvmrc`).

```bash
git clone https://github.com/SantiagoLevii/instagram-follower-analyzer
cd instagram-follower-analyzer
npm install
npm run dev        # watch mode
npm run build      # produce docs/dist.js
```

Quality checks (same as CI):

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
```

Output: `docs/dist.js` - a single self-contained file embedded into the landing page via `scripts/update-index.js`.

---

## License

[MIT](LICENSE)
