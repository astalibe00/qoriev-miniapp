// Versions of the app, newest first. When you release something customers will notice, add an entry on top:
// after the deploy every customer gets one message with these lines (see lib/announce.js).
export const VERSIONS = [
  {
    version: '2.0',
    date: '2026-12-18',
    uz: {
      title: 'Qoriev’s yangilandi',
      items: [
        '🛒 Savat endi pastki menyuda — bir bosishda ochiladi',
        '📦 Buyurtmalaringiz «Profil» bo‘limida',
        '📝 Botda tez ro‘yxatdan o‘tish: raqam, ism va manzil buyurtmaga o‘zi tushadi',
        '↻ «Yana shuni» — oxirgi buyurtmani bir bosishda takrorlang',
        '🎁 Ko‘p xarid qilganlarga sovg‘a suyak — profilda hisobni kuzating',
        '🌇 Kechki chegirma boshlanganda xabar (profilda yoqing)',
        '🎤 Ovozli buyurtma endi kirill yozuvini ham tushunadi'
      ]
    },
    ru: {
      title: 'Qoriev’s обновился',
      items: [
        '🛒 Корзина теперь в нижнем меню — открывается одним нажатием',
        '📦 Ваши заказы — в разделе «Профиль»',
        '📝 Быстрая регистрация в боте: номер, имя и адрес подставляются в заказ сами',
        '↻ «Как в прошлый раз» — повторите последний заказ одним нажатием',
        '🎁 Подарочные кости за покупки — следите за счётчиком в профиле',
        '🌇 Сообщение о начале вечерней скидки (включите в профиле)',
        '🎤 Голосовой заказ понимает узбекский на кириллице'
      ]
    }
  }
];

export const LATEST = VERSIONS[0];

export function announceText(v, lang) {
  const t = lang === 'ru' ? v.ru : v.uz;
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  return `🎉 <b>${esc(t.title)}!</b>  <i>v${esc(v.version)}</i>\n\n<b>${lang === 'ru' ? 'Что нового' : 'Nimalar yangi'}:</b>\n${t.items.map(esc).join('\n')}\n\n${lang === 'ru' ? 'Если приложение было открыто — нажмите ⋮ → «Обновить страницу».' : 'Ilova ochiq bo‘lsa, ⋮ → «Reload Page» ni bosing.'}`;
}
