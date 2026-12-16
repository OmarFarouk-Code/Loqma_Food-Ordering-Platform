/* Customer notifications page (NotificationController: /api/notifications) */
(() => {
  const BASE =
    typeof API_BASE_URL !== "undefined"
      ? API_BASE_URL
      : "http://localhost:8080";
  const $ = (id) => document.getElementById(id);
  const feed = $("feed"),
    markAll = $("mark-all"),
    clearAll = $("clear-all");
  const dialog = $("clear-dialog"),
    errorBox = $("action-error");
  let items = [],
    loaded = false,
    busy = false;

  async function request(method, path) {
    const res = await fetch(BASE + path, {
      method,
      headers: {
        Authorization: `Bearer ${localStorage.getItem("loqma_token")}`,
      },
    });
    if (!res.ok)
      throw Object.assign(new Error(`Request failed (${res.status})`), {
        status: res.status,
      });
    return res.json();
  }

  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  // The backend sends "accepted" (NotificationService) or "order-accepted" (OrderNotifier).
  const ICONS = {
    placed: "receipt_long",
    accepted: "check_circle",
    preparing: "skillet",
    ready: "takeout_dining",
    picked_up: "two_wheeler",
    delivered: "task_alt",
    rejected: "cancel",
    declined: "cancel",
    cancelled: "cancel",
  };
  const iconFor = (icon) =>
    ICONS[String(icon || "").replace(/^order-/, "")] || "notifications";

  function when(value) {
    const d = new Date(value);
    if (!value || isNaN(d)) return "";
    const time = d.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === new Date().toDateString()) return `Today, ${time}`;
    if (d.toDateString() === yesterday.toDateString())
      return `Yesterday, ${time}`;
    return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, ${time}`;
  }

  function state(title, text, action = "") {
    feed.innerHTML = `<div class="notif-state"><h2>${title}</h2><p>${esc(text)}</p>${action}</div>`;
  }

  function render() {
    const unread = items.filter((n) => !n.isRead).length;
    $("unread-text").textContent = unread
      ? `${unread} unread ${unread === 1 ? "notification" : "notifications"}`
      : "You’re all caught up";
    markAll.disabled = busy || !unread;
    clearAll.disabled = busy || !items.length;
    window.LoqmaNavbar?.setNotifBadge(unread);

    if (!items.length)
      return state(
        "No notifications yet",
        "Updates about your orders will show up here.",
      );

    feed.innerHTML = items
      .map((n) => {
        // Only order notifications are clickable; the API has no "mark one as read" endpoint.
        const tag = n.orderId ? "a" : "div";
        const href = n.orderId ? ' href="orders.html"' : "";
        const meta = [n.restaurantName, when(n.timestamp)]
          .filter(Boolean)
          .map(esc)
          .join(" · ");
        return `<${tag} class="notif${n.isRead ? "" : " is-unread"}"${href}>
        <span class="notif-ico"><span class="material-symbols-outlined" aria-hidden="true">${iconFor(n.icon)}</span></span>
        <span class="notif-body">
          <span class="notif-title">${esc(n.title)}</span>
          <span class="notif-text">${esc(n.text)}</span>
          <span class="notif-meta">${meta}</span>
        </span>
        ${n.isRead ? "" : '<span class="notif-dot" role="img" aria-label="Unread"></span>'}
      </${tag}>`;
      })
      .join("");
  }

  function signedOut() {
    $("unread-text").textContent = "";
    markAll.disabled = clearAll.disabled = true;
    state(
      "Log in to see your notifications",
      "Your order updates are saved to your account.",
      '<a class="notif-btn" href="../../pages/auth/login.html">Log in</a>',
    );
  }

  async function load() {
    if (!localStorage.getItem("loqma_token")) return signedOut();
    if (busy) return;
    try {
      const data = await request("GET", "/api/notifications");
      if (busy) return;
      items = data;
      loaded = true;
      render();
    } catch (e) {
      if (e.status === 401) return signedOut();
      if (loaded) return;
      $("unread-text").textContent = "";
      state(
        "Couldn’t load notifications",
        e.message,
        '<button type="button" class="notif-btn" id="retry">Try again</button>',
      );
    }
  }

  async function act(method, path, next) {
    busy = true;
    errorBox.hidden = true;
    markAll.disabled = clearAll.disabled = true;
    try {
      await request(method, path);
      items = next(items);
    } catch (e) {
      errorBox.textContent = `That didn’t work. ${e.message}. Please try again.`;
      errorBox.hidden = false;
    }
    busy = false;
    render();
  }

  markAll.addEventListener("click", () =>
    act("PATCH", "/api/notifications/read-all", (list) =>
      list.map((n) => ({ ...n, isRead: true })),
    ),
  );
  clearAll.addEventListener("click", () => {
    dialog.returnValue = "";
    dialog.showModal();
  });
  dialog.addEventListener("close", () => {
    if (dialog.returnValue === "clear")
      act("DELETE", "/api/notifications", () => []);
  });
  feed.addEventListener("click", (e) => e.target.closest("#retry") && load());

  load();
  setInterval(() => !document.hidden && load(), 30000);
})();
