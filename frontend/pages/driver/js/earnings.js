/* Earnings & history page
   GET /api/driver/earnings
   GET /api/driver/ratings
   GET /api/driver/orders/history?status&page&size   */
(function () {
  'use strict';
  const L = window.Loqma;
  const PAGE_SIZE = 10;
  const $stats = document.getElementById('stats');
  const $week = document.getElementById('week');
  const $weekTotal = document.getElementById('weekTotal');
  const $reviews = document.getElementById('reviews');
  const $ratingPill = document.getElementById('ratingPill');
  const $history = document.getElementById('history');
  const $more = document.getElementById('loadMore');

  let status = 'ALL';
  let page = 0;
  let totalPages = 1;
  let loadingHist = false;

  /* ---------- Summary ---------- */
  function statCard(label, value, sub, cls) {
    return '<div class="stat ' + (cls || '') + '"><span class="stat-label">' + label + '</span>' +
      '<strong>' + value + (sub ? '<small>' + sub + '</small>' : '') + '</strong></div>';
  }
  function renderStats(e) {
    $stats.innerHTML =
      statCard("Today's earnings", L.money(e.todayEarnings), '', '') +
      statCard('Total earnings', L.money(e.totalEarnings), L.esc(e.completedOrders) + ' trips completed', 'good') +
      statCard('Avg. orders / week', L.num(e.averageOrdersPerWeek, 0), '', '') +
      statCard('Cash owed to Loqma', L.money(e.cashOwed), e.cashOwed > 0 ? 'Due next cycle' : 'Nothing due', 'owed');
  }

  function renderWeek(list) {
    const days = (list || []).slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).slice(-7);
    if (!days.length) {
      $week.style.display = 'block';
      $week.innerHTML = '<div class="state" style="padding:24px"><p style="margin:0">No earnings in the last 7 days.</p></div>';
      $weekTotal.textContent = '';
      return;
    }
    const max = Math.max.apply(null, days.map(function (d) { return d.earnings; }).concat([1]));
    const todayStr = new Date().toDateString();
    const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    let sum = 0;
    $week.style.display = '';
    $week.innerHTML = days.map(function (d) {
      sum += d.earnings;
      const dt = L.parseDate(d.date + 'T00:00:00') || new Date();
      const h = Math.max(4, Math.round((d.earnings / max) * 110));
      const isToday = dt.toDateString() === todayStr;
      return '<div class="day ' + (isToday ? 'today ' : '') + (d.earnings > 0 ? 'has' : '') + '" title="' + L.esc(d.orders) + ' orders">' +
        '<span class="amt">' + (d.earnings > 0 ? Math.round(d.earnings) : '–') + '</span>' +
        '<div class="bar" style="height:' + h + 'px"></div><span class="dn">' + names[dt.getDay()] + '</span></div>';
    }).join('');
    $weekTotal.textContent = L.money(sum) + ' total';
  }

  /* ---------- Ratings ---------- */
  function renderRatings(r) {
    if (r.ratingsCount > 0) {
      $ratingPill.hidden = false;
      $ratingPill.innerHTML = L.icon('star', 'fill') + ' ' + L.num(r.averageRating) + ' (' + r.ratingsCount + ' reviews)';
    }
    const list = (r.reviews || []).slice(0, 4);
    if (!list.length) {
      $reviews.innerHTML = '<div class="card state"><div class="state-ico">' + L.icon('star') + '</div>' +
        '<h2>No reviews yet</h2><p>Customer ratings show up here after your deliveries.</p></div>';
      return;
    }
    $reviews.innerHTML = list.map(function (v) {
      return '<article class="card review"><div class="review-top">' + L.stars(v.rating) + '<span>' + L.esc(L.timeAgo(v.createdAt)) + '</span></div>' +
        (v.comment ? '<q>' + L.esc(v.comment) + '</q>' : '') +
        ((v.tags && v.tags.length) ? '<div class="tags">' + v.tags.map(function (t) { return '<span>' + L.esc(t) + '</span>'; }).join('') + '</div>' : '') +
        '<span class="who-r">' + L.esc(v.customerName || 'Customer') + '</span></article>';
    }).join('');
  }

  /* ---------- History ---------- */
  function row(h) {
    const delivered = h.status === 'DELIVERED';
    const cancelled = h.status === 'CANCELLED';
    const when = h.deliveredAt || h.orderDate;
    const pill = delivered ? '<span class="pill green">Delivered</span>'
      : cancelled ? '<span class="pill amber">Cancelled</span>'
      : '<span class="pill">' + L.esc(String(h.status).replace(/_/g, ' ').toLowerCase().replace(/^./, function (c) { return c.toUpperCase(); })) + '</span>';
    return '<div class="row ' + (cancelled ? 'cancelled' : '') + '">' +
      '<span class="row-ico">' + L.icon(delivered ? 'package' : 'alert') + '</span>' +
      '<div class="row-main"><b>Order #' + L.esc(h.orderNumber) + '</b><small>' + L.esc(L.fmtWhen(when)) + '</small>' +
        (h.rating ? ' <span class="rate">' + L.icon('star', 'fill') + h.rating + '</span>' : '') + '</div>' +
      '<div class="row-end"><span class="amt"><small>You earned</small>' + L.money(h.driverEarning) + '</span>' + pill + '</div></div>';
  }

  async function loadHistory(reset) {
    if (loadingHist) return;
    loadingHist = true;
    if (reset) { page = 0; $history.innerHTML = '<div class="skeleton" style="height:56px;margin:12px"></div><div class="skeleton" style="height:56px;margin:12px"></div>'; $more.hidden = true; }
    else { $more.disabled = true; }
    try {
      const r = await L.api('/api/driver/orders/history', { query: { status: status === 'ALL' ? '' : status, page: page, size: PAGE_SIZE } });
      totalPages = r.totalPages || 0;
      const rows = (r.items || []).map(row).join('');
      if (reset) {
        $history.innerHTML = rows || '<div class="state"><div class="state-ico">' + L.icon('package') + '</div><h2>No deliveries yet</h2><p>Completed and cancelled orders will be listed here.</p></div>';
      } else { $history.insertAdjacentHTML('beforeend', rows); }
      $more.hidden = !(page + 1 < totalPages);
    } catch (e) {
      if (reset) $history.innerHTML = '<div class="state"><div class="state-ico">' + L.icon('alert') + '</div><h2>Could not load history</h2><p>' + L.esc(e.message) + '</p><button class="btn primary" id="retryHist">Try again</button></div>';
      else { L.toast(e.message, 'error'); page = Math.max(0, page - 1); }
    } finally { loadingHist = false; $more.disabled = false; }
  }

  document.querySelector('.seg').addEventListener('click', function (e) {
    const b = e.target.closest('button[data-status]'); if (!b || b.dataset.status === status) return;
    status = b.dataset.status;
    this.querySelectorAll('button').forEach(function (x) { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); });
    loadHistory(true);
  });
  $more.addEventListener('click', function () { page += 1; loadHistory(false); });
  $history.addEventListener('click', function (e) { if (e.target.closest('#retryHist')) loadHistory(true); });

  /* ---------- Boot ---------- */
  async function loadSummary() {
    try {
      const e = await L.api('/api/driver/earnings');
      renderStats(e); renderWeek(e.dailyEarnings);
    } catch (err) {
      $stats.innerHTML = '<div class="state" style="grid-column:1/-1;padding:24px"><p style="margin:0 0 12px">' + L.esc(err.message) + '</p><button class="btn primary sm" id="retrySum">Try again</button></div>';
      $week.innerHTML = '';
    }
  }
  $stats.addEventListener('click', function (e) { if (e.target.closest('#retrySum')) loadSummary(); });

  loadSummary();
  L.api('/api/driver/ratings').then(renderRatings).catch(function (e) {
    $reviews.innerHTML = '<div class="card state"><p style="margin:0">' + L.esc(e.message) + '</p></div>';
  });
  loadHistory(true);
})();
