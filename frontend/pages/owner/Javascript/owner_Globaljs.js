const API_BASE_URL = "http://localhost:8080";
const LOGIN_PAGE_URL = "../../auth/login.html";

const GLOBAL_HOURS_API = `${API_BASE_URL}/api/owner/operating-hours`;
const GLOBAL_RESTAURANT_API = `${API_BASE_URL}/api/owner/restaurant`;
const STORE_STATUS_STORAGE_KEY = "loqma_store_open";
const OWNER_NAME_STORAGE_KEY = "loqma_owner_name";
const BRANCH_NAME_STORAGE_KEY = "loqma_branch_name";

(function enforceOwnerAuth() {
  const token = localStorage.getItem("loqma_token");
  const role = localStorage.getItem("loqma_role");

  if (!token || role !== "RESTAURANT_OWNER") {
    localStorage.removeItem("loqma_token");
    localStorage.removeItem("loqma_role");
    localStorage.removeItem("loqma_id");
    localStorage.removeItem("loqma_name");
    window.location.replace(`${LOGIN_PAGE_URL}?reason=login-required`);
  }
})();

function getGlobalHeaders(isJson = true) {
  const headers = { Accept: "application/json" };
  if (isJson) {
    headers["Content-Type"] = "application/json";
  }
  const token = localStorage.getItem("loqma_token");
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

function logoutOwner() {
  localStorage.removeItem("loqma_token");
  localStorage.removeItem("loqma_role");
  localStorage.removeItem("loqma_id");
  localStorage.removeItem("loqma_name");
  localStorage.removeItem(OWNER_NAME_STORAGE_KEY);
  localStorage.removeItem(BRANCH_NAME_STORAGE_KEY);
  localStorage.removeItem(STORE_STATUS_STORAGE_KEY);
  window.location.replace(LOGIN_PAGE_URL);
}

function applyGlobalNavbarProfile(ownerName, branchName) {
  if (ownerName) {
    localStorage.setItem(OWNER_NAME_STORAGE_KEY, ownerName);
    localStorage.setItem("loqma_name", ownerName);
    document
      .querySelectorAll("#navbarOwnerName, .username .fs-6")
      .forEach((el) => {
        el.textContent = ownerName;
      });
  }
  if (branchName) {
    localStorage.setItem(BRANCH_NAME_STORAGE_KEY, branchName);
    document.querySelectorAll(".branch-name").forEach((el) => {
      el.textContent = branchName;
    });
  }
}

async function loadGlobalOwnerProfile() {
  const cachedOwner =
    localStorage.getItem(OWNER_NAME_STORAGE_KEY) ||
    localStorage.getItem("loqma_name");
  const cachedBranch = localStorage.getItem(BRANCH_NAME_STORAGE_KEY);
  if (cachedOwner || cachedBranch) {
    applyGlobalNavbarProfile(cachedOwner, cachedBranch);
  }

  try {
    const response = await fetch(GLOBAL_RESTAURANT_API, {
      method: "GET",
      headers: getGlobalHeaders(),
      cache: "no-store",
    });

    if (response.status === 401 || response.status === 403) {
      logoutOwner();
      return;
    }
    if (!response.ok) return;

    const data = await response.json();
    const displayBranch =
      data.name && data.branch
        ? `${data.name} - ${data.branch}`
        : data.branch || data.name || "";
    applyGlobalNavbarProfile(data.ownerName || "Owner", displayBranch);
  } catch (err) {
    console.warn("Global profile fetch skipped:", err.message);
  }
}

function applyGlobalStoreStatus(isOpen) {
  const openState = Boolean(isOpen);
  localStorage.setItem(STORE_STATUS_STORAGE_KEY, String(openState));

  document.querySelectorAll("#storeStatusPill").forEach((pill) => {
    pill.classList.toggle("is-closed", !openState);
  });

  document.querySelectorAll("#statusText").forEach((label) => {
    label.textContent = openState ? "Open now" : "Closed";
  });

  document.querySelectorAll("#openStatusToggle").forEach((toggle) => {
    toggle.checked = openState;
  });
}
window.syncStatus = applyGlobalStoreStatus;

async function loadGlobalStoreStatus() {
  const cached = localStorage.getItem(STORE_STATUS_STORAGE_KEY);
  if (cached !== null) {
    applyGlobalStoreStatus(cached === "true");
  }
  try {
    const response = await fetch(GLOBAL_HOURS_API, {
      method: "GET",
      headers: getGlobalHeaders(),
      cache: "no-store",
    });

    if (!response.ok) return;

    const data = await response.json();
    if (typeof data.open === "boolean") {
      applyGlobalStoreStatus(data.open);
    }
  } catch (err) {
    console.warn("Global status fetch skipped:", err.message);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  loadGlobalOwnerProfile();
  loadGlobalStoreStatus();

  document.querySelectorAll("#openStatusToggle").forEach((toggle) => {
    toggle.addEventListener("change", async function () {
      const nextOpen = this.checked;
      applyGlobalStoreStatus(nextOpen);

      try {
        const response = await fetch(`${GLOBAL_HOURS_API}/status`, {
          method: "PATCH",
          headers: getGlobalHeaders(),
          body: JSON.stringify({ open: nextOpen }),
        });

        if (response.ok) {
          const result = await response.json().catch(() => ({}));
          if (typeof result.open === "boolean") {
            applyGlobalStoreStatus(result.open);
          }
        }
      } catch (err) {
        console.warn("Could not persist store status:", err.message);
      }
    });
  });
});
//pop-up messages
window.showToast = function (msg, type = "") {
  let box = document.querySelector(".loqma-toasts");
  if (!box) {
    box = document.createElement("div");
    box.className = "loqma-toasts";
    box.setAttribute("aria-live", "polite");
    document.body.appendChild(box);
  }
  const el = document.createElement("div");
  el.className = "loqma-toast " + type;

  const iconClass =
    type === "error"
      ? "fa-solid fa-circle-exclamation"
      : type === "success"
        ? "fa-solid fa-circle-check"
        : "fa-solid fa-circle-info";

  el.innerHTML = `<i class="${iconClass}"></i><span></span>`;
  el.querySelector("span").textContent = msg;
  box.appendChild(el);

  setTimeout(
    () => {
      el.remove();
    },
    type === "error" ? 5500 : 3200,
  );
};

window.showConfirm = function (opts = {}) {
  return new Promise((resolve) => {
    const dlg = document.createElement("dialog");
    dlg.className = "loqma-dialog";

    const esc = (str) =>
      String(str ?? "").replace(
        /[&<>"']/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[c],
      );

    const iconHTML = opts.icon
      ? `<div class="loqma-dialog-ico ${opts.success ? "success" : ""}"><i class="${esc(opts.icon)}"></i></div>`
      : "";

    dlg.innerHTML = `
      <div class="loqma-dialog-body">
        ${iconHTML}
        <h3>${esc(opts.title || "Are you sure?")}</h3>
        <p>${esc(opts.text || "")}</p>
      </div>
      <div class="loqma-dialog-actions">
        <button type="button" class="loqma-btn ghost" data-r="0">${esc(opts.cancel || "Cancel")}</button>
        <button type="button" class="loqma-btn ${opts.danger ? "danger" : "primary"}" data-r="1">${esc(opts.confirm || "Confirm")}</button>
      </div>
    `;

    document.body.appendChild(dlg);
    let result = false;

    dlg.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-r]");
      if (btn) {
        result = btn.dataset.r === "1";
        dlg.close();
      }
    });

    dlg.addEventListener("close", () => {
      dlg.remove();
      resolve(result);
    });

    dlg.showModal();
  });
};
window.isWithinOperatingHours = function (hoursList, now = new Date()) {
  if (!Array.isArray(hoursList) || hoursList.length === 0) return true;

  const DAYS = [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ];

  const pad = (n) => String(n).padStart(2, "0");
  const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayStr = `${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}`;

  const todayDay = DAYS[now.getDay()];
  const yesterdayDay = DAYS[yesterday.getDay()];
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const toMins = (t) => {
    if (!t) return null;
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };

  const getEntriesForDate = (dateStr, dayName) => {
    const special = hoursList.filter(
      (h) => h.isSpecialDay && h.specialDate === dateStr,
    );
    if (special.length > 0) return special;
    return hoursList.filter(
      (h) => !h.isSpecialDay && (h.dayOfWeek || "").toUpperCase() === dayName,
    );
  };

  // 1. Check if an overnight shift from yesterday is still active (e.g., 14:00 -> 02:00)
  const yesterdayEntries = getEntriesForDate(yesterdayStr, yesterdayDay);
  for (const entry of yesterdayEntries) {
    if (entry.isDayOff) continue;
    if (entry.is24Hours) return true;
    const start = toMins(entry.openingTime);
    const end = toMins(entry.closingTime);
    if (start != null && end != null && end <= start && nowMinutes < end) {
      return true;
    }
  }

  // 2. Check today's entries
  const todayEntries = getEntriesForDate(todayStr, todayDay);
  if (todayEntries.length === 0) return false;

  for (const entry of todayEntries) {
    if (entry.isDayOff) return false;
    if (entry.is24Hours) return true;
    const start = toMins(entry.openingTime);
    const end = toMins(entry.closingTime);
    if (start == null || end == null) continue;

    if (end > start) {
      if (nowMinutes >= start && nowMinutes < end) return true;
    } else {
      // Overnight shift starting today (e.g., 14:00 -> 02:00)
      if (nowMinutes >= start) return true;
    }
  }

  return false;
};

window.enforceScheduleStatusPill = function (hoursList, serverOpenState) {
  const withinHours = window.isWithinOperatingHours(hoursList);
  const effectiveOpen = withinHours ? Boolean(serverOpenState) : false;

  document.querySelectorAll("#openStatusToggle").forEach((toggle) => {
    toggle.checked = effectiveOpen;
    toggle.disabled = !withinHours;
    toggle.title = withinHours
      ? "Toggle store open or closed"
      : "Outside operating hours. Update your schedule to open the store.";
    const label = toggle
      .closest(".form-switch, .status-pill-wrapper")
      ?.querySelector("label, .status-label");
    if (label) {
      label.textContent = effectiveOpen ? "Open now" : "Closed";
    }
  });

  if (typeof syncStatus === "function") {
    syncStatus(effectiveOpen);
  }
  if (!withinHours && serverOpenState === true) {
    const token =
      localStorage.getItem("loqma_token") || localStorage.getItem("token");
    if (token) {
      fetch("http://localhost:8080/api/owner/operating-hours/status", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ open: false }),
      }).catch(() => {});
    }
  }

  return withinHours;
};

async function syncGlobalOperatingHoursPill() {
  const token =
    localStorage.getItem("loqma_token") || localStorage.getItem("token");
  if (!token) return;

  try {
    const res = await fetch("http://localhost:8080/api/owner/operating-hours", {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = await res.json();
    window.enforceScheduleStatusPill(data.hours || [], data.open);
  } catch (err) {}
}

document.addEventListener("DOMContentLoaded", () => {
  syncGlobalOperatingHoursPill();
  // Re-check every 30 seconds
  setInterval(() => {
    if (!document.hidden) syncGlobalOperatingHoursPill();
  }, 30000);
});
document.addEventListener("click", async (e) => {
  const navLogoutBtn = e.target.closest("[data-nav-logout]");
  if (!navLogoutBtn) return;

  const ok =
    typeof window.showConfirm === "function"
      ? await window.showConfirm({
          title: "Log out?",
          text: "You will need to sign in again to manage your restaurant.",
          confirm: "Log out",
          icon: "fa-solid fa-right-from-bracket",
          danger: true,
        })
      : window.confirm("Are you sure you want to log out?");

  if (!ok) return;

  if (typeof logoutOwner === "function") {
    logoutOwner();
    return;
  }

  [
    "loqma_token",
    "token",
    "accessToken",
    "jwt",
    "loqma_role",
    "loqma_id",
    "loqma_name",
  ].forEach((k) => localStorage.removeItem(k));
  window.location.replace("../../auth/login.html");
});
