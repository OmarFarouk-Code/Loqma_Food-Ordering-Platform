(() => {
  const ACTIVE_STATUSES = new Set([
    "PLACED",
    "ACCEPTED",
    "PREPARING",
    "READY",
    "PICKED_UP",
  ]);
  const TRACKING_REFRESH_MS = 10000;
  const CANCELLABLE_STATUSES = new Set(["PLACED", "ACCEPTED"]); // same rule as the backend
  const TRACKING_STEPS = [
    { status: "PLACED", title: "Order placed", timestamp: "orderDate" },
    { status: "ACCEPTED", title: "Restaurant accepted", timestamp: "acceptedAt" },
    { status: "PREPARING", title: "Preparing your order", timestamp: "preparingAt" },
    { status: "READY", title: "Ready for pickup", timestamp: "readyAt" },
    { status: "PICKED_UP", title: "On the way", timestamp: "pickedUpAt" },
    { status: "DELIVERED", title: "Delivered", timestamp: "deliveredAt" },
  ];

  let allOrders = [];
  let currentFilter = "all";
  let trackingOrderId = null;
  let trackingTimer = null;
  let trackingRefreshInProgress = false;
  let confirmingCancel = false;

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
                  ${ACTIVE_STATUSES.has(order.status) ? "Track order" : order.status === "DELIVERED" && !order.hasReview ? "Review order" : "View details"}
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

    confirmingCancel = false;
    renderOrderDetails(order);
    const modal = bootstrap.Modal.getOrCreateInstance(
      document.getElementById("orderDetailsModal")
    );
    modal.show();

    stopTracking();
    if (ACTIVE_STATUSES.has(order.status)) {
      trackingOrderId = orderId;
      refreshTrackedOrder();
      trackingTimer = window.setInterval(
        refreshTrackedOrder,
        TRACKING_REFRESH_MS
      );
    }
  }

  function renderTracking(order) {
    const currentIndex = TRACKING_STEPS.findIndex(
      (step) => step.status === order.status
    );
    const isTerminal = order.status === "CANCELLED" || order.status === "REJECTED";
    const terminalTime =
      order.status === "CANCELLED" ? order.cancelledAt : null;
    const terminalText =
      order.status === "CANCELLED"
        ? `This order was cancelled${terminalTime ? ` on ${formatDate(terminalTime)}` : ""}.`
        : "The restaurant could not accept this order.";
    const statusText = {
      PLACED: "Your order has been sent to the restaurant.",
      ACCEPTED: "The restaurant has accepted your order.",
      PREPARING: "The restaurant is preparing your order.",
      READY: "Your order is ready for driver pickup.",
      PICKED_UP: "Your order is on the way.",
      DELIVERED: "Your order has been delivered.",
    };

    const steps = TRACKING_STEPS.map((step, index) => {
      const timestamp = order[step.timestamp];
      const isCurrent = step.status === order.status;
      const isComplete =
        Boolean(timestamp) ||
        index < currentIndex ||
        order.status === "DELIVERED";
      const state = isCurrent
        ? "order-timeline__step--current"
        : isComplete
          ? "order-timeline__step--complete"
          : "";

      return `
        <li class="order-timeline__step ${state}">
          <span class="order-timeline__marker" aria-hidden="true"></span>
          <div class="order-timeline__content">
            <span class="order-timeline__title">${step.title}</span>
            ${timestamp ? `<time class="order-timeline__time">${formatDate(timestamp)}</time>` : ""}
          </div>
        </li>
      `;
    }).join("");

    return `
      <section class="order-tracking mb-4" aria-live="polite">
        <div class="order-tracking__header">
          <div>
            <h3 class="h6 fw-bold mb-1">Order tracking</h3>
            <p class="small text-muted mb-0">
              ${isTerminal ? terminalText : statusText[order.status] || "Tracking status unavailable."}
            </p>
          </div>
          ${ACTIVE_STATUSES.has(order.status) ? '<button type="button" class="order-tracking__refresh" id="order-tracking-refresh">Refresh</button>' : ""}
        </div>
        <ol class="order-timeline">${steps}</ol>
        ${ACTIVE_STATUSES.has(order.status) ? '<div class="order-tracking__updated" id="order-tracking-updated">Updates automatically every 10 seconds.</div>' : ""}
      </section>
    `;
  }

  function renderOrderDetails(order) {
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
      ${renderTracking(order)}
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
      ${renderCancelSection(order)}
      ${renderReviewSection(order)}
    `;
    setupCancelSection(order);

    const reviewForm = document.getElementById("order-review-form");
    reviewForm?.addEventListener("submit", (event) => {
      event.preventDefault();
      submitOrderReview(order, reviewForm);
    });
  }

  function stopTracking() {
    if (trackingTimer !== null) {
      window.clearInterval(trackingTimer);
      trackingTimer = null;
    }
    trackingOrderId = null;
  }

  async function refreshTrackedOrder() {
    const orderId = trackingOrderId;
    if (!orderId || trackingRefreshInProgress) return;

    const token =
      typeof Auth !== "undefined" && Auth.getToken ? Auth.getToken() : null;
    if (!token) return;

    trackingRefreshInProgress = true;
    const BASE =
      typeof API_BASE_URL !== "undefined"
        ? API_BASE_URL
        : "http://localhost:8080";

    try {
      const res = await fetch(
        `${BASE}/api/customer/orders/${encodeURIComponent(orderId)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const updatedOrder = await res.json();
      if (trackingOrderId !== orderId) return;

      const orderIndex = allOrders.findIndex((order) => order.id === orderId);
      const statusChanged =
        orderIndex >= 0 && allOrders[orderIndex].status !== updatedOrder.status;
      if (orderIndex >= 0) allOrders[orderIndex] = updatedOrder;
      if (statusChanged) renderOrders();
      // Don't redraw (and wipe the typed reason) while the customer is confirming a cancellation
      if (confirmingCancel && CANCELLABLE_STATUSES.has(updatedOrder.status)) return;
      confirmingCancel = false;
      renderOrderDetails(updatedOrder);
      const updatedEl = document.getElementById("order-tracking-updated");
      if (updatedEl) {
        updatedEl.textContent = `Updated ${new Date().toLocaleTimeString()}. Refreshes automatically every 10 seconds.`;
      }

      if (!ACTIVE_STATUSES.has(updatedOrder.status) && trackingTimer !== null) {
        window.clearInterval(trackingTimer);
        trackingTimer = null;
      }
    } catch {
      const updatedEl = document.getElementById("order-tracking-updated");
      if (updatedEl) updatedEl.textContent = "Could not refresh tracking. Retrying automatically.";
    } finally {
      trackingRefreshInProgress = false;
    }
  }

  function renderCancelSection(order) {
    if (!CANCELLABLE_STATUSES.has(order.status)) return "";
    return `
      <div class="mt-4 pt-3 border-top">
        <button type="button" class="btn btn-outline-danger w-100" id="order-cancel-start">Cancel order</button>
        <div class="d-none" id="order-cancel-confirm">
          <label class="form-label fw-semibold" for="order-cancel-reason">Cancel this order? Tell us why (optional)</label>
          <textarea class="form-control mb-2" id="order-cancel-reason" rows="2" maxlength="255"></textarea>
          <div class="small text-danger mb-2" id="order-cancel-error" role="alert"></div>
          <div class="d-flex gap-2">
            <button type="button" class="btn btn-light flex-fill" id="order-cancel-keep">Keep order</button>
            <button type="button" class="btn btn-danger flex-fill" id="order-cancel-submit">Yes, cancel it</button>
          </div>
        </div>
      </div>
    `;
  }

  function setupCancelSection(order) {
    const start = document.getElementById("order-cancel-start");
    if (!start) return;
    const confirmBox = document.getElementById("order-cancel-confirm");
    const toggle = (open) => {
      confirmingCancel = open;
      start.classList.toggle("d-none", open);
      confirmBox.classList.toggle("d-none", !open);
    };
    start.addEventListener("click", () => toggle(true));
    document.getElementById("order-cancel-keep").addEventListener("click", () => toggle(false));
    document.getElementById("order-cancel-submit").addEventListener("click", () => cancelOrder(order));
  }

  async function cancelOrder(order) {
    const submitButton = document.getElementById("order-cancel-submit");
    const errorEl = document.getElementById("order-cancel-error");
    const reason = document.getElementById("order-cancel-reason").value.trim();
    const base =
      typeof API_BASE_URL !== "undefined"
        ? API_BASE_URL
        : "http://localhost:8080";
    submitButton.disabled = true;
    errorEl.textContent = "";

    try {
      const response = await fetch(
        `${base}/api/customer/orders/${encodeURIComponent(order.id)}/cancel`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${Auth.getToken()}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ reason: reason || null }),
        },
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || result.message || `Could not cancel (HTTP ${response.status})`);
      }

      stopTracking();
      confirmingCancel = false;
      order.status = "CANCELLED";
      order.cancelledAt = result.cancelledAt;
      const index = allOrders.findIndex((o) => o.id === order.id);
      if (index >= 0) allOrders[index] = order;
      renderOrders();
      renderOrderDetails(order);
    } catch (error) {
      errorEl.textContent = error.message || "Could not cancel your order. Please try again.";
      submitButton.disabled = false;
    }
  }

  function renderReviewSection(order) {
    if (order.status !== "DELIVERED") return "";
    if (order.hasReview) {
      return '<div class="alert alert-success mt-4 mb-0">Thanks for reviewing this order.</div>';
    }

    const ratingOptions = [5, 4, 3, 2, 1]
      .map((rating) => `<option value="${rating}">${rating} star${rating === 1 ? "" : "s"}</option>`)
      .join("");

    return `
      <form id="order-review-form" class="mt-4 pt-3 border-top">
        <h3 class="h6 fw-bold mb-3">Rate your order</h3>
        <label class="form-label" for="restaurant-rating-input">Restaurant rating</label>
        <select class="form-select mb-3" id="restaurant-rating-input" name="restaurantRating" required>
          <option value="">Select a rating</option>${ratingOptions}
        </select>
        <label class="form-label" for="restaurant-comment-input">Restaurant comment (optional)</label>
        <textarea class="form-control mb-3" id="restaurant-comment-input" name="restaurantComment" rows="2" maxlength="1000"></textarea>
        ${order.driverName ? `
          <label class="form-label" for="driver-rating-input">Driver rating</label>
          <select class="form-select mb-3" id="driver-rating-input" name="driverRating" required>
            <option value="">Select a rating</option>${ratingOptions}
          </select>
          <label class="form-label" for="driver-comment-input">Driver comment (optional)</label>
          <textarea class="form-control mb-3" id="driver-comment-input" name="driverComment" rows="2" maxlength="1000"></textarea>
        ` : ""}
        <div class="small text-danger mb-2" id="order-review-error" role="alert"></div>
        <button type="submit" class="order-btn-primary">Submit review</button>
      </form>
    `;
  }

  async function submitOrderReview(order, form) {
    const token =
      typeof Auth !== "undefined" && Auth.getToken ? Auth.getToken() : null;
    const submitButton = form.querySelector('button[type="submit"]');
    const errorEl = document.getElementById("order-review-error");
    submitButton.disabled = true;
    errorEl.textContent = "";

    const data = new FormData(form);
    const request = {
      restaurantRating: Number(data.get("restaurantRating")),
      restaurantComment: data.get("restaurantComment") || null,
      driverRating: data.has("driverRating") ? Number(data.get("driverRating")) : null,
      driverComment: data.get("driverComment") || null,
    };
    const base =
      typeof API_BASE_URL !== "undefined"
        ? API_BASE_URL
        : "http://localhost:8080";

    try {
      const response = await fetch(
        `${base}/api/customer/orders/${encodeURIComponent(order.id)}/review`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(request),
        },
      );
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.message || `Could not submit review (HTTP ${response.status})`);
      }

      order.hasReview = true;
      renderOrders();
      renderOrderDetails(order);
    } catch (error) {
      errorEl.textContent = error.message || "Could not submit your review. Please try again.";
      submitButton.disabled = false;
    }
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
    document
      .getElementById("order-details-body")
      .addEventListener("click", (event) => {
        if (event.target.closest("#order-tracking-refresh")) {
          refreshTrackedOrder();
        }
      });
    document
      .getElementById("orderDetailsModal")
      .addEventListener("hidden.bs.modal", stopTracking);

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
