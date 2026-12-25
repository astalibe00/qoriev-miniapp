// A full copy of the shop's data, gzipped JSON, sent to the butcher in Telegram.
// Weekly from the cron job, or on demand from the panel. Keep the file private: it has customers' phones.
import { gzipSync } from 'node:zlib';
import { sql } from './db.js';
import { sendDocument, ADMIN_IDS } from './tg.js';
import { localNow } from './logic.js';

export async function buildBackup() {
  const [users, products, settings, orders, subs, groups, complaints, shares, promos, promoUses, links, linkHits, waits] = await Promise.all([
    sql`SELECT * FROM qv_users`, sql`SELECT * FROM qv_products`, sql`SELECT * FROM qv_settings`, sql`SELECT * FROM qv_orders ORDER BY id`,
    sql`SELECT * FROM qv_subscriptions`, sql`SELECT * FROM qv_groups`, sql`SELECT * FROM qv_complaints`, sql`SELECT * FROM qv_shares`,
    sql`SELECT * FROM qv_promos`, sql`SELECT * FROM qv_promo_uses`,
    sql`SELECT * FROM qv_links`, sql`SELECT * FROM qv_link_hits`, sql`SELECT * FROM qv_waits`
  ]);
  const data = { version: 1, created: new Date().toISOString(), users, products, settings, orders, subscriptions: subs, groups, complaints, shares, promos, promoUses, links, linkHits, waits };
  const json = JSON.stringify(data, (k, v) => (typeof v === 'bigint' ? v.toString() : v));
  return { buf: gzipSync(Buffer.from(json)), counts: { users: users.length, orders: orders.length } };
}

export async function sendBackup(chatId = null) {
  const { buf, counts } = await buildBackup();
  const name = `qoriev-zaxira-${localNow().ymd}.json.gz`;
  const caption = `🗄 Zaxira nusxa: ${counts.orders} ta buyurtma, ${counts.users} ta mijoz.\nFaylni saqlab qo‘ying va hech kimga bermang — unda mijozlar telefoni bor.`;
  const to = chatId ? [chatId] : ADMIN_IDS;
  for (const id of to) await sendDocument(id, name, buf, caption);
  return { ok: true, ...counts, bytes: buf.length };
}
