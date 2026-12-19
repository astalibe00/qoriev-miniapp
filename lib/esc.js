// Escapes text for Telegram messages sent with parse_mode HTML: only &, < and > are special there.
// The pages in public/ use their own esc(), which also escapes quotes for HTML attributes.
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
