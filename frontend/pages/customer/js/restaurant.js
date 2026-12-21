document.addEventListener("DOMContentLoaded", () => {
  loadUserData();
  const categoryTabs = document.getElementById("category-tabs");
  categoryTabs.addEventListener("click", (event) => {
    const selectedTab = event.target.closest(".category-tab");
    if (!selectedTab) return;

    categoryTabs.querySelectorAll(".category-tab").forEach((tab) => {
      tab.classList.toggle("category-tab--active", tab === selectedTab);
    });
  });

  const params = new URLSearchParams(window.location.search);
  const restaurantId = params.get("id") || params.get("restaurantId");
  if (!restaurantId) {
    const menuSections = document.getElementById("menu-sections");
    if (menuSections) {
      menuSections.innerHTML = `<p class="text-muted py-4">No restaurant selected.</p>`;
    }
    return;
  }

  loadRestaurantDetails(restaurantId);
  loadMenuItems(restaurantId).then(applyOutOfRangeState);
  loadReviews(restaurantId);
  updateDataFromCart();
  watchButtons();
  setupFavoriteButton(restaurantId);
  setupMoreReviews(restaurantId);
  watchForClosing(restaurantId);
  window.addEventListener("loqma:addresses-changed", () => loadRestaurantDetails(restaurantId));
});

let cart;
let isOutOfRange = false;
let currentMenuItem = null;
const menuItemsById = new Map();
const baseUrl = typeof API_BASE_URL !== "undefined" ? API_BASE_URL : "http://localhost:8080";
const restaurantURL = `${baseUrl}/api/customer/restaurants`;
const menuURL = `${baseUrl}/api/restaurants`;
const CLOSED_CHECK_MS = 20000;
const CLOSED_REDIRECT_MS = 5000;
let kickedOut = false;
let reviewsPage = 0;

function authHeaders() {
  const token = localStorage.getItem("loqma_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function setFavoriteState(isFavorite) {
  const button = document.getElementById("favorite-btn");
  button.classList.toggle("is-favorite", isFavorite);
  button.setAttribute("aria-pressed", String(isFavorite));
  button.setAttribute("aria-label", isFavorite ? "Remove from favourites" : "Add to favourites");
}

function setupFavoriteButton(restaurantId) {
  const button = document.getElementById("favorite-btn");
  button.addEventListener("click", async () => {
    if (!Auth.isLoggedIn()) {
      Auth.expireSession();
      return;
    }
    button.disabled = true;
    try {
      const response = await fetch(`${restaurantURL}/${encodeURIComponent(restaurantId)}/favorite`, {
        method: "POST",
        headers: authHeaders(),
      });
      if (response.status === 401 || response.status === 403) {
        Auth.expireSession();
        return;
      }
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      setFavoriteState((await response.json()).isFavorite === true);
    } catch (error) {
      console.error("[Loqma] Could not save favourite:", error);
      showCartError("Could not save this favourite. Please try again.");
    } finally {
      button.disabled = false;
    }
  });
}

let cartErrorTimer = null;
function showCartError(message) {
  const box = document.getElementById("cart-error");
  box.textContent = message;
  box.classList.remove("d-none");
  clearTimeout(cartErrorTimer);
  cartErrorTimer = setTimeout(() => box.classList.add("d-none"), 5000);
}

// The restaurant can close (or be deactivated) while the customer is still looking at it.
function watchForClosing(restaurantId) {
  const check = async () => {
    if (kickedOut || document.hidden) return;
    try {
      const response = await fetch(`${restaurantURL}/${encodeURIComponent(restaurantId)}`);
      if (response.status === 404) {
        kickOut("This restaurant is no longer available");
      } else if (response.ok && (await response.json()).isOpen !== true) {
        kickOut("This restaurant just closed");
      }
    } catch {
      // Offline for a moment: try again on the next tick
    }
  };
  setInterval(check, CLOSED_CHECK_MS);
  document.addEventListener("visibilitychange", check);
}

function kickOut(title) {
  if (kickedOut) return;
  kickedOut = true;
  const leave = () => window.location.replace("restaurant-list.html");

  document.querySelectorAll(".modal.show").forEach((open) => bootstrap.Modal.getInstance(open)?.hide());

  const modal = document.createElement("div");
  modal.className = "modal fade";
  modal.tabIndex = -1;
  modal.innerHTML = `
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content" style="border-radius:16px;border:none;">
        <div class="modal-body text-center p-5">
          <span class="material-symbols-outlined" style="font-size:48px;color:#dc2626;display:block;margin-bottom:16px;">schedule</span>
          <h5 class="fw-bold mb-2">${escapeHtml(title)}</h5>
          <p class="text-muted mb-4">You can't order from it right now. Taking you back to the restaurant list.</p>
          <button type="button" class="btn btn-danger w-100 fw-semibold">Browse other restaurants</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelector("button").addEventListener("click", leave);
  new bootstrap.Modal(modal, { backdrop: "static", keyboard: false }).show();
  setTimeout(leave, CLOSED_REDIRECT_MS);
}

async function loadUserData() {
  const token = localStorage.getItem("loqma_token");
  if (!token) return;

  try {
    const response = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      throw new Error(`${response.status} ${response.statusText}`);
    }

    const user = await response.json();
    if (typeof user.name === "string" && user.name.trim()) {
      localStorage.setItem("loqma_name", user.name);
      const nameElement = document.getElementById("header-user-name");
      if (nameElement) nameElement.textContent = user.name;
    }
  } catch (error) {
    console.error("[Loqma] Could not load user data:", error);
  }
}

function escapeHtml(str) {
  if (str == null) return "";
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function applyOutOfRangeState() {
  const banner = document.getElementById("out-of-range-banner");
  if (banner) {
    banner.classList.toggle("d-none", !isOutOfRange);
    banner.classList.toggle("d-flex", isOutOfRange);
  }
  document.querySelectorAll('.menu-card__add, [data-cart-action="add"], [data-cart-action="increment"]').forEach((btn) => {
    btn.disabled = isOutOfRange;
    btn.title = isOutOfRange ? "Outside delivery range" : "";
    btn.style.opacity = isOutOfRange ? "0.45" : "";
    btn.style.cursor = isOutOfRange ? "not-allowed" : "";
  });
}

async function loadRestaurantDetails(restaurantId) {
  try {
    const coords = window.LoqmaCustomerLocation ? await window.LoqmaCustomerLocation.getCoords() : null;
    const qs = coords ? `?lat=${encodeURIComponent(coords.lat)}&lng=${encodeURIComponent(coords.lng)}` : "";
    const response = await fetch(`${restaurantURL}/${encodeURIComponent(restaurantId)}${qs}`, {
      headers: authHeaders(),
    });
    if (response.status === 404) kickOut("This restaurant is not available");
    if (!response.ok) {
      throw new Error(`${response.status} ${response.statusText}`);
    }

    const restaurant = await response.json();
    isOutOfRange = restaurant.isInDeliveryRange === false;
    applyOutOfRangeState();
    const name = restaurant.name || "Restaurant";
    document.title = `${name} - Loqma`;

    document.getElementById("restaurant-name").textContent = name;
    document.getElementById("restaurant-address").textContent = restaurant.address || "Address unavailable";
    document.getElementById("restaurant-phone").textContent = restaurant.phone || "Phone unavailable";
    document.getElementById("restaurant-delivery-fee").textContent = `EGP ${formatAmount(restaurant.deliveryFee)} delivery`;
    document.getElementById("restaurant-min-order").textContent = `Min EGP ${formatAmount(restaurant.minimumOrderAmount)}`;

    const deliveryMinutes = Number(restaurant.deliveryTimeMinutes ?? restaurant.prepTime);
    document.getElementById("restaurant-delivery-time").textContent = Number.isFinite(deliveryMinutes)
      ? `${Math.round(deliveryMinutes)} min`
      : "Unavailable";

    const status = document.getElementById("restaurant-status");
    const isOpen = restaurant.isOpen === true;
    status.textContent = isOpen ? "Open now" : "Closed";
    status.classList.toggle("is-closed", !isOpen);
    setFavoriteState(restaurant.isFavorite === true);
    if (!isOpen) kickOut("This restaurant is closed");

    const cover = document.getElementById("restaurant-cover");
    cover.alt = `${name} cover`;
    if (restaurant.coverImage) {
      cover.hidden = false;
      cover.src = restaurant.coverImage;
      cover.onerror = () => {
        cover.hidden = true;
        cover.removeAttribute("src");
      };
    } else {
      cover.hidden = true;
      cover.removeAttribute("src");
    }

    const logo = document.getElementById("restaurant-logo");
    if (restaurant.logo) {
      const image = document.createElement("img");
      image.src = restaurant.logo;
      image.alt = `${name} logo`;
      image.onerror = () => {
        logo.replaceChildren(createRestaurantLogoFallback());
      };
      logo.replaceChildren(image);
    } else {
      logo.replaceChildren(createRestaurantLogoFallback());
    }

    const promo = document.getElementById("promo-box");
    promo.hidden = restaurant.hasDeals !== true;
    if (restaurant.hasDeals === true) {
      document.getElementById("promo-text").textContent = "Deals available on this menu";
    }
  } catch (err) {
    console.error("[Loqma] Could not load restaurant details:", err);
    document.getElementById("restaurant-name").textContent = "Restaurant details unavailable";
  }
}

function formatAmount(value) {
  if (value == null || value === "") return "—";
  const amount = Number(value);
  return Number.isFinite(amount) ? amount.toLocaleString() : "—";
}

function formatMoney(value) {
  const amount = Number(value);
  return `EGP ${currencyFormatter.format(Number.isFinite(amount) ? amount : 0)}`;
}

function getDiscountPercent(menuItem) {
  const discount = Number(menuItem?.discountPercent ?? 0);
  return Number.isFinite(discount) ? Math.max(0, Math.min(100, discount)) : 0;
}

function discountedPrice(price, discountPercent) {
  return Math.round(Number(price) * (1 - discountPercent / 100) * 100) / 100;
}

function renderPrice(price, discountPercent, className = "") {
  const originalPrice = Number(price) || 0;
  const priceClass = className ? ` ${className}` : "";
  if (discountPercent <= 0) {
    return `<strong class="menu-price__current${priceClass}">${formatMoney(originalPrice)}</strong>`;
  }

  return `
        <span class="menu-price__original">${formatMoney(originalPrice)}</span>
        <strong class="menu-price__current${priceClass}">${formatMoney(discountedPrice(originalPrice, discountPercent))}</strong>
        <span class="menu-price__discount">-${discountPercent}%</span>
    `;
}

function createRestaurantLogoFallback() {
  const icon = document.createElement("span");
  icon.className = "material-symbols-outlined icon-24";
  icon.textContent = "outdoor_grill";
  return icon;
}

async function loadMenuItems(restaurantId) {
  const categoryTabs = document.getElementById("category-tabs");
  const menuSections = document.getElementById("menu-sections");
  categoryTabs.innerHTML = "";
  menuSections.innerHTML = "";
  menuItemsById.clear();

  try {
    const response = await fetch(`${menuURL}/${encodeURIComponent(restaurantId)}/menu`);
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);

    const menuItems = await response.json();
    const categories = Array.isArray(menuItems?.categories) ? menuItems.categories : [];

    if (categories.length === 0) {
      menuSections.innerHTML = `<p class="text-muted py-4">No menu items available yet.</p>`;
      return;
    }

    let itemCounter = 1;
    categories.forEach((category, index) => {
      const catSlug = `category-${index}`;
      const catName = escapeHtml(category.name);
      categoryTabs.innerHTML += `<a href="#${catSlug}" class="category-tab${index === 0 ? " category-tab--active" : ""}">${catName}</a>`;

      menuSections.innerHTML += `
            <section class="menu-section" id="${catSlug}">
                <h2 class="menu-section__title" id="${catSlug}-title">${catName}</h2>
                <div class="menu-grid" id="${catSlug}-grid"></div>
            </section>
            `;

      const categoryList = document.getElementById(`${catSlug}-grid`);
      (category.items || []).forEach((menuItem) => {
        const count = itemCounter++;
        menuItemsById.set(menuItem.id, menuItem);
        const desc = escapeHtml(menuItem.description ?? "");
        const available = menuItem.available !== false;
        const discountPercent = getDiscountPercent(menuItem);
        const sizes = Array.isArray(menuItem.sizes) ? menuItem.sizes : [];
        const extras = Array.isArray(menuItem.extras) ? menuItem.extras : [];
        const optionSummaries = [];
        if (sizes.length) {
          optionSummaries.push(`Sizes: ${sizes.map((size) => `${escapeHtml(size.name)} (${formatMoney(size.price)})`).join(", ")}`);
        }
        if (extras.length) {
          optionSummaries.push(`Extras: ${extras.map((extra) => `${escapeHtml(extra.name)} (+${formatMoney(extra.price)})`).join(", ")}`);
        }
        const optionsSummary = optionSummaries.length ? `<p class="menu-card__options">${optionSummaries.join(" &middot; ")}</p>` : "";
        const photoAttr = menuItem.photo ? ` src="${escapeHtml(menuItem.photo)}"` : "";
        categoryList.innerHTML += `
                <article class="menu-card${available ? "" : " is-unavailable"}" id="menu-item-${count}" data-item-id="${escapeHtml(menuItem.id)}">
                <div class="menu-card__body">
                    <div>
                    <div class="menu-card__name-row">
                        <h3 class="menu-card__name" id="menu-item-${count}-name">${escapeHtml(menuItem.name)}</h3>
                        <span class="unavailable-badge">Out of stock</span>
                    </div>
                    <p class="menu-card__desc" id="menu-item-${count}-description">${desc}</p>
                    ${optionsSummary}
                    </div>
                    <p class="menu-card__price" id="menu-item-${count}-price">${renderPrice(menuItem.price, discountPercent)}</p>
                </div>
                <div class="menu-card__image-box">
                    <img class="menu-card__image" id="menu-item-${count}-image"${photoAttr} alt="${escapeHtml(menuItem.name)}">
                        <div class="menu-card__controls" id="menu-item-${count}-controls">
                            <button type="button" class="menu-card__add" data-cart-action="add" aria-label="Add ${escapeHtml(menuItem.name)} to cart"><span class="material-symbols-outlined icon-20">add</span></button>
                        </div>
                </div>
                </article>
                `;
      });
    });
    updateMenuItemControls();
  } catch (err) {
    console.error("[Loqma] Could not load menu:", err);
    menuSections.innerHTML = `<p class="text-danger py-4">Could not load menu. Please try again later.</p>`;
  }
}

async function loadReviews(restaurantId) {
  try {
    const response = await fetch(`${restaurantURL}/${encodeURIComponent(restaurantId)}/reviews`);
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    const restaurantReviews = await response.json();

    const avgNum = restaurantReviews.averageRating != null ? Number(restaurantReviews.averageRating) : 0;
    const averageRating = Number.isFinite(avgNum) ? avgNum : 0;
    const parsedTotal = Number(restaurantReviews.totalReviews ?? 0);
    const totalReviews = Number.isFinite(parsedTotal) ? parsedTotal : 0;

    document.getElementById("restaurant-rating").textContent = totalReviews > 0 ? averageRating.toFixed(1) : "New";
    document.getElementById("restaurant-reviews-count").textContent = String(totalReviews);

    document.getElementById("reviews-average").innerText = averageRating.toFixed(1);
    document.getElementById("reviews-average-mobile").innerText = averageRating.toFixed(1);

    document.getElementById("reviews-stars").style = `--rating:${averageRating}`;
    document.getElementById("reviews-stars").ariaLabel = `${averageRating} out of 5`;

    document.getElementById("reviews-total").innerText = totalReviews;
    document.getElementById("reviews-total-mobile").innerText = totalReviews;

    for (let i = 5; i > 0; i--) {
      const width = totalReviews > 0 ? Math.round(((restaurantReviews.ratingCounts?.[i] ?? 0) / totalReviews) * 100) : 0;
      document.getElementById(`rating-${i}-bar`).style = `width:${width}%`;
      document.getElementById(`rating-${i}-percent`).innerText = `${width}%`;
    }

    const reviewList = document.getElementById("review-list");
    reviewList.innerHTML = totalReviews > 0 ? "" : `<p class="text-muted">No reviews yet.</p>`;
    reviewsPage = 0;
    appendReviews(restaurantReviews.reviews);
  } catch (err) {
    console.error("[Loqma] Could not load reviews:", err);
  }
}

function formatReviewDate(value) {
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
    : "";
}

function appendReviews(paged) {
  const reviewList = document.getElementById("review-list");
  (paged?.items || []).forEach((review) => {
    reviewList.insertAdjacentHTML(
      "beforeend",
      `<article class="review">
          <div class="review__head"><span>${escapeHtml(review.customerName)}</span><span class="review__date">${escapeHtml(formatReviewDate(review.createdAt))}</span></div>
          <span class="stars" style="--rating:${Number(review.rating) || 0}" aria-label="${escapeHtml(review.rating)} out of 5"></span>
          <p class="review__text">${escapeHtml(review.comment ?? "")}</p>
      </article>`,
    );
  });
  document.getElementById("show-more-reviews").classList.toggle("d-none", !paged?.hasNext);
}

function setupMoreReviews(restaurantId) {
  const button = document.getElementById("show-more-reviews");
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      const response = await fetch(`${restaurantURL}/${encodeURIComponent(restaurantId)}/reviews?page=${reviewsPage + 1}`);
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      const data = await response.json();
      reviewsPage += 1;
      appendReviews(data.reviews);
    } catch (err) {
      console.error("[Loqma] Could not load more reviews:", err);
    } finally {
      button.disabled = false;
    }
  });
}

async function getCart() {
  const userId = localStorage.getItem("loqma_id");
  const token = localStorage.getItem("loqma_token");
  if (!userId || !token) {
    cart = null;
    return;
  }

  const res = await fetch(`${baseUrl}/api/carts/user/${encodeURIComponent(userId)}/receipt`, {
    method: "GET",
    headers: authHeaders(),
  });

  if (!res.ok) {
    cart = null;
    if (res.status === 401 || res.status === 403) return;
    throw new Error(`${res.status} ${res.statusText}`);
  }

  cart = await res.json();
  updateCartRedirect();
}

function updateCartItemCount() {
  const cartBarCount = document.getElementById("cart-bar-count");
  if (cartBarCount) {
    cartBarCount.innerText = cart?.itemCount ? cart.itemCount : "0";
  }
  if (window.LoqmaNavbar && window.LoqmaNavbar.refreshCartBadge) {
    window.LoqmaNavbar.refreshCartBadge();
  }
}

function updateCartPrice() {
  document.getElementById("cart-bar-total").innerText = `EGP ${currencyFormatter.format(cart?.subtotal ? cart.subtotal : 0)}`;
}

async function updateDataFromCart() {
  try {
    await getCart();
  } catch (error) {
    console.error("[Loqma] Could not load cart:", error);
  }
  updateCartItemCount();
  updateCartPrice();
  applyOutOfRangeState();
  updateMenuItemControls();
}

function updateCartRedirect() {
  if (!cart?.id) return;
  const cartBar = document.getElementById("cart-bar");
  const cartIcon = document.getElementById("cart-icon");
  if (cartBar) cartBar.href = `cart.html?id=${encodeURIComponent(cart.id)}`;
  if (cartIcon) cartIcon.href = `cart.html?id=${encodeURIComponent(cart.id)}`;
}

const currencyFormatter = new Intl.NumberFormat("en-EG", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

async function clearCart() {
  if (!cart?.id) return;
  const response = await fetch(`${baseUrl}/api/carts/${encodeURIComponent(cart.id)}/items`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (response.status === 401 || response.status === 403) {
    if (typeof Auth !== "undefined" && Auth.expireSession) Auth.expireSession();
    throw new Error("Please log in to update your cart.");
  }
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  await updateDataFromCart();
}

function promptReplaceCart(menuItemId, selectedSizeId = null, selectedExtraIds = [], optionsModal = null) {
  const modalEl = document.getElementById("replace-cart-modal");
  const confirmBtn = document.getElementById("replace-cart-confirm");
  if (!modalEl || !confirmBtn) return;

  const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
  if (optionsModal) {
    optionsModal.hide();
  }
  confirmBtn.onclick = async () => {
    confirmBtn.disabled = true;
    try {
      await clearCart();
      await addItem(menuItemId, selectedSizeId, selectedExtraIds);
      modal.hide();
    } catch (error) {
      console.error("[Loqma] Could not replace cart:", error);
      modal.hide();
      showCartError(error.message);
    } finally {
      confirmBtn.disabled = false;
    }
  };
  modal.show();
}

function watchButtons() {
  const menuSections = document.getElementById("menu-sections");
  menuSections.addEventListener("click", async (event) => {
    const actionButton = event.target.closest("[data-cart-action]");
    if (!actionButton || !menuSections.contains(actionButton)) return;

    const menuCard = actionButton.closest(".menu-card");
    const menuItemId = menuCard?.dataset.itemId;
    if (!menuItemId) return;

    const action = actionButton.dataset.cartAction;
    const menuItem = menuItemsById.get(menuItemId);
    if ((action === "add" || action === "increment") && hasMenuItemOptions(menuItem)) {
      openItemOptions(menuItemId);
      return;
    }

    try {
      if (!localStorage.getItem("loqma_token") || !localStorage.getItem("loqma_id")) {
        if (typeof Auth !== "undefined" && Auth.expireSession) {
          Auth.expireSession();
          return;
        }
        throw new Error("Please log in to add items to your cart.");
      }

      if (!Array.isArray(cart?.items)) {
        await updateDataFromCart();
      }
      if (!cart?.id) {
        if (typeof Auth !== "undefined" && Auth.expireSession) {
          Auth.expireSession();
          return;
        }
        throw new Error("Please log in to add items to your cart.");
      }

      const matchingItems = (cart?.items ?? []).filter((item) => item.menuItemId === menuItemId);
      const baseItem = matchingItems.find(
        (item) => item.menuItemId === menuItemId && !item.selectedSizeId && (item.selectedExtras?.length ?? 0) === 0,
      );

      switch (action) {
        case "add":
        case "increment":
          if (baseItem) {
            await changeQuantity(baseItem.id, baseItem.quantity + 1);
          } else if (!cart.items.length || (await fromSameRestaurant(menuItemId, cart.items[0].menuItemId))) {
            await addItem(menuItemId);
          } else {
            promptReplaceCart(menuItemId);
          }
          break;
        case "decrement": {
          const itemToReduce = baseItem ?? matchingItems[0];
          if (!itemToReduce) return;
          if (itemToReduce.quantity > 1) {
            await changeQuantity(itemToReduce.id, itemToReduce.quantity - 1);
          } else {
            await removeItem(itemToReduce.id);
          }
          break;
        }
      }
    } catch (error) {
      console.error("[Loqma] Could not update cart:", error);
      showCartError(error.message);
    }
  });

  const optionsContent = document.getElementById("item-options-content");
  optionsContent?.addEventListener("change", updateItemOptionsTotal);
  document.getElementById("item-options-add")?.addEventListener("click", async () => {
    if (!currentMenuItem) return;

    const modalEl = document.getElementById("item-options-modal");
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    const selectedSizeId = optionsContent.querySelector('input[name="item-size"]:checked')?.value || null;
    const selectedExtraIds = Array.from(optionsContent.querySelectorAll('input[name="item-extra"]:checked'), (input) => input.value);
    const addButton = document.getElementById("item-options-add");
    const errorMessage = document.getElementById("item-options-error");
    addButton.disabled = true;
    errorMessage.textContent = "";
    try {
      const addedToCart = await addConfiguredItem(currentMenuItem.id, selectedSizeId, selectedExtraIds, modal);
      if (addedToCart) modal.hide();
    } catch (error) {
      console.error("[Loqma] Could not add configured item:", error);
      errorMessage.textContent = error.message || "Could not add this item. Please try again.";
    } finally {
      addButton.disabled = false;
    }
  });
}

function hasMenuItemOptions(menuItem) {
  return Boolean(
    menuItem && ((Array.isArray(menuItem.sizes) && menuItem.sizes.length) || (Array.isArray(menuItem.extras) && menuItem.extras.length)),
  );
}

function openItemOptions(menuItemId) {
  const menuItem = menuItemsById.get(menuItemId);
  const modalEl = document.getElementById("item-options-modal");
  const content = document.getElementById("item-options-content");
  if (!menuItem || !modalEl || !content) return;

  currentMenuItem = menuItem;
  const discountPercent = getDiscountPercent(menuItem);
  const sizes = Array.isArray(menuItem.sizes) ? menuItem.sizes : [];
  const extras = Array.isArray(menuItem.extras) ? menuItem.extras : [];
  document.getElementById("item-options-title").textContent = menuItem.name || "Choose options";
  document.getElementById("item-options-description").textContent = menuItem.description || "";
  document.getElementById("item-options-error").textContent = "";

  const sizeOptions = sizes.length
    ? `
            <fieldset class="menu-options__group">
                <legend>Size</legend>
                <label class="menu-option">
                    <input type="radio" name="item-size" value="" checked>
                    <span class="menu-option__name">Regular</span>
                    <span class="menu-option__price">${renderPrice(menuItem.price, discountPercent)}</span>
                </label>
                ${sizes
                  .map(
                    (size) => `
                    <label class="menu-option">
                        <input type="radio" name="item-size" value="${escapeHtml(size.id)}">
                        <span class="menu-option__name">${escapeHtml(size.name)}</span>
                        <span class="menu-option__price">${renderPrice(size.price, discountPercent)}</span>
                    </label>
                `,
                  )
                  .join("")}
            </fieldset>
        `
    : "";
  const extraOptions = extras.length
    ? `
            <fieldset class="menu-options__group">
                <legend>Extras</legend>
                ${extras
                  .map(
                    (extra) => `
                    <label class="menu-option">
                        <input type="checkbox" name="item-extra" value="${escapeHtml(extra.id)}">
                        <span class="menu-option__name">${escapeHtml(extra.name)}</span>
                        <span class="menu-option__price">+${formatMoney(extra.price)}</span>
                    </label>
                `,
                  )
                  .join("")}
            </fieldset>
        `
    : "";

  content.innerHTML = `${sizeOptions}${extraOptions}`;
  updateItemOptionsTotal();
  bootstrap.Modal.getOrCreateInstance(modalEl).show();
}

function updateItemOptionsTotal() {
  if (!currentMenuItem) return;
  const content = document.getElementById("item-options-content");
  const selectedSizeId = content.querySelector('input[name="item-size"]:checked')?.value;
  const size = currentMenuItem.sizes?.find((option) => option.id === selectedSizeId);
  const discountPercent = getDiscountPercent(currentMenuItem);
  let total = discountedPrice(size ? size.price : currentMenuItem.price, discountPercent);
  content.querySelectorAll('input[name="item-extra"]:checked').forEach((input) => {
    const extra = currentMenuItem.extras?.find((option) => option.id === input.value);
    if (extra) total += Number(extra.price) || 0;
  });
  document.getElementById("item-options-total").textContent = formatMoney(total);
}

async function addConfiguredItem(menuItemId, selectedSizeId, selectedExtraIds, optionsModal) {
  if (!localStorage.getItem("loqma_token") || !localStorage.getItem("loqma_id")) {
    if (typeof Auth !== "undefined" && Auth.expireSession) {
      Auth.expireSession();
      return false;
    }
    throw new Error("Please log in to add items to your cart.");
  }

  if (!Array.isArray(cart?.items)) {
    await updateDataFromCart();
  }
  if (!cart?.id) {
    if (typeof Auth !== "undefined" && Auth.expireSession) {
      Auth.expireSession();
      return false;
    }
    throw new Error("Please log in to add items to your cart.");
  }

  if (!cart.items.length || (await fromSameRestaurant(menuItemId, cart.items[0].menuItemId))) {
    await addItem(menuItemId, selectedSizeId, selectedExtraIds);
    return true;
  } else {
    promptReplaceCart(menuItemId, selectedSizeId, selectedExtraIds, optionsModal);
    return false;
  }
}

function updateMenuItemControls() {
  const items = Array.isArray(cart?.items) ? cart.items : [];
  document.querySelectorAll(".menu-card").forEach((menuCard) => {
    const menuItemId = menuCard.dataset.itemId;
    const controls = menuCard.querySelector(".menu-card__controls");
    if (!menuItemId || !controls) return;

    const quantity = items.filter((item) => item.menuItemId === menuItemId).reduce((total, item) => total + (Number(item.quantity) || 0), 0);
    const itemName = menuCard.querySelector(".menu-card__name")?.textContent ?? "item";
    if (hasMenuItemOptions(menuItemsById.get(menuItemId))) {
      controls.innerHTML = `
                <button type="button" class="menu-card__add" data-cart-action="add" aria-label="Choose options for ${escapeHtml(itemName)}">
                    <span class="material-symbols-outlined icon-20">add</span>
                </button>
            `;
      return;
    }

    if (quantity === 0) {
      controls.innerHTML = `
                <button type="button" class="menu-card__add" data-cart-action="add" aria-label="Add ${escapeHtml(itemName)} to cart">
                    <span class="material-symbols-outlined icon-20">add</span>
                </button>
            `;
      return;
    }

    controls.innerHTML = `
            <div class="menu-card__quantity" role="group" aria-label="${quantity} ${escapeHtml(itemName)} in cart">
                <button type="button" class="menu-card__quantity-button" data-cart-action="decrement" aria-label="Remove one ${escapeHtml(itemName)}">
                    <span class="material-symbols-outlined icon-18">remove</span>
                </button>
                <span class="menu-card__quantity-value" aria-live="polite">${quantity}</span>
                <button type="button" class="menu-card__quantity-button" data-cart-action="increment" aria-label="Add one ${escapeHtml(itemName)}">
                    <span class="material-symbols-outlined icon-18">add</span>
                </button>
            </div>
        `;
  });
}

async function addItem(menuItemId, selectedSizeId = null, selectedExtraIds = []) {
  if (!cart?.id) {
    throw new Error("Cart is not available");
  }

  const res = await fetch(`${baseUrl}/api/carts/${encodeURIComponent(cart.id)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({
      menuItemId,
      quantity: 1,
      selectedSizeId,
      selectedExtraIds,
    }),
  });

  if (res.status === 401 || res.status === 403) {
    if (typeof Auth !== "undefined" && Auth.expireSession) Auth.expireSession();
    throw new Error("Please log in to add items to your cart.");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || "Could not add this item. Please try again.");
  }

  await updateDataFromCart();
}

async function removeItem(cartItemId) {
  const res = await fetch(`${baseUrl}/api/carts/${encodeURIComponent(cartItemId)}`, {
    method: "DELETE",
    headers: authHeaders(),
  });

  if (res.status === 401 || res.status === 403) {
    if (typeof Auth !== "undefined" && Auth.expireSession) Auth.expireSession();
    throw new Error("Please log in to update your cart.");
  }
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`);
  }

  await updateDataFromCart();
}

async function changeQuantity(cartItemId, quantity) {
  const res = await fetch(`${baseUrl}/api/carts/${encodeURIComponent(cartItemId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(quantity),
  });

  if (res.status === 401 || res.status === 403) {
    if (typeof Auth !== "undefined" && Auth.expireSession) Auth.expireSession();
    throw new Error("Please log in to update your cart.");
  }
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`);
  }

  await updateDataFromCart();
}

async function fromSameRestaurant(item1Id, item2Id) {
  const params = new URLSearchParams({ item1Id, item2Id });
  const res = await fetch(`${baseUrl}/api/carts/items/compare/restaurant?${params}`);

  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`);
  }
  return res.json();
}
