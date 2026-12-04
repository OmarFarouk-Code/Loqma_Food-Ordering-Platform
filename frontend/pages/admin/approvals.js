// Backend (AdminApprovalController / UserManagementController):
//   GET   /api/admin/approvals?role=DRIVER      -> pending users
//   PATCH /api/admin/approvals/{id}/approve
//   PATCH /api/admin/approvals/{id}/reject      body: { reason }  (required, max 255)
//   GET   /api/admin/users                      -> all users
const APPROVALS_API = '/api/admin/approvals';
const USERS_API = '/api/admin/users';

const ROLE_LABEL = { RESTAURANT_OWNER: 'Restaurant Owner', DRIVER: 'Driver', CUSTOMER: 'Customer', ADMIN: 'Admin' };
const STATUS_LABEL = { PENDING_APPROVAL: 'Pending', ACTIVE: 'Active', REJECTED: 'Rejected', DEACTIVATED: 'Deactivated' };
const STATUS_CLASS = { PENDING_APPROVAL: 'st-pending', ACTIVE: 'st-active', REJECTED: 'st-rejected', DEACTIVATED: 'st-deactivated' };
const MAX_ATTEMPTS = 3;

let tab = 'pending';      // 'pending' or 'all'
let roleFilter = '';
let users = [];           // current list for the active tab
let pendingTotal = 0;
let rejectId = null;
let rejectModal = null;

const $ = id => document.getElementById(id);

// API data is never parsed as HTML: nodes are built with textContent.
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function initials(name) {
  return (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
}

function showAlert(message, type) {
  const box = $('alert-box');
  box.replaceChildren();
  if (!message) return;
  const a = el('div', 'alert alert-' + type + ' py-2 small', message);
  box.appendChild(a);
}

async function load() {
  showAlert('');
  try {
    if (tab === 'pending') {
      const q = roleFilter ? '?role=' + roleFilter : '';
      users = await api.get(APPROVALS_API + q);
      if (!roleFilter) pendingTotal = users.length;
    } else {
      const q = roleFilter ? '?role=' + roleFilter : '';
      users = await api.get(USERS_API + q);
    }
    render();
  } catch (err) {
    users = [];
    render();
    const isAuthErr = /^(401|403)\b/.test(err.message || '');
    showAlert(
      isAuthErr
        ? 'Admin login required (' + err.message + '). Please sign in as an admin.'
        : 'Could not load users (' + err.message + '). Is the backend running on port 8080?',
      'danger'
    );
  }
}

async function refreshPendingCount() {
  try {
    pendingTotal = (await api.get(APPROVALS_API)).length;
    updateCounts();
  } catch (e) { /* the count is cosmetic */ }
}

function updateCounts() {
  $('pending-count').textContent = pendingTotal;
  $('action-items').textContent = pendingTotal + ' action items';
  $('all-count').textContent = tab === 'all' ? users.length : '';
}

function visibleUsers() {
  const q = $('search').value.trim().toLowerCase();
  return users.filter(u => !q ||
    [u.fullName, u.email, u.phone].some(v => (v || '').toLowerCase().includes(q)));
}

function actionButtons(u, small) {
  const wrap = el('div', 'd-flex gap-2' + (small ? '' : ' justify-content-end'));
  if (u.status !== 'PENDING_APPROVAL') return wrap;
  const cls = small ? 'flex-fill py-2' : 'px-3';
  const reject = el('button', 'btn btn-sm btn-reject ' + cls, 'Reject');
  reject.type = 'button';
  reject.addEventListener('click', () => openReject(u));
  const approve = el('button', 'btn btn-sm btn-loqma ' + cls, 'Approve');
  approve.type = 'button';
  approve.addEventListener('click', () => approve_(u, approve));
  // Mobile design has Reject first, desktop has Approve first.
  if (small) wrap.append(reject, approve); else wrap.append(approve, reject);
  return wrap;
}

function attemptNode(u) {
  const n = Math.min((u.reapplicationAttempts || 0) + 1, MAX_ATTEMPTS);
  const text = 'Attempt ' + n + ' of ' + MAX_ATTEMPTS;
  return el('span', n > 1 ? 'attempt-warn' : 'text-muted', text);
}

function render() {
  const list = visibleUsers();
  const rows = $('appr-rows');
  const cards = $('appr-cards');
  rows.replaceChildren();
  cards.replaceChildren();

  if (list.length === 0) {
    const tr = document.createElement('tr');
    const td = el('td', 'text-muted p-4', tab === 'pending' ? 'No pending applications.' : 'No users found.');
    td.colSpan = 5;
    tr.appendChild(td);
    rows.appendChild(tr);
    cards.appendChild(el('div', 'text-muted p-3', tab === 'pending' ? 'No pending applications.' : 'No users found.'));
  }

  list.forEach(u => {
    // Desktop row
    const tr = document.createElement('tr');
    const who = el('td');
    const flex = el('div', 'd-flex align-items-center gap-2');
    flex.appendChild(el('span', 'avatar', initials(u.fullName)));
    const nm = document.createElement('div');
    nm.appendChild(el('div', 'fw-semibold', u.fullName));
    nm.appendChild(el('span', 'role-chip', ROLE_LABEL[u.role] || u.role));
    flex.appendChild(nm);
    who.appendChild(flex);
    tr.appendChild(who);

    const contact = el('td');
    contact.appendChild(el('div', '', u.email || '-'));
    contact.appendChild(el('div', 'text-muted', u.phone || '-'));
    tr.appendChild(contact);

    const st = el('td');
    st.appendChild(el('span', 'st ' + (STATUS_CLASS[u.status] || ''), STATUS_LABEL[u.status] || u.status));
    if (u.status === 'REJECTED' && u.rejectionReason) st.appendChild(el('div', 'small text-muted', u.rejectionReason));
    tr.appendChild(st);

    const at = el('td');
    at.appendChild(attemptNode(u));
    tr.appendChild(at);

    const act = el('td', 'text-end');
    act.appendChild(actionButtons(u, false));
    tr.appendChild(act);
    rows.appendChild(tr);

    // Mobile card
    const card = el('div', 'appr-mcard');
    const top = el('div', 'd-flex justify-content-between align-items-start');
    const left = document.createElement('div');
    left.appendChild(el('div', 'fw-semibold', u.fullName));
    left.appendChild(el('span', 'role-chip', ROLE_LABEL[u.role] || u.role));
    top.appendChild(left);
    top.appendChild(attemptNode(u));
    card.appendChild(top);
    const info = el('div', 'info my-2');
    const details = [['Email', u.email || '-'], ['Phone', u.phone || '-'], ['Status', STATUS_LABEL[u.status] || u.status]];
    if (u.status === 'REJECTED' && u.rejectionReason) details.push(['Reason', u.rejectionReason]);
    details.forEach(([k, v]) => {
      const d = document.createElement('div');
      d.appendChild(el('span', '', k));
      d.appendChild(el('span', 'fw-semibold', v));
      info.appendChild(d);
    });
    card.appendChild(info);
    card.appendChild(actionButtons(u, true));
    cards.appendChild(card);
  });

  $('appr-footer').textContent = tab === 'pending'
    ? 'Showing ' + list.length + ' pending verification requests'
    : 'Showing ' + list.length + ' users';
  $('rule-note').classList.toggle('d-none', tab !== 'pending');
  updateCounts();
}
async function approve_(u, btn) {
  btn.disabled = true;
  try {
    await api.request('PATCH', APPROVALS_API + '/' + encodeURIComponent(u.id) + '/approve');
    showAlert(u.fullName + ' approved.', 'success');
    await load();
    refreshPendingCount();
  } catch (err) {
    btn.disabled = false;
    showAlert('Could not approve (' + err.message + ').', 'danger');
  }
}

function openReject(u) {
  rejectId = u.id;
  $('reject-sub').textContent = 'Select a verified reason for ' + u.fullName + '.';
  document.querySelector('input[name="reason"][value="Incomplete documents"]').checked = true;
  $('reason-other').value = '';
  $('reason-other').classList.add('d-none');
  $('reject-err').classList.add('d-none');
  rejectModal.show();
}

async function confirmReject() {
  const choice = document.querySelector('input[name="reason"]:checked').value;
  const reason = choice === 'Other' ? $('reason-other').value.trim() : choice;
  const err = $('reject-err');
  if (!reason) {
    err.textContent = 'Please write the reason.';
    err.classList.remove('d-none');
    return;
  }
  const btn = $('reject-confirm');
  btn.disabled = true;
  try {
    await api.request('PATCH', APPROVALS_API + '/' + encodeURIComponent(rejectId) + '/reject', { reason });
    rejectModal.hide();
    showAlert('Application rejected.', 'success');
    await load();
    refreshPendingCount();
  } catch (e) {
    err.textContent = 'Could not reject (' + e.message + ').';
    err.classList.remove('d-none');
  } finally {
    btn.disabled = false;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  rejectModal = new bootstrap.Modal($('reject-modal'));

  document.querySelectorAll('#appr-tabs button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#appr-tabs button').forEach(x => x.classList.toggle('on', x === b));
    tab = b.dataset.tab;
    load();
  }));
  document.querySelectorAll('#role-filter button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#role-filter button').forEach(x => x.classList.toggle('active', x === b));
    roleFilter = b.dataset.role;
    load();
  }));
  $('search').addEventListener('input', render);
  document.querySelectorAll('input[name="reason"]').forEach(r => r.addEventListener('change', () => {
    $('reason-other').classList.toggle('d-none', r.value !== 'Other' || !r.checked);
  }));
  $('reject-confirm').addEventListener('click', confirmReject);

  load();
  if (tab !== 'pending') refreshPendingCount();
});