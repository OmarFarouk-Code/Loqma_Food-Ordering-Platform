/* Available orders page
   GET  /api/driver/orders/available?lat&lng
   POST /api/driver/orders/{id}/accept            */
(function () {
  'use strict';
  const L = window.Loqma;
  const $list = document.getElementById('list');
  const $sub = document.getElementById('subtitle');
  const $pill = document.getElementById('countPill');
  const $banner = document.getElementById('banner');

  let coords = null;
  let busyId = null;
  let loading = false;

  function getPosition() {
    return new Promise(function (resolve) {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        function (p) { resolve({ lat: p.coords.latitude, lng: p.coords.longitude }); },
        function () { resolve(null); },
        { timeout: 4000, maximumAge: 60000 }
      );
    });
  }

  function renderBanner() {
    if (L.state.hasActive) {
      $banner.innerHTML = '<div class="note warn">' + L.icon('alert') +
        '<span>You already have an active delivery. Complete it to accept new orders. ' +
        '<a href="active.html">Go to active delivery</a></span></div>';
    } else {
      $banner.innerHTML = '';
    }
  }

  function card(o) {
    const fee = Number(o.deliveryFee) || 0;
    const busy = busyId === o.id;
    const disabled = L.state.hasActive || busyId !== null;
    return '<article class="card order" data-id="' + L.esc(o.id) + '">' +
      '<div class="order-top">' +
        '<div><div class="order-no">Order #' + L.esc(o.orderNumber) + '</div>' +
        '<h2 class="order-name">' + L.esc(o.restaurantName) + '</h2></div>' +
        '<div class="fee"><strong>' + L.money(fee) + '</strong><span>You earn ~' + L.money(fee * L.CONFIG.driverShare) + '</span></div>' +
      '</div>' +
      '<div class="route">' +
        '<div class="stop"><i class="pin"></i><div><small>Pickup</small><span>' + L.esc(o.restaurantArea || 'Restaurant') + '</span></div></div>' +
        '<div class="stop drop"><i class="pin"></i><div><small>Drop-off</small><span>' + L.esc(o.customerArea || 'Customer') + '</span></div></div>' +
      '</div>' +
      '<div class="order-foot">' +
        '<div class="meta">' +
          '<span>' + L.icon('clock') + L.esc(o.estimatedMinutes != null ? o.estimatedMinutes + ' min' : '–') + '</span>' +
          '<span>' + L.icon('navigation') + L.esc(o.distanceKm != null ? L.num(o.distanceKm) + ' km' : '–') + '</span>' +
        '</div>' +
        '<button class="btn primary" data-accept="' + L.esc(o.id) + '"' + (disabled ? ' disabled' : '') + '>' +
          (busy ? '<span class="spin"></span> Accepting…' : 'Accept delivery') + '</button>' +
      '</div></article>';
  }

  function emptyState(kind) {
    if (kind === 'offline') {
      return '<div class="card state"><div class="state-ico">' + L.icon('wifi') + '</div>' +
        '<h2>You are offline</h2><p>Go online to see orders waiting for a driver near you.</p>' +
        '<button class="btn primary" id="goOnline">Go online</button></div>';
    }
    return '<div class="card state"><div class="state-ico">' + L.icon('inbox') + '</div>' +
      '<h2>No orders right now</h2><p>New orders appear here automatically. Keep this page open.</p></div>';
  }

  function render(orders) {
    renderBanner();
    if (!L.state.online) {
      $pill.hidden = true;
      $sub.textContent = 'You are offline';
      $list.innerHTML = emptyState('offline');
      return;
    }
    $pill.hidden = false;
    $pill.textContent = orders.length + (orders.length === 1 ? ' order nearby' : ' orders nearby');
    $sub.textContent = coords ? 'Sorted by distance from you' : 'Online and ready for dispatch';
    $list.innerHTML = orders.length ? orders.map(card).join('') : emptyState('empty');
  }

  let lastOrders = [];
  async function load(initial) {
    if (loading || busyId) return;
    loading = true;
    try {
      await L.ready;
      if (!L.state.online) { lastOrders = []; render([]); return; }
      if (initial && !coords) coords = await getPosition();
      lastOrders = await L.api('/api/driver/orders/available', { query: coords || {} }) || [];
      render(lastOrders);
    } catch (e) {
      if (initial || !lastOrders.length) {
        $list.innerHTML = '<div class="card state"><div class="state-ico">' + L.icon('alert') + '</div>' +
          '<h2>Could not load orders</h2><p>' + L.esc(e.message) + '</p>' +
          '<button class="btn primary" id="retry">Try again</button></div>';
      }
    } finally { loading = false; }
  }

  async function accept(id) {
    busyId = id; render(lastOrders);
    try {
      const r = await L.api('/api/driver/orders/' + encodeURIComponent(id) + '/accept', { method: 'POST' });
      L.setHasActive(true);
      L.toast('Order #' + r.orderNumber + ' accepted', 'success');
      setTimeout(function () { window.location.href = 'active.html'; }, 500);
    } catch (e) {
      busyId = null;
      L.toast(e.message, 'error');
      if (e.status === 409) {
        // someone else won the order, or we have an active delivery: refresh the truth
        try { await L.api('/api/driver/orders/active'); L.setHasActive(true); } catch (x) { /* none */ }
      }
      await load(false);
    }
  }

  $list.addEventListener('click', async function (e) {
    const a = e.target.closest('[data-accept]');
    if (a) return accept(a.dataset.accept);
    if (e.target.closest('#retry')) return load(true);
    if (e.target.closest('#goOnline')) {
      const btn = e.target.closest('#goOnline'); btn.disabled = true;
      try {
        const r = await L.api('/api/driver/availability', { method: 'PUT', body: { online: true } });
        L.setOnline(r.online);
      } catch (err) { L.toast(err.message, 'error'); btn.disabled = false; }
    }
  });

  // Re-render when the header switch or active-delivery state changes
  document.addEventListener('loqma:state', function () { if (L.state.ready) load(false); });

  load(true);
  L.poll(function () { load(false); }, 15000);
})();
