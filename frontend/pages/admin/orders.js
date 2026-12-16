// Orders monitor. Calls GET /api/admin/orders (list of orders, or a Spring page with .content).
// Expected JSON per order (extra fields are ignored):
//   { id, orderNumber, status, totalAmount, orderDate,
//     restaurantName, customerName }
// status is one of PLACED, ACCEPTED, PREPARING, READY, PICKED_UP, DELIVERED, REJECTED, CANCELLED.
// toView() below also accepts nested restaurant.name / customer.name.
// If the endpoint does not exist yet (or fails) and USE_SAMPLE_IF_API_FAILS is true,
// the page shows sample data and a yellow notice. Set it to false once the API is live.
const ORDERS_API = '/api/admin/orders';
const USE_SAMPLE_IF_API_FAILS = true;
const PAGE_SIZE = 4;

const STATUSES = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'PICKED_UP', 'DELIVERED', 'CANCELLED', 'REJECTED'];
const STATUS_LABEL = { PLACED: 'Placed', ACCEPTED: 'Accepted', PREPARING: 'Preparing', READY: 'Ready', PICKED_UP: 'Picked up',
  DELIVERED: 'Delivered', CANCELLED: 'Cancelled', REJECTED: 'Rejected' };

const FAKE_ORDERS = [
  { id: 'o1', orderNumber: 'LQ-10234', restaurant: 'Zahra Grill',    customer: 'Omar Aly',     status: 'PREPARING', totalAmount: 245, orderDate: '2026-02-14T14:18:00' },
  { id: 'o2', orderNumber: 'LQ-10235', restaurant: 'Zahra Grill',    customer: 'Tarek Mahmoud', status: 'ACCEPTED',  totalAmount: 660, orderDate: '2026-02-14T14:15:00' },
  { id: 'o3', orderNumber: 'LQ-10236', restaurant: 'Nile Burger Co.', customer: 'Mona S.',      status: 'PLACED',    totalAmount: 195, orderDate: '2026-02-14T14:12:00' },
  { id: 'o4', orderNumber: 'LQ-10198', restaurant: 'Nile Burger Co.', customer: 'Omar Aly',     status: 'DELIVERED', totalAmount: 180, orderDate: '2026-02-14T12:40:00' },
  { id: 'o5', orderNumber: 'LQ-10177', restaurant: 'Pizza Forno',    customer: 'Sarah Nabil',   status: 'CANCELLED', totalAmount: 310, orderDate: '2026-02-14T11:20:00' },
  { id: 'o6', orderNumber: 'LQ-10102', restaurant: 'Kebda Corner',   customer: 'Karim Farid',   status: 'REJECTED',  totalAmount: 145, orderDate: '2026-02-14T09:45:00' },
];

let orders = [];
let statusFilter = '';
let shown = PAGE_SIZE;

const $ = id => document.getElementById(id);
function el(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined) n.textContent = text;
  return n;
}
const egp = n => 'EGP ' + Number(n).toFixed(2);
const timeOf = iso => !iso ? '-' : new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const dayOf = iso => String(iso).slice(0, 10);

// Backend field names -> the names this page uses.
function toView(o) {
  return {
    id: o.id,
    orderNumber: String(o.orderNumber || o.id || ''),
    restaurant: o.restaurantName || (o.restaurant && o.restaurant.name) || (typeof o.restaurant === 'string' ? o.restaurant : '-'),
    customer: o.customerName || (o.customer && o.customer.name) || (typeof o.customer === 'string' ? o.customer : '-'),
    status: o.status,
    totalAmount: Number(o.totalAmount || 0),
    orderDate: o.orderDate || o.createdAt || ''
  };
}

let usingSample = false;

async function load() {
  const box = $('alert-box');
  box.replaceChildren();
  try {
    const data = await api.get(ORDERS_API);
    const list = Array.isArray(data) ? data : (data && data.content) || [];
    orders = list.map(toView);
  } catch (err) {
    if (USE_SAMPLE_IF_API_FAILS) {
      usingSample = true;
      orders = FAKE_ORDERS;
      box.appendChild(el('div', 'alert alert-warning py-2 small',
        'Orders API not available (' + err.message + '). Showing sample data.'));
    } else {
      orders = [];
      box.appendChild(el('div', 'alert alert-danger py-2 small',
        'Could not load orders (' + err.message + '). Is the backend running on port 8080?'));
    }
  }
}

function filtered() {
  const rest = $('restaurant-filter').value;
  const day = $('date-filter').value;
  const q = $('search').value.trim().toLowerCase();
  return orders.filter(o =>
    (!statusFilter || o.status === statusFilter) &&
    (!rest || o.restaurant === rest) &&
    (!day || dayOf(o.orderDate) === day) &&
    (!q || o.orderNumber.toLowerCase().includes(q) || o.customer.toLowerCase().includes(q)));
}

function renderChips() {
  const box = $('status-chips');
  box.replaceChildren();
  const count = s => orders.filter(o => o.status === s).length;
  const make = (value, label) => {
    const b = el('button', 'chip' + (statusFilter === value ? ' on' : ''), label);
    b.type = 'button';
    b.addEventListener('click', () => { statusFilter = value; shown = PAGE_SIZE; render(); });
    box.appendChild(b);
  };
  make('', 'All (' + orders.length + ')');
  STATUSES.forEach(s => { if (count(s) > 0) make(s, STATUS_LABEL[s] + ' (' + count(s) + ')'); });
}

function statusBadge(s) {
  return el('span', 'status s-' + s.toLowerCase(), STATUS_LABEL[s] || s);
}

function viewBtn(o, dark, label) {
  const b = el('button', 'btn-view' + (dark ? ' dark' : ''), label);
  b.type = 'button';
  b.addEventListener('click', () => openDetails(o));
  return b;
}

function render() {
  renderChips();
  const all = filtered();
  const list = all.slice(0, shown);
  const rows = $('ord-rows');
  const cards = $('ord-cards');
  rows.replaceChildren();
  cards.replaceChildren();

  if (list.length === 0) {
    const tr = document.createElement('tr');
    const td = el('td', 'text-muted p-4', 'No orders match these filters.');
    td.colSpan = 7;
    tr.appendChild(td);
    rows.appendChild(tr);
    cards.appendChild(el('div', 'text-muted p-3', 'No orders match these filters.'));
  }

  list.forEach((o, i) => {
    const tr = document.createElement('tr');
    tr.appendChild(el('td', 'oid', '#' + o.orderNumber));
    tr.appendChild(el('td', 'fw-semibold', o.restaurant));
    tr.appendChild(el('td', 'text-muted', o.customer));
    const st = el('td'); st.appendChild(statusBadge(o.status)); tr.appendChild(st);
    tr.appendChild(el('td', 'text-end amount', egp(o.totalAmount)));
    tr.appendChild(el('td', 'text-muted', timeOf(o.orderDate)));
    const act = el('td', 'text-end'); act.appendChild(viewBtn(o, i === 0, 'View details')); tr.appendChild(act);
    rows.appendChild(tr);

    const card = el('div', 'ord-mcard');
    const top = el('div', 'd-flex justify-content-between align-items-start');
    const left = document.createElement('div');
    left.appendChild(el('div', 'oid', '#' + o.orderNumber));
    left.appendChild(el('div', 'small text-muted', o.restaurant));
    top.appendChild(left);
    top.appendChild(statusBadge(o.status));
    card.appendChild(top);
    const mid = el('div', 'd-flex justify-content-between small my-2');
    mid.appendChild(el('span', '', o.customer));
    mid.appendChild(el('span', 'text-muted', timeOf(o.orderDate)));
    card.appendChild(mid);
    const bottom = el('div', 'd-flex justify-content-between align-items-end');
    const tot = document.createElement('div');
    tot.appendChild(el('div', 'small text-muted', 'Total amount'));
    tot.appendChild(el('div', 'amount', egp(o.totalAmount)));
    bottom.appendChild(tot);
    bottom.appendChild(viewBtn(o, false, 'View details'));
    card.appendChild(bottom);
    cards.appendChild(card);
  });

  $('ord-footer').textContent = 'Showing ' + list.length + ' of ' + all.length + ' order logs';
  $('load-more').classList.toggle('d-none', list.length >= all.length);
}

function openDetails(o) {
  $('om-title').textContent = 'Order #' + o.orderNumber;
  const body = $('om-body');
  body.replaceChildren();
  [['Restaurant', o.restaurant], ['Customer', o.customer], ['Status', STATUS_LABEL[o.status] || o.status],
   ['Placed at', timeOf(o.orderDate)], ['Total', egp(o.totalAmount)]].forEach(([k, v]) => {
    const d = el('div', 'd-flex justify-content-between py-1 border-bottom');
    d.appendChild(el('span', 'text-muted', k));
    d.appendChild(el('span', 'fw-semibold', v));
    body.appendChild(d);
  });
  bootstrap.Modal.getOrCreateInstance($('order-modal')).show();
}

document.addEventListener('DOMContentLoaded', async () => {
  await load();
  [...new Set(orders.map(o => o.restaurant))].forEach(r => {
    const opt = el('option', '', r); opt.value = r; $('restaurant-filter').appendChild(opt);
  });
  if (usingSample) $('date-filter').value = '2026-02-14';
  ['restaurant-filter', 'date-filter'].forEach(id => $(id).addEventListener('change', () => { shown = PAGE_SIZE; render(); }));
  $('search').addEventListener('input', () => { shown = PAGE_SIZE; render(); });
  $('load-more').addEventListener('click', () => { shown += PAGE_SIZE; render(); });
  render();
});