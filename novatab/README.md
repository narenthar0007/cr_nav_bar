# NovaTab — Beautiful Productive Home

A Chrome extension that replaces your new tab with a stunning, productivity-focused dashboard.

## Features

- **Live clock & greeting** — personalized with your name, theme changes by time of day
- **Search bar** — quick Google search (press `/` to focus)
- **Quick links** — customizable launch tiles for Gmail, GitHub, etc.
- **Today's Focus** — daily task list (resets each day, max 5 tasks)
- **Daily Spark** — rotating inspirational quotes
- **Focus Timer** — Pomodoro timer (25/5/15 min modes)
- **Quick Note** — scratch pad that auto-saves
- **7 background themes** — auto time-of-day or manual (Dawn, Day, Dusk, Night, Aurora, Ocean)

## Install

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select the `novatab` folder
5. Open a new tab — NovaTab is your new home page

## Customize

Click the **⚙** button (bottom-right) to set:
- Your name (appears in the greeting)
- Quick links (`Name | URL | emoji` per line)
- Background theme

### Default quick links

| Link | URL |
|------|-----|
| Gmail | mail.google.com |
| Calendar | calendar.google.com |
| Drive | drive.google.com |
| GitHub | github.com |
| YouTube | youtube.com |
| Notion | notion.so |

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `/` | Focus search bar |

## Privacy

Everything is stored locally in Chrome (`chrome.storage.local`). No data leaves your browser. No accounts or API keys required.

## Project Structure

```
novatab/
├── manifest.json
├── newtab/
│   ├── index.html
│   ├── styles.css
│   └── app.js
└── icons/
```
