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
        document.getElementById("cart-items").textContent =
            "Could not load your cart. Please refresh the page.";
        return;
    }

    displayRetaurantDetails();
    loadCartItems();
    watchButtons();
    loadMinOrder();
    loadReceipt();

});

const cartUrl = `${API_BASE_URL}/api/carts`;
let cart, restaurantId;

async function fetchCart() {
    let cartId;
    
    try {
        URLSearchParams(window.location.search).getAll();
        cartId = new URLSearchParams(window.location.search).get('id');
        if (!cartId) {
            throw new Error("Missing cart id");
        }

        let res = await fetch(
            `${cartUrl}/${encodeURIComponent(cartId)}/receipt`
        );

        if (!res.ok) {
            throw new Error(`${res.status} ${res.statusText}`);
        }

        cart = await res.json();
    } catch {      
        let res = await fetch(`${cartUrl}/user/${localStorage.getItem('loqma_id')}/receipt`, {method: "GET"});
        cart = await res.json();
    }
}

const currencyFormatter = new Intl.NumberFormat("en-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

function formatMoney(value) {
    return `EGP ${currencyFormatter.format(Number(value) || 0)}`;
}

function loadCartItems() {
    document.getElementById("cart-items").innerHTML = "";

    let item;
    for (i in cart.items) {
        item = cart.items[i];

        let extras = [];
        for (i in item.selectedExtras){
            extras[i] = item.selectedExtras[i].name;           
        }
        extras.join(",");
        

        document.getElementById("cart-items").innerHTML += `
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
        const item = r.target.closest('.cart-item');
        if (!item) return;

        const itemId = item.dataset.itemId;
        const action = r.target.closest('[data-action]')?.dataset.action;

        if (r.target.closest('.cart-item__remove')) deleteItem(itemId);
        else if (action === 'increment') changeQuantity(itemId, +1);
        else if (action === 'decrement') changeQuantity(itemId, -1);
    })
}

async function changeQuantity(itemId, delta) {
    const newQuantity = cart.items.find((i) => i.id === itemId).quantity + delta;

    const res = await fetch(`${cartUrl}/${encodeURIComponent(itemId)}`, {
        method: "PATCH",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(newQuantity)
    });

    if (!res.ok) {
        throw new Error(`${res.status} ${res.statusText}`);
    }

    updateCartBadge()
    reloadCart();
}

async function deleteItem(itemId) {
    const res = await fetch(`${cartUrl}/${itemId}`, {
        method: "DELETE",
        headers: {"Content-Type": "application/json"}
    })

    updateCartBadge();
    reloadCart();
}

async function reloadCart() {
    await fetchCart();
    loadCartItems();
    loadMinOrder();
    loadReceipt();
}

function loadMinOrder() {
    const minOrderBox = document.getElementById("min-order-box");
    const subtotal = Number(cart.subtotal);
    const minimumOrder = Number(cart.minimumOrderAmount);
    const isBelow = subtotal < minimumOrder;
    const remaining = Math.max(minimumOrder - subtotal, 0);
    const progress = minimumOrder > 0
        ? Math.min(Math.max((subtotal / minimumOrder) * 100, 0), 100)
        : 100;
    const progressValue = minimumOrder > 0
        ? Math.min(Math.max(subtotal, 0), minimumOrder)
        : 0;

    minOrderBox.classList.add("min-order");
    minOrderBox.classList.toggle("is-below", isBelow);

    minOrderBox.innerHTML = `
        <div class="min-order__row">
            <span class="min-order__status">
                <span class="material-symbols-outlined icon-18" aria-hidden="true">
                    ${isBelow ? "info" : "check_circle"}
                </span>
                <span id="min-order-text">
                    ${isBelow
                        ? `Add ${formatMoney(remaining)} to reach the minimum order`
                        : `Minimum order reached (${formatMoney(minimumOrder)})`}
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
}

function updateCartBadge() {
    const cartBadge = document.getElementById("cart-badge");
    if (cart.itemCount) {
        cartBadge.innerText = cart.itemCount;
        cartBadge.className = 'icon-button__badge';
    } else {
        cartBadge.innerText = "";
        cartBadge.className = "";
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
        headers: { Authorization: `Bearer ${token}` }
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

    try {cart.items[0].id}
    catch {
        restaurantSection.innerHTML = `
            <div class="empty-cart-error" role="alert">Your cart is empty. Add items.</div>
        `;
        return;
    }

    let res = await fetch(`${cartUrl}/items/restaurant?itemId=${cart.items[0].id}`, {
        method: "GET"
    });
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