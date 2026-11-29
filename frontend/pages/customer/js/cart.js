document.addEventListener("DOMContentLoaded", async () => {    
    try {
        await fetchCart();
    } catch (error) {
        console.error(error);
    }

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
