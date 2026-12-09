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
    window.addEventListener("loqma:addresses-changed", () => loadRestaurantDetails(restaurantId));
});

let cart;
let isOutOfRange = false;
const baseUrl = "http://localhost:8080";
const restaurantURL = `${baseUrl}/api/customer/restaurants`;
const menuURL = `${baseUrl}/api/restaurants`;
const userId = localStorage.getItem('userId');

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
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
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
        const coords = window.LoqmaCustomerLocation
            ? await window.LoqmaCustomerLocation.getCoords()
            : null;
        const qs = coords ? `?lat=${encodeURIComponent(coords.lat)}&lng=${encodeURIComponent(coords.lng)}` : "";
        const response = await fetch(
            `${restaurantURL}/${encodeURIComponent(restaurantId)}${qs}`,
        );
        if (!response.ok) {
            throw new Error(`${response.status} ${response.statusText}`);
        }

        const restaurant = await response.json();
        isOutOfRange = restaurant.isInDeliveryRange === false;
        applyOutOfRangeState();
        const name = restaurant.name || "Restaurant";
        document.title = `${name} - Loqma`;

        document.getElementById("restaurant-name").textContent = name;
        document.getElementById("mobile-restaurant-name").textContent = name;
        document.getElementById("restaurant-address").textContent = restaurant.address || "Address unavailable";
        document.getElementById("restaurant-phone").textContent = restaurant.phone || "Phone unavailable";
        document.getElementById("restaurant-delivery-fee").textContent = `EGP ${formatAmount(restaurant.deliveryFee)} delivery`;
        document.getElementById("restaurant-min-order").textContent = `Min EGP ${formatAmount(restaurant.minimumOrderAmount)}`;

        const deliveryMinutes = Number(restaurant.deliveryTimeMinutes ?? restaurant.prepTime,);
        document.getElementById("restaurant-delivery-time").textContent =
            Number.isFinite(deliveryMinutes)
                ? `${Math.round(deliveryMinutes)} min`
                : "Unavailable";

        const status = document.getElementById("restaurant-status");
        const isOpen = restaurant.isOpen === true;
        status.textContent = isOpen ? "Open now" : "Closed";
        status.classList.toggle("is-closed", !isOpen);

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
            document.getElementById("promo-text").textContent =
                "Deals available on this menu";
        }
    } catch (err) {
        console.error("[Loqma] Could not load restaurant details:", err);
        document.getElementById("restaurant-name").textContent =
            "Restaurant details unavailable";
        document.getElementById("mobile-restaurant-name").textContent =
            "Restaurant unavailable";
    }
}

function formatAmount(value) {
    if (value == null || value === "") return "—";
    const amount = Number(value);
    return Number.isFinite(amount) ? amount.toLocaleString() : "—";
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

    try {
        const response = await fetch(
            `${menuURL}/${encodeURIComponent(restaurantId)}/menu`,
        );
        if (!response.ok)
            throw new Error(`${response.status} ${response.statusText}`);

        const menuItems = await response.json();
        const categories = Array.isArray(menuItems?.categories)
            ? menuItems.categories
            : [];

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
                const desc = escapeHtml(menuItem.description ?? "");
                const available = menuItem.available !== false;
                const photoAttr = menuItem.photo
                    ? ` src="${escapeHtml(menuItem.photo)}"`
                    : "";
                categoryList.innerHTML += `
                <article class="menu-card${available ? "" : " is-unavailable"}" id="menu-item-${count}" data-item-id="${escapeHtml(menuItem.id)}">
                <div class="menu-card__body">
                    <div>
                    <div class="menu-card__name-row">
                        <h3 class="menu-card__name" id="menu-item-${count}-name">${escapeHtml(menuItem.name)}</h3>
                        <span class="unavailable-badge">Out of stock</span>
                    </div>
                    <p class="menu-card__desc" id="menu-item-${count}-description">${desc}</p>
                    </div>
                    <p class="menu-card__price" id="menu-item-${count}-price">${escapeHtml(menuItem.price)} EGP</p>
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
        const response = await fetch(
            `${restaurantURL}/${encodeURIComponent(restaurantId)}/reviews`,
        );
        if (!response.ok)
            throw new Error(`${response.status} ${response.statusText}`);
        const restaurantReviews = await response.json();

        const avgNum =
            restaurantReviews.averageRating != null
                ? Number(restaurantReviews.averageRating)
                : 0;
        const averageRating = Number.isFinite(avgNum) ? avgNum : 0;
        const parsedTotal = Number(restaurantReviews.totalReviews ?? 0);
        const totalReviews = Number.isFinite(parsedTotal) ? parsedTotal : 0;

        document.getElementById("restaurant-rating").textContent =
            averageRating.toFixed(1);
        document.getElementById("restaurant-reviews-count").textContent =
            String(totalReviews);

        document.getElementById("reviews-average").innerText =
            averageRating.toFixed(1);
        document.getElementById("reviews-average-mobile").innerText =
            averageRating.toFixed(1);

        document.getElementById("reviews-stars").style =
            `--rating:${averageRating}`;
        document.getElementById("reviews-stars").ariaLabel =
            `${averageRating} out of 5`;

        document.getElementById("reviews-total").innerText = totalReviews;
        document.getElementById("reviews-total-mobile").innerText = totalReviews;

        for (let i = 5; i > 0; i--) {
            const width =
                totalReviews > 0
                    ? Math.round(
                        ((restaurantReviews.ratingCounts?.[i] ?? 0) / totalReviews) * 100,
                    )
                    : 0;
            document.getElementById(`rating-${i}-bar`).style = `width:${width}%`;
            document.getElementById(`rating-${i}-percent`).innerText = `${width}%`;
        }

        const reviewList = document.getElementById("review-list");
        reviewList.innerHTML = "";
        const items = restaurantReviews.reviews?.items || [];
        items.forEach((review, count) => {
            reviewList.innerHTML += `
                <article class="review" id="review-${count}">
                    <div class="review__head"><span id="review-${count}-author">${escapeHtml(review.customerName)}</span><span class="review__date" id="review-${count}-date">${escapeHtml(review.createdAt ?? "")}</span></div>
                    <span class="stars" id="review-${count}-stars" style="--rating:${Number(review.rating) || 0}" aria-label="${escapeHtml(review.rating)} out of 5"></span>
                    <p class="review__text" id="review-${count}-text">${escapeHtml(review.comment ?? "")}</p>
                </article>
            `;
        });
    } catch (err) {
        console.error("[Loqma] Could not load reviews:", err);
    }
}

async function getCart() {
    const res = await fetch(`${baseUrl}/api/carts/user/${localStorage.getItem("loqma_id")}/receipt`, {
        method: "GET"
    });

    cart = await res.json();
    
    updateCartRedirect();
}

function updateCartItemCount() {
    const cartBarCount = document.getElementById("cart-bar-count");
    if (cartBarCount) {
        cartBarCount.innerText = cart.itemCount ? cart.itemCount : "0";
    }
    if (window.LoqmaNavbar && window.LoqmaNavbar.refreshCartBadge) {
        window.LoqmaNavbar.refreshCartBadge();
    }
}

function updateCartPrice(){
    document.getElementById("cart-bar-total").innerText = `EGP ${currencyFormatter.format(cart.subtotal ? cart.subtotal : 0)}`;
}

async function updateDataFromCart(){
    await getCart();
    updateCartItemCount();
    updateCartPrice();
    applyOutOfRangeState();
    updateMenuItemControls();
}

function updateCartRedirect() {
    document.getElementById("cart-bar").href = `cart.html?id=${cart.id}`;
    document.getElementById("cart-icon").href = `cart.html?id=${cart.id}`;
}

const currencyFormatter = new Intl.NumberFormat("en-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

async function clearCart() {
    if (!cart?.id) return;
    const response = await fetch(`${baseUrl}/api/carts/${encodeURIComponent(cart.id)}/items`, {
        method: "DELETE",
    });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    await updateDataFromCart();
}

function promptReplaceCart(menuItemId) {
    const modalEl = document.getElementById("replace-cart-modal");
    const confirmBtn = document.getElementById("replace-cart-confirm");
    if (!modalEl || !confirmBtn) return;

    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    confirmBtn.onclick = async () => {
        confirmBtn.disabled = true;
        try {
            await clearCart();
            await addItem(menuItemId);
            modal.hide();
        } catch (error) {
            console.error("[Loqma] Could not replace cart:", error);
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

        try {
            if (!Array.isArray(cart?.items)) {
                await updateDataFromCart();
            }

            const matchingItems = (cart?.items ?? []).filter((item) =>
                item.menuItemId === menuItemId
            );
            const baseItem = matchingItems.find((item) =>
                item.menuItemId === menuItemId
                && !item.selectedSizeId
                && (item.selectedExtras?.length ?? 0) === 0
            );

            switch (actionButton.dataset.cartAction) {
                case "add":
                case "increment":
                    if (baseItem) {
                        await changeQuantity(baseItem.id, baseItem.quantity + 1);
                    } else if (
                        !cart.items.length
                        || await fromSameRestaurant(menuItemId, cart.items[0].menuItemId)
                    ) {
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
        }
    });
}

function updateMenuItemControls() {
    const items = Array.isArray(cart?.items) ? cart.items : [];
    document.querySelectorAll(".menu-card").forEach((menuCard) => {
        const menuItemId = menuCard.dataset.itemId;
        const controls = menuCard.querySelector(".menu-card__controls");
        if (!menuItemId || !controls) return;

        const quantity = items
            .filter((item) => item.menuItemId === menuItemId)
            .reduce((total, item) => total + (Number(item.quantity) || 0), 0);
        const itemName = menuCard.querySelector(".menu-card__name")?.textContent ?? "item";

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

async function addItem(menuItemId) {
    if (!cart?.id) {
        throw new Error("Cart is not available");
    }

    const res = await fetch(`${baseUrl}/api/carts/${encodeURIComponent(cart.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menuItemId, quantity: 1 })
    });

    if (!res.ok) {
        throw new Error(`${res.status} ${res.statusText}`);
    }

    await updateDataFromCart();
}

async function removeItem(cartItemId) {
    const res = await fetch(`${baseUrl}/api/carts/${encodeURIComponent(cartItemId)}`, {
        method: "DELETE"
    });

    if (!res.ok) {
        throw new Error(`${res.status} ${res.statusText}`);
    }

    await updateDataFromCart();
}

async function changeQuantity(cartItemId, quantity) {
    const res = await fetch(`${baseUrl}/api/carts/${encodeURIComponent(cartItemId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(quantity)
    });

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