(() => {
  const ACTIVE_STATUSES = new Set([
    "PLACED",
    "ACCEPTED",
    "PREPARING",
    "READY",
    "PICKED_UP",
  ]);

  let allOrders = [];
  let currentFilter = "all";

  function formatCurrency(amount) {
    return `${Number(amount || 0).toFixed(2)} EGP`;
  }

  function formatDate(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function statusBadgeClass(status) {
    if (ACTIVE_STATUSES.has(status)) return "order-status--active";
    if (status === "DELIVERED") return "order-status--delivered";
    return "order-status--cancelled";
  }

  function formatStatusLabel(status) {
    return (status || "").replace(/_/g, " ");
  }

  function renderState({ icon, title, subtitle, actionHtml = "" }) {
    const stateEl = document.getElementById("orders-state");
    const listEl = document.getElementById("orders-list");
    listEl.innerHTML = "";
    stateEl.classList.remove("d-none");
    stateEl.innerHTML = `
      <span class="material-symbols-outlined orders-state__icon">${icon}</span>
      <h2 class="h5 fw-bold mb-1">${title}</h2>
      <p class="text-muted mb-3">${subtitle}</p>
      ${actionHtml}
    `;
  }

  function renderOrders() {
    const stateEl = document.getElementById("orders-state");
    const listEl = document.getElementById("orders-list");

    const filtered = allOrders.filter((o) => {
      if (currentFilter === "active") return ACTIVE_STATUSES.has(o.status);
      if (currentFilter === "past") return !ACTIVE_STATUSES.has(o.status);
      return true;
    });

    if (!filtered.length) {
      renderState({
        icon: "receipt_long",
        title: "No orders found",
        subtitle:
          currentFilter === "all"
            ? "You haven't placed any orders yet."
            : `You have no ${currentFilter} orders.`,
        actionHtml:
          '<a href="restaurant-list.html" class="order-btn-primary d-inline-block">Browse restaurants</a>',
      });
      return;
    }

    stateEl.classList.add("d-none");
    listEl.innerHTML = filtered
      .map((order) => {
        const itemsSummary = (order.items || [])
          .map((i) => `${i.quantity}x ${i.itemName}`)
          .join(", ");
        const logo =
          order.restaurantLogoUrl || "../../assets/images/placeholder-food.png";

        return `
          <article class="order-card">
            <div class="d-flex align-items-start justify-content-between gap-3">
              <div class="d-flex align-items-center gap-3">
                <img src="${logo}" alt="${order.restaurantName}" class="order-card__logo" onerror="this.style.visibility='hidden'">
                <div>
                  <div class="order-card__restaurant">${order.restaurantName}</div>
                  <div class="order-card__meta">#${order.orderNumber} · ${formatDate(order.orderDate)}</div>
                </div>
              </div>
              <span class="order-status ${statusBadgeClass(order.status)}">
                ${formatStatusLabel(order.status)}
              </span>
            </div>

            <div class="order-card__items">
              ${itemsSummary || "Order items"}
            </div>

            <div class="order-card__footer d-flex flex-wrap align-items-center justify-content-between gap-2">
              <div>
                <span class="text-muted small me-2">Total</span>
                <span class="order-card__total">${formatCurrency(order.totalAmount)}</span>
              </div>
              <div class="d-flex align-items-center gap-2">
                <button type="button" class="order-btn-outline" data-order-id="${order.id}">
                  View details
                </button>
                <a href="restaurant.html?id=${encodeURIComponent(order.restaurantId)}" class="order-btn-primary">
                  Visit restaurant
                </a>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    listEl.querySelectorAll("[data-order-id]").forEach((btn) => {
      btn.addEventListener("click", () => openDetails(btn.dataset.orderId));
    });
  }

  function openDetails(orderId) {
    const order = allOrders.find((o) => o.id === orderId);
    if (!order) return;

    const body = document.getElementById("order-details-body");
    const itemsHtml = (order.items || [])
      .map(
        (item) => `
        <div class="d-flex justify-content-between py-2 border-bottom">
          <div>
            <div class="fw-semibold">${item.quantity}x ${item.itemName}</div>
            ${item.selectedSize ? `<div class="small text-muted">Size: ${item.selectedSize}</div>` : ""}
            ${item.selectedExtras && item.selectedExtras.length ? `<div class="small text-muted">Extras: ${item.selectedExtras.join(", ")}</div>` : ""}
            ${item.customerNote ? `<div class="small text-muted">Note: ${item.customerNote}</div>` : ""}
          </div>
          <div class="fw-semibold">${formatCurrency(item.priceAtPlacement * item.quantity)}</div>
        </div>
      `
      )
      .join("");

    body.innerHTML = `
      <div class="mb-3">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <span class="fw-bold fs-5">${order.restaurantName}</span>
          <span class="order-status ${statusBadgeClass(order.status)}">${formatStatusLabel(order.status)}</span>
        </div>
        <div class="small text-muted">Order #${order.orderNumber} · ${formatDate(order.orderDate)}</div>
        ${order.deliveryAddressSummary ? `<div class="small text-muted mt-1">Deliver to: ${order.deliveryAddressSummary}</div>` : ""}
      </div>

      <div class="mb-3">${itemsHtml}</div>

      <div class="small">
        <div class="d-flex justify-content-between mb-1"><span>Subtotal</span><span>${formatCurrency(order.subtotal)}</span></div>
        <div class="d-flex justify-content-between mb-1"><span>Delivery fee</span><span>${formatCurrency(order.deliveryFee)}</span></div>
        <div class="d-flex justify-content-between mb-1"><span>Service fee</span><span>${formatCurrency(order.serviceFee)}</span></div>
        <div class="d-flex justify-content-between mb-1"><span>Tax</span><span>${formatCurrency(order.tax)}</span></div>
        ${order.discount > 0 ? `<div class="d-flex justify-content-between mb-1 text-success"><span>Discount</span><span>-${formatCurrency(order.discount)}</span></div>` : ""}
        <div class="d-flex justify-content-between fw-bold fs-6 pt-2 border-top mt-2">
          <span>Total</span><span>${formatCurrency(order.totalAmount)}</span>
        </div>
      </div>
    `;

    const modal = new bootstrap.Modal(
      document.getElementById("orderDetailsModal")
    );
    modal.show();
  }

  async function loadOrders() {
    const token =
      typeof Auth !== "undefined" && Auth.getToken ? Auth.getToken() : null;
    if (!token) {
      renderState({
        icon: "lock",
        title: "Sign in to view your orders",
        subtitle: "Log in to see your active deliveries and order history.",
        actionHtml:
          '<a href="../../pages/auth/login.html" class="order-btn-primary d-inline-block">Log in</a>',
      });
      return;
    }

    renderState({
      icon: "hourglass_empty",
      title: "Loading your orders...",
      subtitle: "Please wait a moment.",
    });

    const BASE =
      typeof API_BASE_URL !== "undefined"
        ? API_BASE_URL
        : "http://localhost:8080";

    try {
      const res = await fetch(`${BASE}/api/customer/orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      allOrders = await res.json();
      renderOrders();
    } catch (err) {
      renderState({
        icon: "error_outline",
        title: "Could not load orders",
        subtitle: err.message || "Please try again later.",
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".orders-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document
          .querySelectorAll(".orders-tab")
          .forEach((t) => t.classList.remove("orders-tab--active"));
        tab.classList.add("orders-tab--active");
        currentFilter = tab.dataset.filter;
        renderOrders();
      });
    });

    loadOrders();
  });
})();
