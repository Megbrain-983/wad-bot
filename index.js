// ============================================================
//  WhatsApp Anti-Delete Bot  (WAD)
//  Runs in the background — no browser needed
//
//  Usage:
//    npm install
//    node index.js
//
//  First run: scan the QR code with your WhatsApp mobile app
//  After that: session is saved, no QR needed again
// ============================================================

const { Client, LocalAuth }  = require('whatsapp-web.js');
const qrcode                 = require('qrcode-terminal');
const { MessageStore, DeletedLog } = require('./store');

const store      = new MessageStore();
const deletedLog = new DeletedLog();

// ── Pretty console helpers ───────────────────────────────────
const C = {
  reset:  '\x1b[0m',
  green:  '\x1b[32m',
  yellow: '\x1b[33m',
  red:    '\x1b[31m',
  cyan:   '\x1b[36m',
  bold:   '\x1b[1m',
  dim:    '\x1b[2m',
};

function log(color, tag, msg) {
  const time = new Date().toLocaleTimeString();
  console.log(`${C.dim}[${time}]${C.reset} ${color}${C.bold}${tag}${C.reset} ${msg}`);
}

function formatContact(msg) {
  // Show name if available, otherwise phone number
  const id = msg.from || msg.to || 'unknown';
  return id.replace('@c.us', '').replace('@g.us', ' (group)');
}

// ── WhatsApp Client Setup ────────────────────────────────────
const client = new Client({
  authStrategy: new LocalAuth({
    dataPath: './data/session'  // Saves session so you only scan QR once
  }),
  puppeteer: {
    headless: true,             // Runs invisibly in background
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  }
});

// ── Events ───────────────────────────────────────────────────

// QR Code — scan once with your phone
client.on('qr', qr => {
  console.clear();
  console.log(`\n${C.green}${C.bold}╔══════════════════════════════════════╗`);
  console.log(`║   WhatsApp Anti-Delete Bot (WAD)     ║`);
  console.log(`╚══════════════════════════════════════╝${C.reset}\n`);
  console.log(`${C.yellow}Scan this QR code with WhatsApp on your phone:${C.reset}`);
  console.log(`${C.dim}(WhatsApp → Linked Devices → Link a Device)${C.reset}\n`);
  qrcode.generate(qr, { small: true });
});

// Authenticated
client.on('authenticated', () => {
  log(C.green, '[AUTH]', 'Session authenticated ✅  (QR not needed next time)');
});

client.on('auth_failure', msg => {
  log(C.red, '[AUTH]', `Authentication failed: ${msg}`);
  log(C.yellow, '[INFO]', 'Delete ./data/session and restart to re-scan QR');
});

// Ready
client.on('ready', () => {
  console.log(`\n${C.green}${C.bold}✅  Bot is running!${C.reset}`);
  console.log(`${C.dim}   Saving all messages in the background...`);
  console.log(`   Messages saved so far: ${store.size()}`);
  console.log(`   Deletions caught:      ${deletedLog.size()}`);
  console.log(`   Run "npm run logs" to view deleted messages${C.reset}\n`);
});

// ── Save every incoming message ──────────────────────────────
client.on('message', async msg => {
  // We only care about text messages
  if (msg.type !== 'chat') return;
  if (!msg.body || !msg.body.trim()) return;

  const contact = formatContact(msg);

  store.set(msg.id._serialized, {
    id:        msg.id._serialized,
    from:      msg.from,
    to:        msg.to,
    contact:   contact,
    body:      msg.body,
    timestamp: msg.timestamp,
    isGroup:   msg.from.endsWith('@g.us'),
  });

  log(C.dim, '[SAVED]', `${contact}: ${msg.body.substring(0, 60)}${msg.body.length > 60 ? '…' : ''}`);
});

// ── Also save messages you send ──────────────────────────────
client.on('message_create', async msg => {
  if (!msg.fromMe) return;
  if (msg.type !== 'chat') return;
  if (!msg.body || !msg.body.trim()) return;

  store.set(msg.id._serialized, {
    id:        msg.id._serialized,
    from:      msg.from,
    to:        msg.to,
    contact:   `Me → ${formatContact(msg)}`,
    body:      msg.body,
    timestamp: msg.timestamp,
    fromMe:    true,
  });
});

// ── 🔴 THE MAIN EVENT: Catch deleted messages ───────────────
//
//  'message_revoke_everyone' fires when someone deletes a
//  message for everyone. We get:
//    - afterMsg:  the new "This message was deleted" placeholder
//    - beforeMsg: the original message (if whatsapp-web.js cached it)
//
//  We ALSO check our own store as a fallback.
// ────────────────────────────────────────────────────────────
client.on('message_revoke_everyone', async (afterMsg, beforeMsg) => {
  const id = afterMsg.id._serialized;

  // Try whatsapp-web.js's cached version first, then our store
  const original = beforeMsg?.body || store.get(id)?.body || null;
  const contact  = formatContact(afterMsg);

  if (!original) {
    log(C.yellow, '[DELETED]', `${contact} deleted a message — but it wasn't in our cache`);
    return;
  }

  // ── Log it ─────────────────────────────────────────────────
  const entry = {
    id,
    contact,
    from:           afterMsg.from,
    deletedAt:      new Date().toISOString(),
    originalBody:   original,
    isGroup:        afterMsg.from.endsWith('@g.us'),
  };

  deletedLog.add(entry);

  // ── Print to console ───────────────────────────────────────
  console.log(`\n${C.red}${C.bold}╔══ 🗑  DELETED MESSAGE CAUGHT ══════════════╗${C.reset}`);
  console.log(`${C.red}${C.bold}║${C.reset} From:    ${C.cyan}${contact}${C.reset}`);
  console.log(`${C.red}${C.bold}║${C.reset} Time:    ${new Date().toLocaleString()}`);
  console.log(`${C.red}${C.bold}║${C.reset} Message: ${C.yellow}${original}${C.reset}`);
  console.log(`${C.red}${C.bold}╚════════════════════════════════════════════╝${C.reset}\n`);
});

// ── Also catch self-deletions ────────────────────────────────
client.on('message_revoke_me', async msg => {
  log(C.dim, '[REVOKED]', `You deleted a message (ID: ${msg.id._serialized})`);
});

// ── Disconnected ─────────────────────────────────────────────
client.on('disconnected', reason => {
  log(C.red, '[DISCONNECTED]', reason);
  log(C.yellow, '[INFO]', 'Restarting in 5 seconds...');
  setTimeout(() => client.initialize(), 5000);
});

// ── Graceful shutdown ────────────────────────────────────────
process.on('SIGINT', async () => {
  log(C.yellow, '[SHUTDOWN]', 'Shutting down gracefully...');
  await client.destroy();
  process.exit(0);
});

// ── Start ────────────────────────────────────────────────────
console.log(`\n${C.cyan}${C.bold}Starting WhatsApp Anti-Delete Bot...${C.reset}`);
console.log(`${C.dim}(This may take 10-20 seconds)${C.reset}\n`);

client.initialize();
