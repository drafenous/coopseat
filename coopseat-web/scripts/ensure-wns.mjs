import { appendFileSync, existsSync, readFileSync } from 'node:fs';

const path = new URL('../.env.local', import.meta.url);
const text = existsSync(path) ? readFileSync(path, 'utf8') : '';
const filled = (name) => {
  const match = text.match(new RegExp(`^${name}=(.*)$`, 'm'));
  if (!match) return false;
  return match[1].replace(/^["']|["']$/g, '').length > 0;
};

const sid = process.env['WNS_PACKAGE_SID'] ?? '';
const secret = process.env['WNS_CLIENT_SECRET'] ?? '';
if (!sid.startsWith('ms-app://') || secret.length < 20) {
  console.log('missing');
  process.exit(1);
}

const lines = [];
if (!filled('WNS_PACKAGE_SID')) lines.push(`WNS_PACKAGE_SID="${sid}"`);
if (!filled('WNS_CLIENT_SECRET')) lines.push(`WNS_CLIENT_SECRET="${secret}"`);
if (lines.length === 0) {
  console.log('present');
} else {
  appendFileSync(path, `\n${lines.join('\n')}\n`);
  console.log('added');
}
