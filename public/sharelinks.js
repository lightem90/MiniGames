// Share buttons and tip jar: pure URL builders, DOM-free so they are tested (test/sharelinks.test.js).
// The text is ready to send; WhatsApp and Telegram then show the /g preview card under it.

const enc = encodeURIComponent;

// { whatsapp, telegram, linkedin, email } for one game link and its message (the message already ends with the link).
export function shareLinks(url, message, subject) {
  return {
    whatsapp: `https://wa.me/?text=${enc(message)}`,
    // Telegram puts the url first and the text under it, so the text goes without the url
    telegram: `https://t.me/share/url?url=${enc(url)}&text=${enc(message.replace(url, '').trim())}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`, // LinkedIn takes only the url
    email: `mailto:?subject=${enc(subject)}&body=${enc(message)}`,
  };
}

// PayPal.me username from the server config -> tip link, or '' when unset or not a plain username.
export function tipUrl(paypalMe) {
  const name = String(paypalMe || '').trim().replace(/^(https?:\/\/)?(www\.)?paypal\.me\//i, '').replace(/\/$/, '');
  return /^[A-Za-z0-9]{1,20}$/.test(name) ? `https://paypal.me/${name}` : '';
}
