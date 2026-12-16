(() => {
  const BASE =
    typeof API_BASE_URL !== "undefined"
      ? API_BASE_URL
      : "http://localhost:8080";

  function currentPage() {
    const file = (
      window.location.pathname.split("/").pop() || "home.html"
    ).toLowerCase();
    if (file === "home.html" || file === "") return "home";
    if (file === "orders.html") return "orders";
    if (file === "promotions.html") return "promotions";
    return "";
  }

  function renderHeader() {
    const host = document.getElementById("site-header");
    if (!host) return;
    const active = currentPage();
    const link = (key, href, label) => {
      const isActive = active === key;
      return `<a class="main-nav__link${isActive ? " main-nav__link--active" : ""}"${isActive ? ' aria-current="page"' : ""} href="${href}">${label}</a>`;
    };

    host.innerHTML = `
      <header class="site-header">
        <div class="page-container site-header__inner d-flex align-items-center justify-content-between">
          <div class="site-header__left d-flex align-items-center flex-shrink-0">
            <a class="brand-logo" href="home.html">Loqma</a>
            <nav class="main-nav d-none d-md-flex align-items-center">
              ${link("home", "home.html", "Home")}
              ${link("orders", "orders.html", "Orders")}
              ${link("promotions", "promotions.html", "Promotions")}
            </nav>
          </div>

          <form class="header-search d-none d-md-flex align-items-center" role="search" action="restaurant-list.html" method="get">
            <div class="header-search__box d-flex align-items-center">
              <span class="material-symbols-outlined header-search__icon">search</span>
              <input class="header-search__input" type="search" name="search" placeholder="Search restaurants or dishes" aria-label="Search restaurants or dishes" />
            </div>
          </form>

          <div class="header-actions d-flex align-items-center flex-shrink-0">
            <button type="button" id="nav-address-btn" class="nav-address-btn d-none" aria-label="Manage delivery addresses" aria-haspopup="dialog">
              <span class="material-symbols-outlined icon-18">location_on</span>
              <span class="nav-address-btn__text" id="nav-address-label">Addresses</span>
              <span class="material-symbols-outlined icon-18">expand_more</span>
            </button>

            <a href="cart.html" class="icon-button" id="cart-icon" aria-label="Shopping Cart">
              <span class="material-symbols-outlined icon-24">shopping_bag</span>
              <span id="cart-badge"></span>
            </a>

            <a href="notification-customer.html" class="icon-button" aria-label="Notifications" style="position:relative;">
              <span class="material-symbols-outlined icon-24">notifications</span>
              <span id="notif-badge"></span>
            </a>

            <div id="header-user-area" class="d-flex align-items-center" style="position:relative;"></div>
          </div>
        </div>
      </header>
    `;
  }

  function renderBottomNav() {
    const host = document.getElementById("site-bottom-nav");
    if (!host) return;
    const active = currentPage();
    const item = (key, href, iconName, label) => `
      <a href="${href}" class="bottom-nav__item${active === key ? " active" : ""}">
        <span class="material-symbols-outlined">${iconName}</span>${label}
      </a>
    `;
    host.innerHTML = `
      <nav class="bottom-nav d-md-none" aria-label="Primary">
        ${item("home", "home.html", "home", "Home")}
        ${item("orders", "orders.html", "shopping_bag", "Orders")}
        ${item("promotions", "promotions.html", "confirmation_number", "Promotions")}
      </nav>
    `;
  }

  async function refreshCartBadge() {
    const badge = document.getElementById("cart-badge");
    const cartIcon = document.getElementById("cart-icon");
    if (!badge) return;

    const userId = localStorage.getItem("loqma_id");
    const token =
      typeof Auth !== "undefined" && Auth.getToken
        ? Auth.getToken()
        : localStorage.getItem("loqma_token");
    if (!userId || !token) {
      badge.textContent = "";
      badge.className = "";
      return;
    }

    try {
      const res = await fetch(
        `${BASE}/api/carts/user/${encodeURIComponent(userId)}/receipt`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (!res.ok) return;
      const cart = await res.json();
      const count = Number(cart.itemCount) || 0;
      badge.textContent = count > 0 ? String(count) : "";
      badge.className = count > 0 ? "icon-button__badge" : "";
      if (cartIcon && cart.id) {
        cartIcon.href = `cart.html?id=${encodeURIComponent(cart.id)}`;
      }
    } catch {
      // ignore
    }
  }

  async function fillUserName() {
    const token =
      typeof Auth !== "undefined" && Auth.getToken
        ? Auth.getToken()
        : localStorage.getItem("loqma_token");
    if (!token) return;
    if (localStorage.getItem("loqma_name")) return;

    try {
      const res = await fetch(`${BASE}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const me = await res.json();
      const name = me && (me.fullName || me.name);
      if (!name) return;
      localStorage.setItem("loqma_name", name);
      const target = document.getElementById("header-user-name");
      if (target) target.textContent = name;
    } catch {
      // ignore
    }
  }

  // Checkout and profile manage addresses themselves and don't load address-picker.js,
  // so the navbar fills in its own address button there.
  async function setupAddressButton() {
    if (window.LoqmaAddressPicker) return;
    const button = document.getElementById("nav-address-btn");
    const token = localStorage.getItem("loqma_token");
    if (!button || !token) return;

    button.classList.remove("d-none");
    button.addEventListener("click", () => {
      const onPage = document.getElementById("manage-addresses-btn");
      if (onPage) onPage.click();
      else window.location.href = "profile.html#addresses";
    });

    try {
      const res = await fetch(`${BASE}/api/customer/addresses`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const addresses = await res.json();
      const current = addresses.find((a) => a.isDefault) || addresses[0];
      document.getElementById("nav-address-label").textContent = current
        ? current.area || current.label || "Addresses"
        : "Add address";
    } catch {
      // the button still works without the label
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderHeader();
    setupAddressButton();
    renderBottomNav();
    fillUserName();
    if (typeof Auth !== "undefined" && Auth.renderHeaderUserArea) {
      Auth.renderHeaderUserArea({
        loginUrl: "../../pages/auth/login.html",
        registerUrl: "../../pages/auth/register.html",
      });
    }
    refreshCartBadge();
  });

  function setNotifBadge(count) {
    const badge = document.getElementById("notif-badge");
    if (!badge) return;
    badge.textContent = count > 0 ? String(count) : "";
    badge.className = count > 0 ? "icon-button__badge" : "";
  }

  async function refreshNotifBadge() {
    const token = localStorage.getItem("loqma_token");
    if (!token) return setNotifBadge(0);
    try {
      const res = await fetch(`${BASE}/api/notifications/unread-count`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setNotifBadge((await res.json()).unreadCount);
    } catch (e) {
      /* the badge is optional */
    }
  }

  document.addEventListener("DOMContentLoaded", refreshNotifBadge);

  window.LoqmaNavbar = { refreshCartBadge, setNotifBadge };
})();
