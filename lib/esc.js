// Escapes text for Telegram messages sent with parse_mode HTML: only &, < and > are special there.
// The pages in public/ use their own esc(), which also escapes quotes for HTML attributes.
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

// A customer's words on one line, without invisible characters: a new line could draw a fake "✅ to‘langan"
// in the butcher's message, and direction marks could turn a phone number or a price around.
const whole = (s) => (s.toWellFormed ? s.toWellFormed().replace(/\ufffd/g, '') : s); // half of an emoji left by a cut
export const line = (s, max = 200) => whole(String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2060-\u2069\ufeff]+/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, max));
