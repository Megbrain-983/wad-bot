# WhatsApp Anti-Delete Bot (WAD) — Node.js

A background bot that saves WhatsApp messages and logs them when deleted.
No browser needed — runs silently in your terminal.

---

## Requirements

- Node.js v16 or higher  → https://nodejs.org
- Google Chrome or Chromium installed on your machine

---

## Setup (one time)

```bash
# 1. Install dependencies
npm install

# 2. Start the bot
npm start
```

On first run, a QR code appears in the terminal.
Open WhatsApp on your phone → **Linked Devices → Link a Device** → scan it.

Your session is saved in `./data/session/` — next time you run it, no QR needed.

---

## Usage

```bash
# Start the bot (runs in background, Ctrl+C to stop)
npm start

# View deleted messages log
npm run logs

# Show last 20 deleted messages
node view-logs.js 20

# Search by keyword or contact
node view-logs.js search "hello"
node view-logs.js search "John"
```

---

## How it works

| Event | What happens |
|---|---|
| New message received | Saved to `data/messages.json` |
| Someone deletes a message | Original text recovered and logged to `data/deleted.json` |
| Bot disconnects | Auto-reconnects after 5 seconds |

---

## Data files

```
data/
  messages.json   ← all saved messages (last 5000)
  deleted.json    ← deleted messages log (last 500)
  session/        ← WhatsApp session (so you don't re-scan QR)
```

---

## Run in background (optional)

Install `pm2` to keep the bot running even after you close the terminal:

```bash
npm install -g pm2
pm2 start index.js --name "wad-bot"
pm2 save
pm2 startup   # auto-start on system reboot
```

---

## Limitations

- Only catches messages received **while the bot is running**
- Text messages only (images/video not captured)
- Requires your phone to stay connected to the internet (like any WhatsApp Web session)
- WhatsApp may occasionally require a re-scan if the session expires

---

## Troubleshooting

**"Session expired" / auth error:**
```bash
rm -rf data/session
npm start   # scan QR again
```

**Chrome/Puppeteer not found:**
```bash
# Linux
sudo apt-get install chromium-browser

# Or tell puppeteer where Chrome is by adding to index.js:
# executablePath: '/path/to/chrome'
```
