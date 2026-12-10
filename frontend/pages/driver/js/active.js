/* Active delivery page
   GET  /api/driver/orders/active
   POST /api/driver/orders/{id}/picked-up
   POST /api/driver/orders/{id}/delivered          */
(function () {
  'use strict';
  const L = window.Loqma;
  const $view = document.getElementById('view');
  const $sync = document.getElementById('syncPill');
  const $syncText = $sync.querySelector('span');

  let order = null;
  let busy = false;
  let lastSync = null;
  let finished = false;   // keep the success card on screen after delivering

  const isPicked = function (o) { return o.status === 'PICKED_UP'; };

  function progress(o) {
    const picked = isPicked(o);
    return '<div class="progress"><i class="' + (picked ? 'done' : 'now') + '"></i><i class="' + (picked ? 'now' : '') + '"></i></div>' +
      '<div class="progress-labels"><span class="' + (picked ? 'done' : 'now') + '">' + (picked ? '✓ Picked up' : 'Pick up') + '</span>' +
      '<span class="' + (picked ? 'now' : '') + '">On the way</span><span>Drop-off</span></div>';
  }

  function phoneRow(label, phone) {
    if (!phone) return '';
    return '<div class="phone-row"><a href="tel:' + L.esc(phone) + '">' + L.icon('phone') + L.esc(phone) + '</a>' +
      '<button class="chip" data-copy="' + L.esc(phone) + '">' + L.icon('copy') + ' Copy</button></div>';
  }
  function navChip(gps, label) {
    const url = L.mapsUrl(gps);
    return url ? '<a class="chip" target="_blank" rel="noopener" href="' + L.esc(url) + '">' + L.icon('navigation') + ' ' + label + '</a>' : '';
  }

  function items(o) {
    const list = (o.items || []).map(function (i) {
      const details = [];
      if (i.size) details.push(L.esc(i.size));
      if (i.extras && i.extras.length) details.push(i.extras.map(L.esc).join(', '));
      return '<li><span class="qty">' + L.esc(i.quantity || 1) + '×</span><div><b>' + L.esc(i.name) + '</b>' +
        (details.length ? '<small>' + details.join(' · ') + '</small>' : '') +
        (i.note ? '<small class="note-line">Note: ' + L.esc(i.note) + '</small>' : '') + '</div></li>';
    }).join('');
    return list || '<li><span>No items listed</span></li>';
  }

  function render() {
    if (!order) {
      $sync.hidden = true;
      $view.innerHTML = '<div class="card state"><div class="state-ico">' + L.icon('bike') + '</div>' +
        '<h2>No active delivery</h2><p>Accept an order from the available list and it will show up here.</p>' +
        '<a class="btn primary" href="available.html">Browse available orders</a></div>';
      return;
    }
    const o = order, picked = isPicked(o);
    const cash = Number(o.cashToCollect) || 0;
    const title = picked ? 'Deliver to customer' : 'Pick up from restaurant';
    const step = picked ? 'Step 2 of 2' : 'Step 1 of 2';
    const btnText = picked ? 'Mark delivered' : 'Mark picked up';

    $view.innerHTML =
      '<section class="hero"><div class="hero-top"><span>Order #' + L.esc(o.orderNumber) + '</span>' +
        '<span class="live">' + (picked ? 'In transit' : 'Heading to restaurant') + '</span></div>' +
        '<h2>' + step + ': ' + title + '</h2>' + progress(o) + '</section>' +

      (cash > 0 ?
        '<section class="cash">' + L.icon('banknote') + '<div><strong>Collect ' + L.money(cash) + ' in cash</strong>' +
        '<span>Customer pays cash on delivery. Collect the exact amount before marking delivered.</span></div></section>' : '') +

      '<section class="card panel"><h3>Route <span class="pill ' + (picked ? 'green' : '') + '">' + (picked ? 'Picked up' : 'Waiting for pickup') + '</span></h3>' +
        '<div class="place"><span class="place-ico">' + L.icon('store') + '</span><div style="flex:1">' +
          '<small>Pickup</small><b>' + L.esc(o.restaurantName) + (o.restaurantBranch ? ' · ' + L.esc(o.restaurantBranch) : '') + '</b>' +
          '<p>' + L.esc(o.restaurantAddress || '') + '</p>' +
          '<div class="place-actions">' + navChip(o.restaurantGps, 'Navigate to restaurant') +
            (o.restaurantPhone ? '<a class="chip" href="tel:' + L.esc(o.restaurantPhone) + '">' + L.icon('phone') + ' Call restaurant</a>' : '') +
          '</div></div></div>' +
        '<div class="place dest"><span class="place-ico">' + L.icon('map-pin') + '</span><div style="flex:1">' +
          '<small>Drop-off</small><b>' + L.esc(o.customerName) + '</b>' +
          '<p>' + L.esc(o.deliveryAddress || 'No address provided') + '</p>' +
          '<div class="place-actions">' + navChip(o.deliveryGps, 'Navigate to customer') + '</div>' +
          phoneRow('Customer', o.customerPhone) +
          (o.deliveryInstructions ? '<div class="instr">' + L.icon('info') + '<div><small>Delivery instructions</small>' + L.esc(o.deliveryInstructions) + '</div></div>' : '') +
        '</div></div></section>' +

      '<section class="card panel"><h3>Package summary <span class="pill">' + (o.items || []).length + (((o.items || []).length === 1) ? ' item' : ' items') + '</span></h3>' +
        '<ul class="items">' + items(o) + '</ul>' +
        '<div class="total"><span>Order total' + (o.paymentMethod ? ' · ' + (cash > 0 ? 'Cash on delivery' : 'Paid') : '') + '</span><span>' + L.money(o.totalAmount) + '</span></div></section>' +

      '<div class="action"><button class="btn primary block" id="stepBtn"' + (busy ? ' disabled' : '') + '>' +
        (busy ? '<span class="spin"></span> Updating…' : L.icon('check-circle') + ' ' + btnText) + '</button>' +
        '<small>' + L.icon('lock') + ' The online switch is locked until this delivery is complete</small></div>';

    $sync.hidden = false;
    tickSync();
  }

  function tickSync() {
    if (!lastSync) return;
    const s = Math.round((Date.now() - lastSync) / 1000);
    $syncText.textContent = s < 10 ? 'Updated just now' : s < 60 ? 'Updated ' + s + 's ago' : 'Updated ' + Math.round(s / 60) + ' min ago';
  }

  async function load(initial) {
    if (busy || finished) return;
    try {
      await L.ready;
      order = await L.api('/api/driver/orders/active');
      L.setHasActive(true);
      lastSync = Date.now();
    } catch (e) {
      if (e.status === 404) {
        order = null; L.setHasActive(false);
      } else if (initial) {
        $view.innerHTML = '<div class="card state"><div class="state-ico">' + L.icon('alert') + '</div>' +
          '<h2>Could not load delivery</h2><p>' + L.esc(e.message) + '</p><button class="btn primary" id="retry">Try again</button></div>';
        return;
      } else { return; }
    }
    render();
  }

  async function advance() {
    if (!order || busy) return;
    const picked = isPicked(order);
    const cash = Number(order.cashToCollect) || 0;

    if (picked && cash > 0) {
      const ok = await L.confirm({
        title: 'Collected ' + L.money(cash) + '?',
        text: 'Confirm you received the full cash amount from the customer. This adds the cash to what you owe Loqma.',
        confirm: 'Yes, mark delivered'
      });
      if (!ok) return;
    }

    busy = true; render();
    try {
      const r = await L.api('/api/driver/orders/' + encodeURIComponent(order.orderId) + '/' + (picked ? 'delivered' : 'picked-up'), { method: 'POST' });
      busy = false;
      if (picked) { showDone(r); }
      else { L.toast('Marked as picked up', 'success'); await load(false); }
    } catch (e) {
      busy = false;
      L.toast(e.message, 'error');
      await load(false);
    }
  }

  function showDone(r) {
    const o = order;
    finished = true; order = null; L.setHasActive(false); $sync.hidden = true;
    $view.innerHTML = '<section class="card done-card"><div class="tick">' + L.icon('check-circle') + '</div>' +
      '<h2>Delivery complete</h2><p>Order #' + L.esc(r.orderNumber || o.orderNumber) + ' was delivered.</p>' +
      (r.driverCashBalance != null ? '<p>Cash you owe Loqma: <b>' + L.money(r.driverCashBalance) + '</b></p>' : '') +
      '<a class="btn primary" href="available.html">Find the next order</a></section>';
  }

  $view.addEventListener('click', function (e) {
    if (e.target.closest('#stepBtn')) return advance();
    if (e.target.closest('#retry')) return load(true);
    const c = e.target.closest('[data-copy]');
    if (c) L.copyText(c.dataset.copy);
  });

  load(true);
  L.poll(function () { load(false); }, 20000);
  setInterval(tickSync, 10000);
})();
