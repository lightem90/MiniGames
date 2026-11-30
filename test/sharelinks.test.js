import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareLinks, tipUrl } from '../public/sharelinks.js';

const url = 'https://meetingbreak.example/g?s=abc_-1';
const msg = `I scored 120 on "Budget & co" 😂 Beat me: ${url}`;

test('WhatsApp and e-mail carry the whole message, link included', () => {
  const l = shareLinks(msg, 'Budget & co');
  assert.deepEqual(Object.keys(l).sort(), ['email', 'whatsapp']);
  assert.equal(new URL(l.whatsapp).searchParams.get('text'), msg);
  assert.ok(l.whatsapp.startsWith('https://wa.me/?text='));
  assert.ok(l.email.startsWith('mailto:?subject=Budget%20%26%20co&body='));
  assert.ok(decodeURIComponent(l.email).includes(url));
});

test('tip link only for a plain PayPal.me username', () => {
  assert.equal(tipUrl('marco123'), 'https://paypal.me/marco123');
  assert.equal(tipUrl('https://www.paypal.me/marco123/'), 'https://paypal.me/marco123');
  for (const bad of ['', undefined, 'a b', 'javascript:alert(1)', 'x/../y', 'a'.repeat(21)]) assert.equal(tipUrl(bad), '', String(bad));
});
