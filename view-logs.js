// view-logs.js — CLI viewer for deleted messages
// Run with:  node view-logs.js
//            node view-logs.js 20        (show last 20)
//            node view-logs.js search "hello"  (search by keyword)

const fs   = require('fs');
const path = require('path');

const LOG_FILE = path.join(__dirname, 'data', 'deleted.json');

// ── Colors ───────────────────────────────────────────────────
const C = {
  reset:  '\x1b[0m',
  green:  '\x1b[32m',
  yellow: '\x1b[33m',
  red:    '\x1b[31m',
  cyan:   '\x1b[36m',
  bold:   '\x1b[1m',
  dim:    '\x1b[2m',
};

// ── Load ─────────────────────────────────────────────────────
if (!fs.existsSync(LOG_FILE)) {
  console.log(`${C.yellow}No deleted messages logged yet.${C.reset}`);
  console.log(`${C.dim}Start the bot with "npm start" and wait for someone to delete a message.${C.reset}`);
  process.exit(0);
}

let logs;
try {
  logs = JSON.parse(fs.readFileSync(LOG_FILE, 'utf8'));
} catch {
  console.error(`${C.red}Could not read log file.${C.reset}`);
  process.exit(1);
}

// ── Args ─────────────────────────────────────────────────────
const args  = process.argv.slice(2);
const limit = parseInt(args[0]) || 50;
const isSearch = args[0] === 'search';
const keyword  = isSearch ? (args[1] || '').toLowerCase() : null;

// ── Filter ───────────────────────────────────────────────────
let results = logs;

if (keyword) {
  results = logs.filter(e =>
    e.originalBody.toLowerCase().includes(keyword) ||
    e.contact.toLowerCase().includes(keyword)
  );
  console.log(`\n${C.cyan}${C.bold}Search: "${keyword}" — ${results.length} result(s)${C.reset}\n`);
} else {
  results = logs.slice(0, limit);
  console.log(`\n${C.cyan}${C.bold}Last ${results.length} deleted messages (of ${logs.length} total)${C.reset}\n`);
}

// ── Print ─────────────────────────────────────────────────────
if (results.length === 0) {
  console.log(`${C.yellow}No results found.${C.reset}`);
  process.exit(0);
}

results.forEach((entry, i) => {
  const date = new Date(entry.deletedAt).toLocaleString();
  const num  = String(i + 1).padStart(3, ' ');

  console.log(`${C.dim}${'─'.repeat(60)}${C.reset}`);
  console.log(`${C.bold}${num}.${C.reset} ${C.cyan}${entry.contact}${C.reset}   ${C.dim}${date}${entry.isGroup ? '  📢 group' : ''}${C.reset}`);
  console.log(`    ${C.yellow}${entry.originalBody}${C.reset}`);
});

console.log(`\n${C.dim}${'─'.repeat(60)}${C.reset}`);
console.log(`${C.dim}Total: ${results.length} entries  |  Run "node view-logs.js search <word>" to filter${C.reset}\n`);
