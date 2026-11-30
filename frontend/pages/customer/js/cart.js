document.addEventListener("DOMContentLoaded", async () => {    
    try {
        await fetchCart();
    } catch (error) {
        console.error(error);
    }

    loadCartItems();
    loadMinOrder();
    loadReceipt();

});


let cart;

async function fetchCart() {
    const cartId = new URLSearchParams(window.location.search).get("id");

    if (!cartId) {
        throw new Error("Missing cart id");
    }

    const res = await fetch(
        `http://localhost:8080/api/carts/${encodeURIComponent(cartId)}/receipt`
    );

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
    let item;
    for (i in cart.items) {
        item = cart.items[i];

        let extras = [];
        for (i in item.selectedExtras){
            extras[i] = item.selectedExtras[i].name;           
        }
        extras.join(",");
        

        document.getElementById("cart-items").innerHTML += `
        <article class="cart-item">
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
            <button type="button" class="quantity__button" id="item-${i}-decrease" aria-label="Decrease quantity"><span class="material-symbols-outlined icon-18">remove</span></button>
            <span class="quantity__value" id="item-${i}-quantity">${item.quantity}</span>
            <button type="button" class="quantity__button" id="item-${i}-increase" aria-label="Increase quantity"><span class="material-symbols-outlined icon-18">add</span></button>
            </div>
        </div>
        <button type="button" class="cart-item__remove" id="item-${i}-remove" aria-label="Remove item"><span class="material-symbols-outlined icon-20">close</span></button>
        <span class="cart-item__price" id="item-${i}-price">EGP ${item.linePrice}</span>
        </article>
        `;
    }
}

async function increment() {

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
    document.getElementById("items-count").innerText = cart.items?.length ?? 0;
    document.getElementById("subtotal").innerText = formatMoney(cart.subtotal);
    document.getElementById("delivery-fee").innerText = formatMoney(cart.deliveryFee);
    document.getElementById("service-fee").innerText = formatMoney(cart.serviceFee);
    document.getElementById("tax").innerText = formatMoney(cart.tax);
    document.getElementById("total").innerText = formatMoney(cart.totalPrice);
    document.getElementById("checkout-total").innerText = formatMoney(cart.totalPrice);
}
