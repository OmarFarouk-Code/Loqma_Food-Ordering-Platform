/**
 * Loqma – shared auth helpers
 * Always load AFTER config.js so API_BASE_URL is available.
 *
 * localStorage keys:
 *   loqma_token  – JWT
 *   loqma_role   – CUSTOMER | ADMIN | …
 *   loqma_name   – display name stored at login
 */

const Auth = (() => {
  const TOKEN_KEY = "loqma_token";
  const ROLE_KEY  = "loqma_role";
  const NAME_KEY  = "loqma_name";

  const LOGIN_URL = "../../pages/auth/login.html";   // relative from customer pages

  function getToken()   { return localStorage.getItem(TOKEN_KEY) || null; }
  function getRole()    { return localStorage.getItem(ROLE_KEY)  || null; }
  function getName()    { return localStorage.getItem(NAME_KEY)  || "Account"; }
  function isLoggedIn() { return !!getToken(); }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
    localStorage.removeItem(NAME_KEY);
    window.location.href = LOGIN_URL;
  }

  /**
   * Inject auth-aware HTML into every header that follows the two-state pattern:
   *   • If logged in  → show user name + logout dropdown
   *   • If logged out → show Log in / Register links
   *
   * Requires a container element with id="header-user-area" in the HTML.
   * Optionally pass loginUrl/registerUrl to override defaults.
   */
  function renderHeaderUserArea({
    loginUrl    = LOGIN_URL,
    registerUrl = "../../pages/auth/register.html",
    containerId = "header-user-area",
  } = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (isLoggedIn()) {
      const name = getName();
      container.innerHTML = `
        <div class="user-menu d-flex align-items-center" style="cursor:pointer;position:relative;">
          <div class="user-menu__avatar">
            <span class="material-symbols-outlined icon-18">person</span>
          </div>
          <span class="user-menu__name d-none d-lg-inline-block" id="header-user-name">${escapeHtml(name)}</span>
          <span class="material-symbols-outlined user-menu__arrow">expand_more</span>
          <div id="user-dropdown" style="
            display:none;position:absolute;top:calc(100% + 8px);right:0;
            background:#fff;border:1px solid #e5e7eb;border-radius:10px;
            min-width:160px;box-shadow:0 4px 16px rgba(0,0,0,.1);z-index:1000;
            padding:8px 0;">
            <a href="profile.html" style="display:flex;align-items:center;gap:8px;text-decoration:none;padding:10px 16px;font-size:14px;color:#111827;">
  <span class="material-symbols-outlined" style="font-size:18px">person</span>
  My account
</a>
            <button onclick="Auth.logout()" style="
              width:100%;background:none;border:none;text-align:left;
              padding:10px 16px;font-size:14px;color:#dc2626;cursor:pointer;
              display:flex;align-items:center;gap:8px;">
              <span class="material-symbols-outlined" style="font-size:18px">logout</span>
              Log out
            </button>
          </div>
        </div>`;

      // Toggle dropdown on click
      const menu     = container.querySelector(".user-menu");
      const dropdown = container.querySelector("#user-dropdown");
      menu.addEventListener("click", (e) => {
        const isOpen = dropdown.style.display === "block";
        dropdown.style.display = isOpen ? "none" : "block";
        e.stopPropagation();
      });
      document.addEventListener("click", () => { dropdown.style.display = "none"; }, { capture: true });

    } else {
      container.innerHTML = `
        <div class="d-flex align-items-center gap-2">
          <a href="${loginUrl}" class="main-nav__link" style="font-weight:500">Log in</a>
          <a href="${registerUrl}" class="btn-loq-sm" style="
            background:#dc2626;color:#fff;border-radius:8px;
            padding:6px 14px;font-size:14px;font-weight:600;
            text-decoration:none;white-space:nowrap;">
            Register
          </a>
        </div>`;
    }
  }

  /** Same but for the promotions-page navbar which uses Bootstrap nav + different classes */
  function renderPromoHeaderUserArea({
    loginUrl    = LOGIN_URL,
    registerUrl = "../../pages/auth/register.html",
    containerId = "header-user-area",
  } = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (isLoggedIn()) {
      const name = getName();
      container.innerHTML = `
        <a href="#" class="user-chip d-flex align-items-center gap-2 rounded-pill"
           id="user-chip-btn" style="text-decoration:none;color:inherit;">
          <span class="user-chip__avatar"><span class="material-symbols-outlined">person</span></span>
          <span class="d-none d-md-inline fw-medium text-nowrap">${escapeHtml(name)}</span>
          <span class="material-symbols-outlined" style="font-size:18px">expand_more</span>
        </a>
        <div id="user-dropdown" style="
          display:none;position:absolute;top:calc(100% + 8px);right:0;
          background:#fff;border:1px solid #e5e7eb;border-radius:10px;
          min-width:160px;box-shadow:0 4px 16px rgba(0,0,0,.1);z-index:1000;
          padding:8px 0;">
          <button onclick="Auth.logout()" style="
            width:100%;background:none;border:none;text-align:left;
            padding:10px 16px;font-size:14px;color:#dc2626;cursor:pointer;
            display:flex;align-items:center;gap:8px;">
            <span class="material-symbols-outlined" style="font-size:18px">logout</span>
            Log out
          </button>
        </div>`;

      const chip     = container.querySelector("#user-chip-btn");
      const dropdown = container.querySelector("#user-dropdown");
      chip.addEventListener("click", (e) => {
        e.preventDefault();
        dropdown.style.display = dropdown.style.display === "block" ? "none" : "block";
        e.stopPropagation();
      });
      document.addEventListener("click", () => { dropdown.style.display = "none"; }, { capture: true });

    } else {
      container.innerHTML = `
        <a href="${loginUrl}" class="user-chip d-flex align-items-center gap-2 rounded-pill"
           style="text-decoration:none;color:inherit;">
          <span class="user-chip__avatar"><span class="material-symbols-outlined">person</span></span>
          <span class="d-none d-md-inline fw-medium text-nowrap">Log in</span>
        </a>`;
    }
  }

  /** Simple XSS guard for text inserted into innerHTML */
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  return { getToken, getRole, getName, isLoggedIn, logout, renderHeaderUserArea, renderPromoHeaderUserArea, escapeHtml };
})();
