/* ==========================================================
   Loqma Driver – shared JS
   API client, formatting helpers, toast/confirm, app shell
   ========================================================== */
(function () {
  "use strict";

  /* ----------------------------------------------------------
     CONFIG – override before this script loads if needed:
     <script>window.LOQMA_CONFIG = { apiBase: 'http://localhost:8080' }</script>
     ---------------------------------------------------------- */
  const CONFIG = Object.assign(
    {
      // Where Spring Boot runs. When the pages are opened from Live Server (port 5500),
      // a file:// URL, or any non-backend port, calls go to http://localhost:8080.
      // If the pages are served by Spring Boot itself, '' (same origin) is used.
      apiBase: (function () {
        var p = window.location.port;
        return window.location.protocol === "file:" ||
          p === "5500" ||
          p === "5501" ||
          p === "3000" ||
          p === "5173"
          ? "http://localhost:8080"
          : "";
      })(),
      loginUrl: "../auth/login.html", // where logout sends the driver
      driverShare: 0.6, // driver keeps 60% of the delivery fee
      // The notifications controller was not in driver.zip, so these are assumptions.
      // Change paths/methods here to match your real controller.
      notifications: {
        list: { method: "GET", path: "/api/notifications" },
        unreadCount: { method: "GET", path: "/api/notifications/unread-count" },
        markRead: { method: "PATCH", path: "/api/notifications/{id}/read" },
        markAllRead: { method: "PATCH", path: "/api/notifications/read-all" },
        clearAll: { method: "DELETE", path: "/api/notifications" },
      },
    },
    window.LOQMA_CONFIG || {},
  );

  /* ---------------- Icons (Lucide-style, inline) ---------------- */
  const ICONS = {
    inbox:
      '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    bike: '<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
    wallet:
      '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    "check-circle": '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    "check-check":
      '<path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/>',
    phone:
      '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    "map-pin":
      '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    store:
      '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/>',
    clock:
      '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    alert:
      '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    package:
      '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    banknote:
      '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
    navigation: '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    trash:
      '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5"/>',
    message:
      '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    utensils:
      '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    logout:
      '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
    wifi: '<path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><path d="M12 20h.01"/>',
  };
  function icon(name, cls) {
    const body = ICONS[name] || ICONS.bell;
    return (
      '<svg class="ico ' +
      (cls || "") +
      '" viewBox="0 0 24 24" aria-hidden="true">' +
      body +
      "</svg>"
    );
  }
  function hydrateIcons(root) {
    (root || document).querySelectorAll("i[data-icon]").forEach(function (el) {
      el.outerHTML = icon(el.dataset.icon, el.dataset.class);
    });
  }

  /* ---------------- Helpers ---------------- */
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[c];
    });
  }
  const moneyFmt = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  function money(n) {
    return "EGP " + moneyFmt.format(Number(n) || 0);
  }
  function num(n, d) {
    return (Number(n) || 0).toFixed(d == null ? 1 : d);
  }

  // Accepts ISO strings or Jackson array timestamps [y,m,d,h,mi,s]
  function parseDate(v) {
    if (!v) return null;
    if (Array.isArray(v))
      return new Date(v[0], v[1] - 1, v[2], v[3] || 0, v[4] || 0, v[5] || 0);
    const d = new Date(v);
    return isNaN(d) ? null : d;
  }
  const pad = function (n) {
    return String(n).padStart(2, "0");
  };
  function hhmm(d) {
    return pad(d.getHours()) + ":" + pad(d.getMinutes());
  }
  function sameDay(a, b) {
    return a.toDateString() === b.toDateString();
  }
  const MONTHS = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  function fmtWhen(v) {
    const d = parseDate(v);
    if (!d) return "";
    const now = new Date(),
      y = new Date();
    y.setDate(now.getDate() - 1);
    if (sameDay(d, now)) return "Today, " + hhmm(d);
    if (sameDay(d, y)) return "Yesterday, " + hhmm(d);
    return d.getDate() + " " + MONTHS[d.getMonth()] + ", " + hhmm(d);
  }
  function fmtDate(v) {
    const d = parseDate(v);
    if (!d) return "";
    return d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
  }
  function timeAgo(v) {
    const d = parseDate(v);
    if (!d) return "";
    const mins = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
    if (mins < 1) return "Just now";
    if (mins < 60) return mins + " min ago";
    const hrs = Math.floor(mins / 60);
    if (hrs < 24 && sameDay(d, new Date()))
      return hrs + (hrs === 1 ? " hour ago" : " hours ago");
    return fmtDate(d);
  }
  function stars(rating) {
    const r = Math.round(Number(rating) || 0);
    let out =
      '<span class="stars" role="img" aria-label="' + r + ' out of 5 stars">';
    for (let i = 1; i <= 5; i++)
      out += '<span class="' + (i <= r ? "on" : "") + '">★</span>';
    return out + "</span>";
  }
  function mapsUrl(gps) {
    if (!gps) return null;
    const m = String(gps).match(/-?\d+(\.\d+)?\s*[, ]\s*-?\d+(\.\d+)?/);
    return m
      ? "https://www.google.com/maps/dir/?api=1&destination=" +
          encodeURIComponent(m[0].replace(/\s+/g, ""))
      : null;
  }
  function copyText(text) {
    const done = function () {
      toast("Copied to clipboard", "success");
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, fail);
    } else {
      fail();
    }
    function fail() {
      const t = document.createElement("textarea");
      t.value = text;
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      try {
        document.execCommand("copy");
        done();
      } catch (e) {
        toast("Could not copy", "error");
      }
      t.remove();
    }
  }

  /* ---------------- Toast & confirm ---------------- */
  function toast(msg, type) {
    let box = document.querySelector(".toasts");
    if (!box) {
      box = document.createElement("div");
      box.className = "toasts";
      box.setAttribute("aria-live", "polite");
      document.body.appendChild(box);
    }
    const el = document.createElement("div");
    el.className = "toast " + (type || "");
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(
      function () {
        el.remove();
      },
      type === "error" ? 5500 : 3200,
    );
  }
  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      const dlg = document.createElement("dialog");
      dlg.className = "modal";
      dlg.innerHTML =
        '<div class="modal-body">' +
        (opts.icon ? '<div class="modal-ico">' + icon(opts.icon) + "</div>" : "") +
        "<h3>" +
        esc(opts.title) +
        "</h3><p>" +
        esc(opts.text || "") +
        "</p></div>" +
        '<div class="modal-actions"><button class="btn ghost" data-r="0">' +
        esc(opts.cancel || "Cancel") +
        "</button>" +
        '<button class="btn ' +
        (opts.danger ? "danger" : "primary") +
        '" data-r="1">' +
        esc(opts.confirm || "Confirm") +
        "</button></div>";
      document.body.appendChild(dlg);
      let result = false;
      dlg.addEventListener("click", function (e) {
        const b = e.target.closest("button[data-r]");
        if (b) {
          result = b.dataset.r === "1";
          dlg.close();
        }
      });
      dlg.addEventListener("close", function () {
        dlg.remove();
        resolve(result);
      });
      dlg.showModal();
    });
  }

  /* ---------------- API client ---------------- */
  class ApiError extends Error {
    constructor(status, message) {
      super(message);
      this.status = status;
    }
  }

  // FIX: the login page stores the JWT under 'loqma_token'. The old version only
  // looked for 'token' / 'accessToken' / 'jwt', so no Authorization header was
  // ever sent and every request returned 401 ("session expired").
  function token() {
    return (
      localStorage.getItem("loqma_token") ||
      localStorage.getItem("token") ||
      localStorage.getItem("accessToken") ||
      localStorage.getItem("jwt")
    );
  }

  const DEFAULT_MSG = {
    400: "The request was not valid.",
    401: "Your session has expired. Please sign in again.",
    403: "You do not have access to this.",
    404: "Not found.",
    409: "This action is not allowed right now.",
    500: "Something went wrong on our side. Try again.",
  };
  async function api(path, opts) {
    opts = opts || {};
    const url = new URL(CONFIG.apiBase + path, window.location.href);
    if (opts.query)
      Object.keys(opts.query).forEach(function (k) {
        const v = opts.query[k];
        if (v !== undefined && v !== null && v !== "")
          url.searchParams.set(k, v);
      });
    const headers = { Accept: "application/json" };
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";
    const t = token();
    if (t) headers.Authorization = "Bearer " + t;

    let res;
    try {
      res = await fetch(url.toString(), {
        method: opts.method || "GET",
        headers: headers,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        credentials: "same-origin",
      });
    } catch (e) {
      throw new ApiError(0, "Cannot reach the server. Check your connection.");
    }
    const raw = await res.text();
    let data = null;
    if (raw) {
      try {
        data = JSON.parse(raw);
      } catch (e) {
        data = raw;
      }
    }
    if (!res.ok) {
      const msg =
        (data && typeof data === "object" && (data.message || data.detail)) ||
        null;
      throw new ApiError(
        res.status,
        msg ||
          DEFAULT_MSG[res.status] ||
          "Request failed (" + res.status + ").",
      );
    }
    return data;
  }

  /* ---------------- App shell ---------------- */
  const state = { online: false, hasActive: false, ready: false };
  let resolveReady;
  const ready = new Promise(function (r) {
    resolveReady = r;
  });

  function paintSwitch() {
    const sw = document.getElementById("onlineSwitch");
    if (!sw) return;
    sw.setAttribute("aria-checked", String(state.online));
    sw.querySelector(".label").textContent = state.online
      ? "Online"
      : "Offline";
    sw.classList.toggle("locked", state.hasActive);
    sw.title = state.hasActive
      ? "Online switch is disabled until your current delivery is completed"
      : "";
  }
  function paintActiveDot() {
    document.querySelectorAll("[data-active-dot]").forEach(function (d) {
      d.hidden = !state.hasActive;
    });
  }
  function emit() {
    document.dispatchEvent(new CustomEvent("loqma:state", { detail: state }));
  }

  function setOnline(v) {
    state.online = !!v;
    paintSwitch();
    emit();
  }
  function setHasActive(v) {
    state.hasActive = !!v;
    paintSwitch();
    paintActiveDot();
    emit();
  }

  async function toggleOnline() {
    const sw = document.getElementById("onlineSwitch");
    if (state.hasActive) {
      toast("You cannot go offline during a delivery", "error");
      return;
    }
    sw.classList.add("busy");
    try {
      const r = await api("/api/driver/availability", {
        method: "PUT",
        body: { online: !state.online },
      });
      setOnline(r.online);
      toast(r.online ? "You are online" : "You are offline", "success");
    } catch (e) {
      toast(e.message, "error");
    } finally {
      sw.classList.remove("busy");
    }
  }

  function setBell(count) {
    const b = document.getElementById("bellBadge");
    if (!b) return;
    b.hidden = !(count > 0);
    b.textContent = count > 99 ? "99+" : count;
  }
  async function refreshBell() {
    const cfg = CONFIG.notifications.unreadCount;
    try {
      const r = await api(cfg.path, { method: cfg.method });
      setBell(
        typeof r === "number"
          ? r
          : (r && (r.count != null ? r.count : r.unread)) || 0,
      );
    } catch (e) {
      /* endpoint optional – keep the bell quiet */
    }
  }


  /* ---------------- Profile menu + logout ---------------- */
  const SESSION_KEYS = [
    "loqma_token", "token", "accessToken", "jwt",
    "loqma_role", "loqma_id", "loqma_name", "userName", "name",
  ];
  function driverName() {
    return (
      localStorage.getItem("loqma_name") ||
      localStorage.getItem("userName") ||
      localStorage.getItem("name") ||
      "Driver"
    );
  }
  function paintMenuStatus() {
    const el = document.getElementById("menuStatus");
    if (!el) return;
    el.classList.toggle("on", state.online);
    el.querySelector("span").textContent = state.online ? "Online" : "Offline";
  }
  async function logout() {
    const ok = await confirmDialog({
      title: "Log out?",
      text: state.hasActive
        ? "You still have an active delivery. You can log back in any time to continue it."
        : "You will stop receiving new orders until you sign in again.",
      confirm: "Log out",
      icon: "logout",
      danger: true,
    });
    if (!ok) return;
    const btn = document.getElementById("logoutBtn");
    if (btn) btn.disabled = true;
    // Best effort: go offline so customers/orders are not routed to a signed-out driver.
    if (state.online && !state.hasActive) {
      try {
        await Promise.race([
          api("/api/driver/availability", { method: "PUT", body: { online: false } }),
          new Promise(function (_, rej) { setTimeout(rej, 2500); }),
        ]);
      } catch (e) { /* never block logout on this */ }
    }
    SESSION_KEYS.forEach(function (k) { localStorage.removeItem(k); });
    sessionStorage.removeItem("loqma_review_token");
    window.location.replace(CONFIG.loginUrl);
  }
  function buildProfileMenu() {
    const who = document.querySelector(".who");
    if (!who) return;
    const name = driverName();
    who.innerHTML =
      '<button class="who-btn" id="profileBtn" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="profileMenu">' +
      '<span class="avatar" id="avatarMini"></span>' +
      '<span class="name" id="driverName"></span>' +
      icon("chevron-down", "caret") +
      "</button>" +
      '<div class="menu" id="profileMenu" role="menu" aria-label="Account" hidden>' +
      '<div class="menu-head"><span class="avatar lg" id="avatarLg"></span><div>' +
      '<b id="menuName"></b><small>Delivery driver</small>' +
      '<span class="menu-status" id="menuStatus"><i></i><span>Offline</span></span>' +
      "</div></div>" +
      '<div class="menu-list">' +
      '<a class="menu-item" role="menuitem" href="earnings.html">' + icon("wallet") + "<span>Earnings</span></a>" +
      '<a class="menu-item" role="menuitem" href="notifications.html">' + icon("bell") + "<span>Notifications</span></a>" +
      '<div class="menu-sep" role="separator"></div>' +
      '<button class="menu-item danger" role="menuitem" type="button" id="logoutBtn">' + icon("logout") + "<span>Log out</span></button>" +
      "</div></div>";
    const initial = name.trim().charAt(0) || "D";
    document.getElementById("driverName").textContent = name;
    document.getElementById("menuName").textContent = name;
    document.getElementById("avatarMini").textContent = initial;
    document.getElementById("avatarLg").textContent = initial;

    const btn = document.getElementById("profileBtn");
    const menu = document.getElementById("profileMenu");
    function open(v) {
      menu.hidden = !v;
      btn.setAttribute("aria-expanded", String(v));
      if (v) paintMenuStatus();
    }
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      open(menu.hidden);
    });
    document.addEventListener("click", function (e) {
      if (!menu.hidden && !who.contains(e.target)) open(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !menu.hidden) {
        open(false);
        btn.focus();
      }
    });
    menu.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const items = Array.prototype.slice.call(menu.querySelectorAll(".menu-item"));
      const i = items.indexOf(document.activeElement);
      const n = e.key === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
      items[n].focus();
    });
    document.getElementById("logoutBtn").addEventListener("click", function () {
      open(false);
      logout();
    });
    document.addEventListener("loqma:state", paintMenuStatus);
  }

  async function initShell() {
    buildProfileMenu();
    hydrateIcons();
    const sw = document.getElementById("onlineSwitch");
    if (sw) sw.addEventListener("click", toggleOnline);

    const res = await Promise.allSettled([
      api("/api/driver/availability"),
      api("/api/driver/orders/active"),
    ]);
    if (res[0].status === "fulfilled") state.online = !!res[0].value.online;
    state.hasActive = res[1].status === "fulfilled";
    state.ready = true;
    paintSwitch();
    paintActiveDot();
    resolveReady(state);
    emit();

    refreshBell();
    setInterval(function () {
      if (!document.hidden) refreshBell();
    }, 30000);
  }

  /* Run a loader now and then on an interval, only while the tab is visible */
  function poll(fn, ms) {
    setInterval(function () {
      if (!document.hidden) fn();
    }, ms);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) fn();
    });
  }

  window.Loqma = {
    CONFIG: CONFIG,
    api: api,
    ApiError: ApiError,
    state: state,
    ready: ready,
    setOnline: setOnline,
    setHasActive: setHasActive,
    setBell: setBell,
    refreshBell: refreshBell,
    icon: icon,
    hydrateIcons: hydrateIcons,
    esc: esc,
    money: money,
    num: num,
    parseDate: parseDate,
    fmtWhen: fmtWhen,
    fmtDate: fmtDate,
    timeAgo: timeAgo,
    hhmm: hhmm,
    stars: stars,
    mapsUrl: mapsUrl,
    copyText: copyText,
    toast: toast,
    confirm: confirmDialog,
    poll: poll,
    logout: logout,
  };

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", initShell);
  else initShell();
})();
