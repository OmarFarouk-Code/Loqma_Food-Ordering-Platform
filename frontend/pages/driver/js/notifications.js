/* Notifications page
   Endpoints come from Loqma.CONFIG.notifications (see js/common.js).
   Expected item shape (from the Notification entity):
   { id, title, text, icon, restaurantName, timestamp, isRead, orderId? }   */
(function () {
  'use strict';
  const L = window.Loqma;
  const EP = L.CONFIG.notifications;
  const $feed = document.getElementById('feed');
  const $unread = document.getElementById('unreadText');
  const $markAll = document.getElementById('markAll');
  const $clear = document.getElementById('clearAll');

  let items = [];
  let loaded = false;

  const isRead = function (n) { return n.isRead != null ? !!n.isRead : !!n.read; };
  const ICON_MAP = { restaurant: 'utensils', food: 'utensils', order: 'package', delivered: 'check-circle', check: 'check-circle',
    star: 'star', rating: 'star', review: 'message', offer: 'tag', coupon: 'tag', promo: 'tag', bell: 'bell', alert: 'alert',
    warning: 'alert', money: 'banknote', cash: 'banknote', payment: 'banknote', bike: 'bike', delivery: 'bike' };

  function iconFor(n) {
    const raw = (n.icon || '').trim();
    if (!raw) return L.icon('bell');
    const key = raw.toLowerCase();
    if (ICON_MAP[key]) return L.icon(ICON_MAP[key]);
    if (/^[a-z0-9_-]+$/i.test(raw)) {
      for (const k in ICON_MAP) if (key.indexOf(k) !== -1) return L.icon(ICON_MAP[k]);
      return L.icon('bell');
    }
    return L.esc(raw); // an emoji sent by the backend
  }

  function path(cfg, id) { return cfg.path.replace('{id}', encodeURIComponent(id)); }
  function listFrom(r) { return Array.isArray(r) ? r : (r && (r.items || r.content || r.notifications)) || []; }

  function paintHeader() {
    const n = items.filter(function (x) { return !isRead(x); }).length;
    $unread.textContent = !loaded ? 'Loading…' : n ? n + ' unread ' + (n === 1 ? 'notification' : 'notifications') : 'You are all caught up';
    $markAll.disabled = n === 0;
    $clear.disabled = items.length === 0;
    L.setBell(n);
  }

  function render() {
    paintHeader();
    if (!items.length) {
      $feed.innerHTML = '<div class="state"><div class="state-ico">' + L.icon('bell') + '</div>' +
        '<h2>No notifications</h2><p>Order updates and offers will show up here.</p></div>';
      return;
    }
    $feed.innerHTML = items.map(function (n) {
      const unread = !isRead(n);
      const meta = [n.restaurantName, L.timeAgo(n.timestamp)].filter(Boolean).map(L.esc).join(' · ');
      return '<button class="notif ' + (unread ? 'unread' : '') + '" data-id="' + L.esc(n.id) + '">' +
        '<span class="notif-ico">' + iconFor(n) + '</span>' +
        '<span class="notif-body"><span class="notif-title">' + L.esc(n.title) + '</span>' +
        '<span class="notif-text" style="display:block">' + L.esc(n.text) + '</span>' +
        '<span class="notif-meta" style="display:block">' + meta + '</span></span>' +
        (unread ? '<span class="dot" aria-label="Unread"></span>' : '') + '</button>';
    }).join('');
  }

  async function load() {
    try {
      const r = await L.api(EP.list.path, { method: EP.list.method });
      items = listFrom(r).slice().sort(function (a, b) {
        return (L.parseDate(b.timestamp) || 0) - (L.parseDate(a.timestamp) || 0);
      });
      loaded = true; render();
    } catch (e) {
      if (!loaded) {
        $feed.innerHTML = '<div class="state"><div class="state-ico">' + L.icon('alert') + '</div><h2>Could not load notifications</h2><p>' +
          L.esc(e.message) + '</p><button class="btn primary" id="retry">Try again</button></div>';
        $unread.textContent = '';
      }
    }
  }

  async function markRead(id) {
    const n = items.find(function (x) { return String(x.id) === String(id); });
    if (!n || isRead(n)) return;
    n.isRead = true; n.read = true; render();               // optimistic
    try { await L.api(path(EP.markRead, id), { method: EP.markRead.method }); }
    catch (e) { n.isRead = false; n.read = false; render(); L.toast(e.message, 'error'); }
  }

  $feed.addEventListener('click', function (e) {
    const b = e.target.closest('.notif'); if (b) return markRead(b.dataset.id);
    if (e.target.closest('#retry')) load();
  });

  $markAll.addEventListener('click', async function () {
    const before = items.map(function (n) { return [n, isRead(n)]; });
    items.forEach(function (n) { n.isRead = true; n.read = true; }); render();
    try { await L.api(EP.markAllRead.path, { method: EP.markAllRead.method }); L.toast('All notifications marked as read', 'success'); }
    catch (e) { before.forEach(function (p) { p[0].isRead = p[1]; p[0].read = p[1]; }); render(); L.toast(e.message, 'error'); }
  });

  $clear.addEventListener('click', async function () {
    const ok = await L.confirm({ title: 'Clear all notifications?', text: 'This removes every notification from your list. It cannot be undone.', confirm: 'Clear all' });
    if (!ok) return;
    const backup = items; items = []; render();
    try { await L.api(EP.clearAll.path, { method: EP.clearAll.method }); L.toast('Notifications cleared', 'success'); }
    catch (e) { items = backup; render(); L.toast(e.message, 'error'); }
  });

  load();
  L.poll(load, 30000);
})();
