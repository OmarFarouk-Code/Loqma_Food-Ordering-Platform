// Dashboard. Calls GET /api/admin/dashboard?range=7d|30d
// Expected JSON (all numbers are plain numbers, dates are 'YYYY-MM-DD'):
// {
//   rangeStart, rangeEnd,
//   ordersToday, ordersChangePct,            // vs yesterday, e.g. 12
//   activeOrders, preparingOrders, outForDelivery,
//   totalRevenue, netCommission,             // EGP
//   pendingApprovals, pendingRestaurants, pendingDrivers,
//   totalCustomers, driversOnline, driverUtilizationPct,
//   cancelledOrders, cancellationRatePct,
//   newUsersThisWeek, newUsersGrowthPct,
//   revenuePerDay: [{ date, revenue }],      // oldest first, last item = today
//   topRestaurants: [{ name, orders, revenue }],
//   topCuisines: [{ name, sharePct ]},
//   systemStatus: { paymentGateway, courierDispatch, smsOtpLatency, syncedAt }
// }
// If the endpoint is missing or fails and USE_SAMPLE_IF_API_FAILS is true, sample data is shown
// with a yellow notice. Set it to false once the API is live.
const DASHBOARD_API = '/api/admin/dashboard';
const USE_SAMPLE_IF_API_FAILS = true;

const SAMPLE = {
  rangeStart: '2026-02-08', rangeEnd: '2026-02-14',
  ordersToday: 342, ordersChangePct: 12,
  activeOrders: 28, preparingOrders: 19, outForDelivery: 9,
  totalRevenue: 48250, netCommission: 7237.5,
  pendingApprovals: 3, pendingRestaurants: 2, pendingDrivers: 1,
  totalCustomers: 4892, driversOnline: 46, driverUtilizationPct: 72,
  cancelledOrders: 4, cancellationRatePct: 1.1,
  newUsersThisWeek: 318, newUsersGrowthPct: 18,
  revenuePerDay: [
    { date: '2026-02-08', revenue: 37000 }, { date: '2026-02-09', revenue: 40000 },
    { date: '2026-02-10', revenue: 38000 }, { date: '2026-02-11', revenue: 44000 },
    { date: '2026-02-12', revenue: 45000 }, { date: '2026-02-13', revenue: 52300 },
    { date: '2026-02-14', revenue: 48250 }
  ],
  topRestaurants: [
    { name: 'Zahra Grill', orders: 542, revenue: 132400 }, { name: 'Nile Burger Co.', orders: 418, revenue: 98200 },
    { name: 'Pizza Forno', orders: 365, revenue: 84600 }, { name: 'Sweet Layers', orders: 289, revenue: 46100 }
  ],
  topCuisines: [
    { name: 'Oriental', sharePct: 38 }, { name: 'Burgers', sharePct: 24 },
    { name: 'Pizza', sharePct: 20 }, { name: 'Desserts', sharePct: 12 }
  ],
  systemStatus: { paymentGateway: 'Normal', courierDispatch: 'Operational', smsOtpLatency: '2.4s', syncedAt: '2026-02-14T18:42:10' }
};

let range = '7d';
const $ = id => document.getElementById(id);
function el(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined) n.textContent = text;
  return n;
}
const num = n => Number(n || 0).toLocaleString('en-US');
const egp = n => 'EGP ' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const egpK = n => n >= 1000 ? 'EGP ' + (n / 1000).toFixed(1) + 'k' : 'EGP ' + n;
const fmtDay = d => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
const fmtDayYear = d => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

async function load() {
  const box = $('alert-box');
  box.replaceChildren();
  try {
    const fmt = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const end = new Date();
const start = new Date();
start.setDate(end.getDate() - (range === '30d' ? 29 : 6));
return await api.get(DASHBOARD_API + '?rangeStart=' + fmt(start) + '&rangeEnd=' + fmt(end));
  } catch (err) {
    if (USE_SAMPLE_IF_API_FAILS) {
      box.appendChild(el('div', 'alert alert-warning py-2 small',
        'Dashboard API not available (' + err.message + '). Showing sample data.'));
      return SAMPLE;
    }
    box.appendChild(el('div', 'alert alert-danger py-2 small',
      'Could not load the dashboard (' + err.message + '). Is the backend running on port 8080?'));
    return null;
  }
}

function renderChart(days) {
  const chart = $('chart');
  chart.replaceChildren();
  document.querySelectorAll('.chart-labels').forEach(n => n.remove());
  const labels = el('div', 'chart-labels');
  const max = Math.max(1, ...days.map(d => Number(d.revenue)));
  days.forEach((d, i) => {
    const isToday = i === days.length - 1;
    const col = el('div', 'col');
    const bar = el('div', 'bar' + (isToday ? ' today' : ''));
    bar.style.height = (Number(d.revenue) / max * 100) + '%';
    bar.title = fmtDay(d.date) + ': ' + egp(d.revenue);
    col.appendChild(bar);
    chart.appendChild(col);
    labels.appendChild(el('span', isToday ? 'today' : '', fmtDay(d.date)));
  });
  chart.after(labels);
}

function renderRank(boxId, rows, labelFn, valueFn, pctFn) {
  const box = $(boxId);
  box.replaceChildren();
  rows.forEach((r, i) => {
    const row = el('div', 'rank-row');
    const top = el('div', 'd-flex justify-content-between');
    top.appendChild(el('span', 'fw-semibold', labelFn(r, i)));
    top.appendChild(el('span', 'text-muted', valueFn(r)));
    row.appendChild(top);
    const meter = el('div', 'meter');
    const fill = document.createElement('div');
    fill.style.width = Math.min(100, pctFn(r)) + '%';
    meter.appendChild(fill);
    row.appendChild(meter);
    box.appendChild(row);
  });
}

function render(d) {
  $('range-label').textContent = fmtDayYear(d.rangeStart) + ' - ' + fmtDayYear(d.rangeEnd) + ' \u00b7 Cairo Local Time (UTC+2)';

  $('k-orders').textContent = num(d.ordersToday);
  $('k-orders-note').textContent = (d.ordersChangePct >= 0 ? '+' : '') + d.ordersChangePct + '% from yesterday';
  $('k-active').textContent = num(d.activeOrders);
  $('k-active-note').textContent = d.preparingOrders + ' preparing, ' + d.outForDelivery + ' out for delivery';
  $('k-revenue').textContent = egp(d.totalRevenue);
  $('k-revenue-note').textContent = 'Net commission ' + egp(d.netCommission);
  $('k-pending').textContent = num(d.pendingApprovals);
  $('k-pending-note').textContent = d.pendingRestaurants + ' restaurants, ' + d.pendingDrivers + ' drivers';
  $('k-action').classList.toggle('d-none', !d.pendingApprovals);

  $('s-users').textContent = num(d.totalCustomers);
  $('s-drivers').textContent = num(d.driversOnline);
  $('s-drivers-note').textContent = d.driverUtilizationPct + '% utilization';
  $('s-cancelled').textContent = num(d.cancelledOrders);
  $('s-cancelled-note').textContent = d.cancellationRatePct + '% cancellation rate';
  $('s-new').textContent = num(d.newUsersThisWeek);
  $('s-new-note').textContent = '+' + d.newUsersGrowthPct + '% growth';

  const days = d.revenuePerDay || [];
  renderChart(days);
  if (days.length) {
    const sum = days.reduce((s, x) => s + Number(x.revenue), 0);
    const peak = days.reduce((a, b) => Number(b.revenue) > Number(a.revenue) ? b : a);
    $('c-avg').textContent = egp(sum / days.length);
    $('c-peak').textContent = fmtDay(peak.date) + ' (' + egp(peak.revenue) + ')';
  }

  const rests = d.topRestaurants || [];
  const maxOrders = Math.max(1, ...rests.map(r => r.orders));
  renderRank('top-restaurants', rests,
    (r, i) => (i + 1) + '. ' + r.name,
    r => r.orders + ' orders (' + egpK(r.revenue) + ')',
    r => r.orders / maxOrders * 100);
  renderRank('top-cuisines', d.topCuisines || [],
    r => r.name, r => r.sharePct + '%', r => r.sharePct);

  const s = d.systemStatus || {};
  const pay = $('sys-pay'), cour = $('sys-courier');
  pay.textContent = 'Payment Gateway: ' + (s.paymentGateway || '-');
  pay.className = s.paymentGateway === 'Normal' ? 'ok-dot' : 'warn-dot';
  cour.textContent = 'Courier Dispatch API: ' + (s.courierDispatch || '-');
  cour.className = s.courierDispatch === 'Operational' ? 'ok-dot' : 'warn-dot';
  $('sys-sms').textContent = 'SMS OTP Latency: ' + (s.smsOtpLatency || '-');
  $('sys-sms').className = 'warn-dot';
  $('sys-sync').textContent = 'Engine sync: ' + (s.syncedAt ? new Date(s.syncedAt).toLocaleString('en-GB') : '-');
}

async function refresh() {
  const data = await load();
  if (data) render(data);
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('#range-switch button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#range-switch button').forEach(x => x.classList.toggle('on', x === b));
    range = b.dataset.range;
    refresh();
  }));
  refresh();
});