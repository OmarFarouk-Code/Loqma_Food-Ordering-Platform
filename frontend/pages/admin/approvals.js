// Backend (AdminApprovalController / UserManagementController):
//   GET   /api/admin/approvals?role=DRIVER      -> pending users
//   GET   /api/admin/approvals/{id}             -> one applicant and optional restaurant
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
let listVersion = 0;
let reviewVersion = 0;
let applicant = null;
let applicantModal = null;
let reviewing = false;
let saving = false;
let reviewTrigger = null;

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
  const version = ++listVersion;
  showAlert('');
  try {
    const q = roleFilter ? '?role=' + encodeURIComponent(roleFilter) : '';
    const result = await api.get((tab === 'pending' ? APPROVALS_API : USERS_API) + q);
    if (version !== listVersion) return;
    users = result;
    if (tab === 'pending' && !roleFilter) pendingTotal = users.length;
    render();
  } catch (err) {
    if (version !== listVersion) return;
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

function detailsButton(u, small) {
  const button = el('button', 'btn btn-sm btn-outline-secondary ' + (small ? 'w-100 py-2' : 'px-3'), 'View details');
  button.type = 'button';
  button.setAttribute('aria-label', 'View details for ' + u.fullName);
  button.addEventListener('click', () => openApplicant(u.id, button));
  return button;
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
    act.appendChild(detailsButton(u, false));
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
    card.appendChild(detailsButton(u, true));
    cards.appendChild(card);
  });

  $('appr-footer').textContent = tab === 'pending'
    ? 'Showing ' + list.length + ' pending verification requests'
    : 'Showing ' + list.length + ' users';
  $('rule-note').classList.toggle('d-none', tab !== 'pending');
  updateCounts();
}
function showRejectPanel(show) {
  $('applicant-title').textContent = show ? 'Reject application' : 'Applicant details';
  $('applicant-details').classList.toggle('d-none', show);
  $('applicant-reject-panel').classList.toggle('d-none', !show);
  $('applicant-actions').classList.toggle('d-none', show || applicant?.status !== 'PENDING_APPROVAL');
}

function detailFields(fields) {
  const list = el('dl', 'appr-details');
  for (const [label, value, wide] of fields) {
    const field = el('div', wide ? 'appr-details-wide' : '');
    field.append(el('dt', '', label), el('dd', '', value || 'Not provided'));
    list.appendChild(field);
  }
  return list;
}

function renderApplicant(u) {
  const panel = $('applicant-details');
  panel.replaceChildren(el('h3', 'h6 fw-bold mb-3', 'Application'));
  const fields = [
    ['Name', u.fullName, true], ['Role', ROLE_LABEL[u.role] || u.role],
    ['Status', STATUS_LABEL[u.status] || u.status], ['Email', u.email], ['Phone', u.phone],
    ['Attempt', attemptNode(u).textContent]
  ];
  if (u.rejectionReason) fields.push(['Rejection reason', u.rejectionReason, true]);
  panel.appendChild(detailFields(fields));
  if (u.restaurant) {
    const r = u.restaurant;
    panel.append(
      el('h3', 'h6 fw-bold border-top pt-3 mt-3 mb-3', 'Restaurant'),
      detailFields([
        ['Restaurant name', r.name], ['Branch', r.branch], ['Cuisine', r.cuisine],
        ['Restaurant phone', r.phone], ['Address', r.address, true], ['GPS location', r.gpsLocation, true]
      ])
    );
  }
}

async function openApplicant(id, trigger) {
  if (!id || reviewing || saving) return;
  const version = ++reviewVersion;
  reviewing = true;
  reviewTrigger = trigger;
  applicant = null;
  showRejectPanel(false);
  const panel = $('applicant-details');
  panel.replaceChildren(el('p', 'text-muted mb-0', 'Loading application...'));
  applicantModal.show();
  try {
    const value = await api.get(APPROVALS_API + '/' + encodeURIComponent(id));
    if (version !== reviewVersion) return;
    if (!value || value.id !== id || !value.status) throw new Error('Invalid application details');
    renderApplicant(value);
    applicant = value;
    showRejectPanel(false);
  } catch (err) {
    if (version !== reviewVersion) return;
    applicant = null;
    showRejectPanel(false);
    panel.replaceChildren(el('p', 'alert alert-danger mb-0', 'Could not load this application. Close and try again.'));
  }
}

function setSaving(value) {
  saving = value;
  for (const id of ['applicant-close', 'applicant-approve', 'applicant-reject', 'reject-confirm', 'reject-back', 'reason-other']) {
    $(id).disabled = value;
  }
  document.querySelectorAll('input[name="reason"]').forEach(input => { input.disabled = value; });
}

async function submitDecision(action, body) {
  if (!applicant || applicant.status !== 'PENDING_APPROVAL' || saving) return;
  const u = applicant;
  setSaving(true);
  try {
    await api.request('PATCH', APPROVALS_API + '/' + encodeURIComponent(u.id) + '/' + action, body);
  } catch (error) {
    const message = 'Could not ' + action + ' this application. It may have changed; close and reopen it before trying again.';
    if (action === 'reject') {
      $('reject-err').textContent = message;
      $('reject-err').classList.remove('d-none');
    } else {
      $('applicant-details').prepend(el('div', 'alert alert-danger appr-decision-error', message));
    }
    setSaving(false);
    // A timed-out request might still have succeeded. Do not submit again from an old view.
    applicant = null;
    $('applicant-actions').classList.add('d-none');
    $('reject-confirm').disabled = true;
    $('reject-back').disabled = true;
    return;
  }
  setSaving(false);
  applicant = null;
  applicantModal.hide();
  await load();
  showAlert(action === 'approve' ? u.fullName + ' approved.' : 'Application rejected.', 'success');
  refreshPendingCount();
}

function openReject() {
  if (!applicant || applicant.status !== 'PENDING_APPROVAL' || saving) return;
  $('reject-sub').textContent = 'Select a verified reason for ' + applicant.fullName + '.';
  const defaultReason = document.querySelector('input[name="reason"][value="Incomplete documents"]');
  defaultReason.checked = true;
  $('reason-other').value = '';
  $('reason-other').classList.add('d-none');
  $('reject-err').classList.add('d-none');
  showRejectPanel(true);
  defaultReason.focus();
}

function confirmReject() {
  const choice = document.querySelector('input[name="reason"]:checked')?.value;
  const reason = choice === 'Other' ? $('reason-other').value.trim() : choice;
  if (!reason) {
    $('reject-err').textContent = 'Please write the reason.';
    $('reject-err').classList.remove('d-none');
    $('reason-other').focus();
    return;
  }
  $('reject-err').classList.add('d-none');
  submitDecision('reject', { reason });
}

document.addEventListener('DOMContentLoaded', () => {
  const modal = $('applicant-modal');
  applicantModal = new bootstrap.Modal(modal);
  modal.addEventListener('hide.bs.modal', event => {
    if (saving) event.preventDefault();
    else ++reviewVersion;
  });
  modal.addEventListener('hidden.bs.modal', () => {
    reviewing = false;
    applicant = null;
    $('applicant-details').replaceChildren();
    $('reject-sub').textContent = '';
    $('reason-other').value = '';
    $('reject-err').textContent = '';
    setSaving(false);
    if (reviewTrigger?.isConnected) reviewTrigger.focus();
    else $('search').focus();
    reviewTrigger = null;
  });
  $('applicant-approve').addEventListener('click', () => submitDecision('approve'));
  $('applicant-reject').addEventListener('click', openReject);
  $('reject-back').addEventListener('click', () => {
    showRejectPanel(false);
    $('applicant-reject').focus();
  });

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