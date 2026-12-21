document.addEventListener("DOMContentLoaded", async () => {
  let user = null;
  try {
    user = await getUserData();
  } catch (error) {
    console.error("Could not load user data:", error);
  }
  displayUsername(user);

  try {
    await fetchCart();
  } catch (error) {
    console.error(error);
    document.getElementById("cart-items").textContent = "Could not load your cart. Please refresh the page.";
    return;
  }

  loadCartItems();
  displayRetaurantDetails();
  watchButtons();
  setupInfoPopovers();
  loadMinOrder();
  loadReceipt();
});

const cartUrl = `${API_BASE_URL}/api/carts`;
let cart, restaurantId;

function authHeaders() {
  const token = localStorage.getItem("loqma_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function fetchCart() {
  const userId = localStorage.getItem("loqma_id");
  const token = localStorage.getItem("loqma_token");
  if (!userId || !token) throw new Error("Not logged in");

  const res = await fetch(`${cartUrl}/user/${encodeURIComponent(userId)}/receipt`, {
    headers: authHeaders(),
  });
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`);
  }
  cart = await res.json();
}

const currencyFormatter = new Intl.NumberFormat("en-EG", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatMoney(value) {
  return `EGP ${currencyFormatter.format(Number(value) || 0)}`;
}

function loadCartItems() {
  const container = document.getElementById("cart-items");
  container.innerHTML = "";

  const items = Array.isArray(cart?.items) ? cart.items : [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const extras = (item.selectedExtras || []).map((e) => e.name).join(", ");

    container.innerHTML += `
        <article class="cart-item" data-item-id="${item.id}">
        <div class="cart-item__image-box">
            <img
                class="cart-item__image"
                src="${item.menuItemPhoto || ""}"
                alt="${item.menuItemName}"
            >
        </div>
        <div class="cart-item__body">
            <h3 class="cart-item__name">${item.menuItemName}</h3>
            <p class="cart-item__options">${extras || ""}</p>
            <p class="cart-item__note">${item.customerNote || ""}</p>
            <div class="quantity">
            <button type="button" class="quantity__button" data-action="decrement" aria-label="Decrease quantity"><span class="material-symbols-outlined icon-18">remove</span></button>
            <span class="quantity__value" id="item-${i}-quantity">${item.quantity}</span>
            <button type="button" class="quantity__button" data-action="increment" aria-label="Increase quantity"><span class="material-symbols-outlined icon-18">add</span></button>
            </div>
        </div>
        <button type="button" class="cart-item__remove" id="item-${i}-remove" aria-label="Remove item"><span class="material-symbols-outlined icon-20">close</span></button>
        <span class="cart-item__price" id="item-${i}-price">EGP ${item.linePrice}</span>
        </article>
        `;
  }
  updateCartBadge(cart.items.length);
}

function watchButtons() {
  document.getElementById("cart-items").addEventListener("click", (r) => {
    const item = r.target.closest(".cart-item");
    if (!item) return;

    const itemId = item.dataset.itemId;
    const action = r.target.closest("[data-action]")?.dataset.action;

    if (r.target.closest(".cart-item__remove")) deleteItem(itemId);
    else if (action === "increment") changeQuantity(itemId, +1);
    else if (action === "decrement") changeQuantity(itemId, -1);
  });
}

async function changeQuantity(itemId, delta) {
  const newQuantity = cart.items.find((i) => i.id === itemId).quantity + delta;

  const res = await fetch(`${cartUrl}/${encodeURIComponent(itemId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(newQuantity),
  });

  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`);
  }

  await reloadCart();
}

async function deleteItem(itemId) {
  const res = await fetch(`${cartUrl}/${encodeURIComponent(itemId)}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", ...authHeaders() },
  });

  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`);
  }

  await reloadCart();
}

async function reloadCart() {
  await fetchCart();
  loadCartItems();
  displayRetaurantDetails();
  loadMinOrder();
  loadReceipt();
}

function loadMinOrder() {
  const minOrderBox = document.getElementById("min-order-box");
  const subtotal = Number(cart.subtotal);
  const minimumOrder = Number(cart.minimumOrderAmount);
  const isBelow = subtotal < minimumOrder;
  const remaining = Math.max(minimumOrder - subtotal, 0);
  const progress = minimumOrder > 0 ? Math.min(Math.max((subtotal / minimumOrder) * 100, 0), 100) : 100;
  const progressValue = minimumOrder > 0 ? Math.min(Math.max(subtotal, 0), minimumOrder) : 0;

  minOrderBox.classList.add("min-order");
  minOrderBox.classList.toggle("is-below", isBelow);

  minOrderBox.innerHTML = `
        <div class="min-order__row">
            <span class="min-order__status">
                <span class="material-symbols-outlined icon-18" aria-hidden="true">
                    ${isBelow ? "info" : "check_circle"}
                </span>
                <span id="min-order-text">
                    ${isBelow ? `Add ${formatMoney(remaining)} to reach the minimum order` : `Minimum order reached (${formatMoney(minimumOrder)})`}
                </span>
            </span>
            <span>
                <span class="desktop-only">Subtotal EGP </span>
                <span id="min-order-subtotal">${currencyFormatter.format(subtotal)}</span>
                /
                <span class="desktop-only">min EGP </span>
                <span id="min-order-min">${currencyFormatter.format(minimumOrder)}</span>
            </span>
        </div>
        <div
            class="min-order__track"
            role="progressbar"
            aria-valuemin="0"
            aria-valuemax="${minimumOrder}"
            aria-valuenow="${progressValue}"
            id="min-order-progress"
        >
            <span
                class="min-order__bar"
                id="min-order-progress-bar"
                style="width: ${progress}%"
            ></span>
        </div>
    `;
}

function loadReceipt() {
  document.getElementById("items-count").innerText = cart.itemCount;
  document.getElementById("subtotal").innerText = formatMoney(cart.subtotal);
  document.getElementById("delivery-fee").innerText = formatMoney(cart.deliveryFee);
  document.getElementById("service-fee").innerText = formatMoney(cart.serviceFee);
  document.getElementById("tax").innerText = formatMoney(cart.tax);
  document.getElementById("total").innerText = formatMoney(cart.totalPrice);
  document.getElementById("checkout-total").innerText = formatMoney(cart.totalPrice);
  // Points this cart will earn (1 point per EGP 10 of subtotal, calculated by the backend).
  // Hidden when the cart would earn nothing, so we never show "0 points".
  const points = Number(cart.pointsToEarn) || 0;
  document.getElementById("points-earned").innerText = points;
  document.getElementById("points-box").style.display = points > 0 ? "" : "none";
}

function updateCartBadge() {
  if (window.LoqmaNavbar && window.LoqmaNavbar.refreshCartBadge) {
    window.LoqmaNavbar.refreshCartBadge();
  }
}

function displayUsername(user) {
  const userName = document.getElementById("user-name");
  if (userName) userName.textContent = user?.name || "Guest";
}

async function getUserData() {
  const token = localStorage.getItem("loqma_token");
  if (!token) return null;

  const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }

  const user = await response.json();
  if (typeof user.name === "string" && user.name.trim()) {
    localStorage.setItem("loqma_name", user.name);
  }
  return user;
}

async function displayRetaurantDetails() {
  const restaurantSection = document.getElementById("cart-restaurant");

  try {
    cart.items[0].id;
  } catch {
    restaurantSection.innerHTML = `
            <div class="empty-cart-error" role="alert">Your cart is empty. Add items.</div>
        `;
    return;
  }

  let res = await fetch(`${cartUrl}/items/restaurant?itemId=${encodeURIComponent(cart.items[0].id)}`, {
    method: "GET",
    headers: authHeaders(),
  });
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`);
  }
  const restaurant = await res.json();

  restaurantSection.innerHTML = `
        <span class="cart-restaurant__logo" id="restaurant-logo">
            <img
                src="${restaurant.logo || "../../assets/images/placeholder-food.png"}"
                alt="${restaurant.name || "Restaurant"} logo"
            >
        </span>
        <div class="cart-restaurant__info">
        <h2 class="cart-restaurant__name" id="restaurant-name">${restaurant.name}</h2>
        <p class="cart-restaurant__meta">
            Delivery in <span id="delivery-time">25-35 min</span><span class="desktop-only"> · <span id="delivery-address">${restaurant.branch}</span></span>
        </p>
        </div>
        <a href="restaurant.html?id=${restaurant.id}" class="pill-link" id="add-items-link">
        <span class="desktop-only">+ Add more items</span>
        <span class="mobile-only">+ Add items</span>
        </a>
    `;
}

function percentLabel(rate) {
  const pct = (Number(rate) || 0) * 100;
  return `${Number.isInteger(pct) ? pct : pct.toFixed(1)}%`;
}

function feeInfoText(kind) {
  if (kind === "tax") {
    return cart?.taxRate
      ? `Tax is ${percentLabel(cart.taxRate)} of your subtotal. It is not charged on fees.`
      : "Tax is calculated on your subtotal.";
  }
  const fee = Number(cart?.serviceFee) > 0 ? formatMoney(cart.serviceFee) : "a fixed amount";
  return `A flat service fee of ${fee} is added to every order. It does not change with what you order.`;
}

function closeInfoPopovers() {
  document.querySelectorAll(".info-popover").forEach((pop) => pop.remove());
  document.querySelectorAll(".info-button").forEach((btn) => btn.setAttribute("aria-expanded", "false"));
}

function setupInfoPopovers() {
  [
    ["service-fee-info", "service"],
    ["tax-info", "tax"],
  ].forEach(([id, kind]) => {
    const button = document.getElementById(id);
    if (!button) return;
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const alreadyOpen = button.parentElement.querySelector(".info-popover");
      closeInfoPopovers();
      if (alreadyOpen) return; // second click closes it

      const popover = document.createElement("div");
      popover.className = "info-popover";
      popover.setAttribute("role", "tooltip");
      popover.textContent = feeInfoText(kind);
      button.parentElement.appendChild(popover);
      button.setAttribute("aria-expanded", "true");
    });
  });
  document.addEventListener("click", closeInfoPopovers);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeInfoPopovers();
  });
}
