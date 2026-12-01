/* ============================================================
   ЕДИНСТВЕННОЕ место, где задаётся адрес общего бэкенда.
   Заполни endpoint один раз, залей файл рядом с index.html —
   и все телефоны гостей будут писать в одну Google-таблицу.

   Тот же адрес вставь в Admin.html → кнопка «Подключение».

   Как получить адрес:
   Google-таблица → Расширения → Apps Script → вставь Code.gs →
   запусти setup() → Развернуть → Веб-приложение →
   «Запуск от имени: Я», «У кого есть доступ: Все» → адрес /exec.
   ============================================================ */
window.KOZA_CONFIG = {
  endpoint: 'https://script.google.com/macros/s/AKfycbwjBq7u8HCe04NavfQ5YhYmG2MLNOs0HEKpWcoeKu7v9QDQHmJzjmdUbnTTIbAWL3KyCQ/exec',                     // ← например: https://script.google.com/macros/s/AKfy.../exec
  adminToken: 'KOZA-ADMIN-2027'     // должен совпадать с ADMIN_TOKEN в Code.gs
};
