import { createRequire } from 'node:module';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';

const webpush = createRequire(import.meta.url)('web-push');
const path = new URL('../.env.local', import.meta.url);
const text = existsSync(path) ? readFileSync(path, 'utf8') : '';
const filled = (name) => {
  const match = text.match(new RegExp(`^${name}=(.*)$`, 'm'));
  if (!match) return false;
  return match[1].replace(/^["']|["']$/g, '').length > 0;
};

if (filled('VAPID_PUBLIC_KEY') && filled('VAPID_PRIVATE_KEY')) {
  console.log('present');
} else {
  const keys = webpush.generateVAPIDKeys();
  appendFileSync(
    path,
    `\nVAPID_PUBLIC_KEY="${keys.publicKey}"\nVAPID_PRIVATE_KEY="${keys.privateKey}"\nVAPID_SUBJECT="mailto:no-reply@coopseat.com"\n`,
  );
  console.log('added');
}
