// Review page for drivers / restaurant owners whose account is not active yet.
//   GET  /api/auth/review/status   -> { status, attemptsUsed, maxAttempts, rejectionReason, canRetry }
//   POST /api/auth/review/retry    -> same shape (sends a rejected application back to the admin)
// Both need "Authorization: Bearer <reviewToken>", the short-lived token that login.js
// stores in sessionStorage when the login answer is 403 pending / rejected.

const REVIEW_TOKEN_KEY = "loqma_review_token";
const POLL_MS = 30000; // while pending, quietly check again every 30 seconds

const $ = (id) => document.getElementById(id);
const els = {
  notice: $("notice"),
  icon: $("icon"),
  title: $("title"),
  msg: $("msg"),
  pips: $("pips"),
  attemptLabel: $("attemptLabel"),
  retryBtn: $("retryBtn"),
  retryText: $("retryText"),
  spinner: $("spinner"),
  refreshBtn: $("refreshBtn"),
  loginLink: $("loginLink"),
};

let pollTimer = null;

function showNotice(type, text) {
  els.notice.className = "notice notice-" + type;
  els.notice.textContent = text;
}
function hideNotice() {
  els.notice.className = "notice d-none";
}
function show(el, on) {
  el.classList.toggle("d-none", !on);
}

async function call(method, path) {
  const token = sessionStorage.getItem(REVIEW_TOKEN_KEY);
  if (!token) throw Object.assign(new Error("no token"), { code: "NO_TOKEN" });
  const res = await fetch(API_BASE_URL + path, {
    method,
    headers: { Authorization: "Bearer " + token },
  });
  if (res.status === 401) throw Object.assign(new Error("expired"), { code: "NO_TOKEN" });
  if (!res.ok) {
    let message = "";
    try { message = (await res.json()).message || ""; } catch (_) { /* ignore */ }
    throw Object.assign(new Error(message || "Request failed"), { code: "HTTP" });
  }
  return res.json();
}

function renderPips(s) {
  els.pips.replaceChildren();
  for (let i = 1; i <= s.maxAttempts; i++) {
    const pip = document.createElement("span");
    let cls = "pip";
    if (s.status === "BLOCKED") cls += " fail";
    else if (i < s.attemptsUsed || (i === s.attemptsUsed && s.status === "REJECTED")) cls += " fail";
    else if (i === s.attemptsUsed) cls += " used";
    pip.className = cls;
    els.pips.appendChild(pip);
  }
}

function setIcon(kind, bsIcon) {
  els.icon.className = "review-icon " + kind;
  els.icon.innerHTML = '<i class="bi ' + bsIcon + '"></i>';
}

function render(s) {
  hideNotice();
  clearInterval(pollTimer);
  show(els.retryBtn, false);
  show(els.refreshBtn, false);
  show(els.loginLink, false);
  const left = s.maxAttempts - s.attemptsUsed;

  if (s.status === "ACTIVE") {
    sessionStorage.removeItem(REVIEW_TOKEN_KEY);
    setIcon("approved", "bi-check-circle");
    els.title.textContent = "You're approved!";
    els.msg.textContent = "Your account is active now. Log in to get started.";
    show(els.pips, false);
    show(els.attemptLabel, false);
    show(els.loginLink, true);
    return;
  }

  if (s.status === "BLOCKED") {
    sessionStorage.removeItem(REVIEW_TOKEN_KEY);
    setIcon("blocked", "bi-slash-circle");
    els.title.textContent = "Account blocked";
    els.msg.textContent =
      "Your application was rejected " + s.maxAttempts + " times, so this account is blocked. Please contact Loqma support.";
    renderPips(s);
    show(els.pips, true);
    els.attemptLabel.textContent = "All " + s.maxAttempts + " attempts used";
    show(els.attemptLabel, true);
    return;
  }

  renderPips(s);
  show(els.pips, true);
  show(els.attemptLabel, true);

  if (s.status === "REJECTED") {
    setIcon("rejected", "bi-x-circle");
    els.title.textContent = "Your application was not accepted";
    const why = s.rejectionReason ? "Reason: " + s.rejectionReason + ". " : "";
    els.msg.textContent =
      why + "You can fix the issue and try again. If it is rejected " +
      (left <= 1 ? "once more" : left + " more times") + ", your account will be blocked.";
    els.attemptLabel.textContent = "Attempt " + s.attemptsUsed + " of " + s.maxAttempts + " used, " + left + " left";
    show(els.retryBtn, s.canRetry);
    return;
  }

  // PENDING_APPROVAL
  setIcon("pending", "bi-hourglass-split");
  els.title.textContent = "Your account is under review";
  els.msg.textContent = "An admin is reviewing your application. This page updates by itself, so you can leave it open.";
  els.attemptLabel.textContent = "Attempt " + s.attemptsUsed + " of " + s.maxAttempts;
  show(els.refreshBtn, true);
  pollTimer = setInterval(load, POLL_MS);
}

function sessionExpired() {
  clearInterval(pollTimer);
  window.location.href = "login.html?reason=review-expired";
}

async function load() {
  try {
    render(await call("GET", "/api/auth/review/status"));
  } catch (e) {
    if (e.code === "NO_TOKEN") return sessionExpired();
    showNotice("error", "Could not reach the server. Try again in a moment.");
  }
}

els.refreshBtn.addEventListener("click", load);

els.retryBtn.addEventListener("click", async () => {
  els.retryBtn.disabled = true;
  show(els.spinner, true);
  els.retryText.textContent = "Sending...";
  try {
    render(await call("POST", "/api/auth/review/retry"));
  } catch (e) {
    if (e.code === "NO_TOKEN") return sessionExpired();
    showNotice("error", e.message || "Could not send your application again.");
  } finally {
    els.retryBtn.disabled = false;
    show(els.spinner, false);
    els.retryText.textContent = "Try again";
  }
});

load();
