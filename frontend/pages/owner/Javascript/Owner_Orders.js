document.addEventListener("DOMContentLoaded", () => {
  const API_BASE = "http://localhost:8080/api/owner/orders";

  function buildHeaders(isJson = true) {
    if (typeof getGlobalHeaders === "function") {
      return getGlobalHeaders(isJson);
    }
    const headers = { Accept: "application/json" };
    if (isJson) headers["Content-Type"] = "application/json";
    const token =
      localStorage.getItem("loqma_token") || localStorage.getItem("token");
    if (token) headers["Authorization"] = `Bearer ${token}`;
    return headers;
  }

  async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
      headers: { ...buildHeaders(true), ...(options.headers || {}) },
      ...options,
    });
    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      throw new Error(errBody.message || `Request failed (${response.status})`);
    }
    return response.json();
  }

  let currentTab = "new";
  let selectedOrderId = null;
  let historyPage = 0;
  const historySize = 20;
  let lastReadyOrder = null;
  let undoTimeout = null;
  let pendingDeclineOrderId = null;
  let lastSyncedSeconds = 0;

  const ordersListView = document.getElementById("ordersListView");
  const orderDetailsView = document.getElementById("orderDetailsView");
  const ordersListContainer = document.getElementById("ordersListContainer");
  const kitchenTerminalSection = document.getElementById(
    "kitchenTerminalSection",
  );
  const kitchenTerminalContainer = document.getElementById(
    "kitchenTerminalContainer",
  );
  const historyPagination = document.getElementById("historyPagination");
  const badgeNew = document.getElementById("badgeNew");
  const badgeProgress = document.getElementById("badgeProgress");
  const activeOrdersCount = document.getElementById("activeOrdersCount");
  const terminalCountBadge = document.getElementById("terminalCountBadge");
  const lastSyncedText = document.getElementById("lastSyncedText");
  const connectionDot = document.getElementById("connectionDot");
  const connectionText = document.getElementById("connectionText");

  const declineModal = new bootstrap.Modal(
    document.getElementById("declineModal"),
  );
  const undoToast = document.getElementById("undoToast");
  const undoToastText = document.getElementById("undoToastText");

  function setConnectionStatus(online) {
    if (!connectionDot || !connectionText) return;
    if (online) {
      connectionDot.style.backgroundColor = "#1e7e3e";
      connectionText.textContent =
        "All systems online · Connected to live order feed";
    } else {
      connectionDot.style.backgroundColor = "#c5221f";
      connectionText.textContent =
        "Connection issue · Unable to reach order server";
    }
  }

  function updateTabBadgeStyles() {
    document.querySelectorAll(".order-tab").forEach((btn) => {
      const badge = btn.querySelector(".badge");
      if (!badge) return;
      const isActive = btn.classList.contains("active");

      if (isActive) {
        badge.style.backgroundColor = "#d91400";
        badge.classList.remove("text-secondary");
        badge.classList.add("text-white");
      } else {
        badge.style.backgroundColor = "#eeeeee";
        badge.classList.remove("text-white");
        badge.classList.add("text-secondary");
      }
    });
  }

  async function loadAllViews() {
    try {
      if (selectedOrderId) {
        await renderOrderDetailsPage(selectedOrderId);
        resetSyncTimer();
        return;
      }

      const [newOrders, acceptedOrders] = await Promise.all([
        apiRequest(`${API_BASE}?tab=new`),
        apiRequest(`${API_BASE}?tab=accepted`),
      ]);

      setConnectionStatus(true);
      updateCounters(newOrders.length, acceptedOrders.length);

      if (currentTab === "history") {
        kitchenTerminalSection.classList.add("d-none");
        kitchenTerminalSection.classList.remove("d-md-block");
        historyPagination.classList.remove("d-none");
        historyPagination.classList.add("d-flex");
        await loadHistory();
      } else {
        historyPagination.classList.add("d-none");
        historyPagination.classList.remove("d-flex");

        if (currentTab === "new") {
          renderOrderCards(newOrders, ordersListContainer, "new");
          if (acceptedOrders.length > 0) {
            kitchenTerminalSection.classList.remove("d-none");
            kitchenTerminalSection.classList.add("d-md-block");
            renderOrderCards(
              acceptedOrders,
              kitchenTerminalContainer,
              "in_progress",
            );
          } else {
            kitchenTerminalSection.classList.add("d-none");
            kitchenTerminalSection.classList.remove("d-md-block");
          }
        } else {
          kitchenTerminalSection.classList.add("d-none");
          kitchenTerminalSection.classList.remove("d-md-block");
          renderOrderCards(acceptedOrders, ordersListContainer, "in_progress");
        }
      }

      resetSyncTimer();
    } catch (err) {
      setConnectionStatus(false);
      if (!selectedOrderId) {
        ordersListContainer.innerHTML = `
          <div class="bg-white rounded-4 p-4 shadow-sm text-center text-danger">
            <i class="fa-solid fa-triangle-exclamation fs-3 mb-2"></i>
            <div class="fw-semibold">Failed to load orders from server</div>
            <div class="small text-secondary mt-1">${escapeHtml(err.message)}</div>
          </div>
        `;
      }
    }
  }

  async function loadHistory() {
    const pageData = await apiRequest(
      `${API_BASE}/history?page=${historyPage}&size=${historySize}`,
    );
    const items = pageData.items || [];
    renderOrderCards(items, ordersListContainer, "history");

    const currentPageNum = (pageData.page ?? historyPage) + 1;
    const totalPages = Math.max(pageData.totalPages ?? 1, 1);
    document.getElementById("pageIndicator").textContent =
      `Page ${currentPageNum} of ${totalPages}`;
    document.getElementById("prevPageBtn").disabled = historyPage === 0;
    document.getElementById("nextPageBtn").disabled =
      currentPageNum >= totalPages;
  }

  function updateCounters(newCount, progressCount) {
    badgeNew.textContent = newCount;
    badgeNew.classList.toggle("d-none", newCount <= 0);

    badgeProgress.textContent = progressCount;
    badgeProgress.classList.toggle("d-none", progressCount <= 0);

    const totalActive = newCount + progressCount;
    activeOrdersCount.textContent = `${totalActive} active ${totalActive === 1 ? "order" : "orders"}`;
    terminalCountBadge.textContent = `${progressCount} ${progressCount === 1 ? "order" : "orders"}`;
  }

  function renderOrderCards(orders, container, mode) {
    if (!orders || orders.length === 0) {
      container.innerHTML = `
        <div class="bg-white rounded-4 p-5 shadow-sm text-center text-secondary">
          <i class="fa-solid fa-receipt fs-3 mb-2 opacity-50"></i>
          <div class="fw-medium">No orders in this queue</div>
        </div>
      `;
      return;
    }

    container.innerHTML = orders
      .map((order) => buildCardHTML(order, mode))
      .join("");
    attachActionListeners(container);
  }

  function formatMinutesAgo(mins) {
    if (mins == null) return "";
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    return `${hrs}h ${mins % 60}m ago`;
  }

  function formatTimeOnly(isoStr) {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function formatDateTime(isoStr) {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    return d.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function formatFulfillment(val) {
    if (!val) return "";
    return val.charAt(0).toUpperCase() + val.slice(1).toLowerCase();
  }

  function formatDriverStatusLabel(status) {
    switch (status) {
      case "LOOKING_FOR_DRIVER":
        return "Looking for driver...";
      case "ASSIGNED":
        return "Driver assigned";
      case "ON_THE_WAY":
        return "Out for delivery";
      case "DELIVERED":
        return "Delivered";
      default:
        return "Awaiting driver";
    }
  }

  function buildDriverSectionHTML(driver, orderStatus) {
    if (!driver) return "";

    if (!driver.name) {
      if (orderStatus === "READY") {
        return `
          <div class="rounded-3 px-3 py-2 mt-3 d-flex align-items-center justify-content-between small" style="background-color: #f3f3f3">
            <div class="d-flex align-items-center gap-2 text-secondary">
              <div class="spinner-border spinner-border-sm text-secondary" role="status"></div>
              <span>Searching for a nearby driver...</span>
            </div>
            <span class="badge rounded-pill bg-white text-secondary border">Looking for driver</span>
          </div>
        `;
      }
      return "";
    }

    const statusLabel = formatDriverStatusLabel(driver.status);
    const isOnTheWay = driver.status === "ON_THE_WAY";
    const statusPillStyle = isOnTheWay
      ? "background-color: #eaf5ee; color: #1e7e3e;"
      : "background-color: #ffffff; color: #212529;";

    const metaParts = [];
    if (driver.plateNumber) metaParts.push(`Plate: ${driver.plateNumber}`);
    if (driver.averageRating != null) {
      metaParts.push(`★ ${Number(driver.averageRating).toFixed(1)}`);
    }

    const phoneBtn = driver.phone
      ? `<a href="tel:${escapeHtml(driver.phone)}" class="btn btn-sm rounded-pill bg-white border text-dark fw-medium px-3 py-1" data-stop-card-click="true">
           <i class="fa-solid fa-phone me-1 text-secondary"></i>${escapeHtml(driver.phone)}
         </a>`
      : "";

    return `
      <div class="rounded-3 p-3 mt-3 d-flex flex-wrap align-items-center justify-content-between gap-2" style="background-color: #f3f3f3">
        <div class="d-flex align-items-center gap-2">
          <div class="rounded-circle bg-white border d-flex align-items-center justify-content-center" style="width: 36px; height: 36px">
            <i class="fa-solid fa-motorcycle text-dark"></i>
          </div>
          <div>
            <div class="fw-semibold text-dark small d-flex align-items-center gap-2">
              <span>${escapeHtml(driver.name)}</span>
              <span class="badge rounded-pill fw-semibold" style="${statusPillStyle}">${escapeHtml(statusLabel)}</span>
            </div>
            ${metaParts.length ? `<div class="text-secondary" style="font-size: 0.75rem">${escapeHtml(metaParts.join(" · "))}</div>` : ""}
          </div>
        </div>
        ${phoneBtn}
      </div>
    `;
  }

  function buildCardHTML(order, mode) {
    const rawId = String(order.id);
    const displayNum = order.orderNumber
      ? `#${String(order.orderNumber).replace(/^#/, "")}`
      : `#${rawId}`;
    const outOfStockList = order.outOfStockItems || [];
    const blockedSet = new Set(
      outOfStockList.map((n) => n.trim().toLowerCase()),
    );
    const hasBlocked = blockedSet.size > 0;
    const isCancelledByCustomer = Boolean(order.cancelledByCustomer);

    let badgeHTML = "";
    if (mode === "new") {
      if (isCancelledByCustomer) {
        badgeHTML = `<span class="badge rounded-pill fw-semibold" style="background-color: #fce8e6; color: #c5221f;">Cancelled by customer</span>`;
      } else {
        badgeHTML = `<span class="badge rounded-pill text-secondary fw-semibold" style="background-color: #f3f3f3">${escapeHtml(formatFulfillment(order.fulfillment))}</span>`;
      }
    } else if (mode === "in_progress") {
      if (order.status === "PICKED_UP") {
        badgeHTML = `<span class="badge rounded-pill fw-semibold" style="background-color: #eaf5ee; color: #1e7e3e;">Out for delivery</span>`;
      } else if (order.status === "READY") {
        badgeHTML = `<span class="badge rounded-pill bg-success-subtle text-success fw-semibold">Ready for pickup</span>`;
      } else {
        badgeHTML = `<span class="badge rounded-pill bg-warning-subtle text-warning-emphasis fw-semibold">${escapeHtml(formatFulfillment(order.status || "PREPARING"))}</span>`;
      }
    } else {
      const finalStatus = order.finalStatus || "COMPLETED";
      const isNegative =
        finalStatus === "DECLINED" || finalStatus === "CANCELLED";
      const statusStyle = isNegative
        ? "background-color: #fce8e6; color: #c5221f;"
        : "background-color: #eaf5ee; color: #1e7e3e;";
      badgeHTML = `
        <span class="badge rounded-pill fw-semibold" style="${statusStyle}">${escapeHtml(formatFulfillment(finalStatus))}</span>
      `;
    }

    let subMeta = "";
    if (mode === "new") {
      subMeta = `Received ${formatMinutesAgo(order.receivedMinutesAgo)}`;
    } else if (mode === "in_progress") {
      subMeta = `Started ${formatMinutesAgo(order.receivedMinutesAgo)}`;
    } else {
      subMeta = formatDateTime(order.receivedAt);
    }

    let itemsSubtotal = 0;

    const itemsHTML = (order.items || [])
      .map((item) => {
        const itemName = item.name || "";
        const isItemBlocked = blockedSet.has(itemName.trim().toLowerCase());
        const unavailClass = isItemBlocked
          ? "text-secondary text-decoration-line-through"
          : "text-dark";

        const modifiersList = [];
        if (item.size) modifiersList.push(item.size);
        if (Array.isArray(item.extras) && item.extras.length) {
          modifiersList.push(...item.extras);
        }
        if (item.note) modifiersList.push(`"${item.note}"`);

        const modifiersText = isItemBlocked
          ? "Unavailable in menu"
          : modifiersList.join(", ");
        const subClass = isItemBlocked
          ? "text-warning-emphasis small"
          : "text-secondary small";

        const qty = Number(item.quantity || 1);
        const lineTotal =
          item.priceAtPlacement != null
            ? Number(item.priceAtPlacement) * qty
            : null;

        if (lineTotal != null) {
          itemsSubtotal += lineTotal;
        }

        const rightSide =
          lineTotal != null
            ? `<span class="fw-semibold ${unavailClass}">EGP ${lineTotal.toFixed(2)}</span>`
            : "";

        return `
          <div class="d-flex justify-content-between align-items-start py-1">
            <div class="d-flex gap-3">
              <span class="fw-bold ${isItemBlocked ? "text-secondary" : "text-dark"}">${qty}×</span>
              <div>
                <div class="fw-semibold ${unavailClass}">${escapeHtml(itemName)}</div>
                ${modifiersText ? `<div class="${subClass}">${escapeHtml(modifiersText)}</div>` : ""}
              </div>
            </div>
            <div class="text-end ms-3">${rightSide}</div>
          </div>
        `;
      })
      .join("");

    const displayTotal =
      order.total != null && Number(order.total) > 0
        ? Number(order.total)
        : itemsSubtotal;

    let calloutHTML = "";
    if (hasBlocked) {
      const msg = `${outOfStockList.join(", ")} out of stock in your catalog.`;
      calloutHTML = `
        <div class="alert alert-warning border-0 rounded-3 d-flex align-items-center gap-2 py-2 px-3 mt-3 mb-0 small">
          <i class="fa-solid fa-box-open"></i>
          <div>
            <div class="fw-bold d-md-none">Item unavailable</div>
            <span>${escapeHtml(msg)}</span>
          </div>
        </div>
      `;
    } else if (order.customerNotes) {
      calloutHTML = `
        <div class="alert alert-warning border-0 rounded-3 d-flex align-items-center gap-2 py-2 px-3 mt-3 mb-0 small">
          <i class="fa-regular fa-file-lines"></i>
          <div>
            <div class="fw-bold d-md-none text-uppercase" style="font-size: 0.7rem">Kitchen Note</div>
            <span><strong class="d-none d-md-inline">Note:</strong> ${escapeHtml(order.customerNotes)}</span>
          </div>
        </div>
      `;
    } else if (mode === "history" && order.reason) {
      calloutHTML = `
        <div class="rounded-3 px-3 py-2 mt-3 small text-secondary" style="background-color: #f3f3f3">
          <strong>Reason:</strong> ${escapeHtml(order.reason)}
        </div>
      `;
    }

    const driverHTML =
      mode === "in_progress"
        ? buildDriverSectionHTML(order.driver, order.status)
        : "";

    let actionsHTML = "";
    if (mode === "new" && !isCancelledByCustomer) {
      const acceptLabel = hasBlocked
        ? `<i class="fa-solid fa-ban me-1"></i> Accept (item unavailable)`
        : `<i class="fa-solid fa-check me-1"></i> Accept order`;
      const acceptStyle = hasBlocked
        ? "background-color: #eeeeee; color: #6c757d;"
        : "background-color: #d91400; color: #ffffff;";

      actionsHTML = `
        <div class="row g-2 mt-3">
          <div class="col-5 col-md-6">
            <button type="button" class="btn rounded-pill py-2 fw-medium text-dark border-0 w-100" style="background-color: #eeeeee" data-action="decline" data-id="${escapeHtml(rawId)}" data-num="${escapeHtml(displayNum)}">
              Decline
            </button>
          </div>
          <div class="col-7 col-md-6">
            <button type="button" class="btn rounded-pill py-2 fw-medium border-0 w-100" style="${acceptStyle}" data-action="accept" data-id="${escapeHtml(rawId)}" ${hasBlocked ? "disabled" : ""}>
              ${acceptLabel}
            </button>
          </div>
        </div>
        ${hasBlocked ? `<div class="text-center text-secondary small mt-2 d-md-none">Mark available or decline to proceed</div>` : ""}
      `;
    } else if (mode === "in_progress") {
      if (order.canMarkReady) {
        actionsHTML = `
          <div class="mt-3">
            <button type="button" class="btn btn-dark rounded-pill py-2 fw-medium border-0 w-100" data-action="ready" data-id="${escapeHtml(rawId)}" data-num="${escapeHtml(displayNum)}">
              <i class="fa-solid fa-check me-1"></i> Mark ready
            </button>
          </div>
        `;
      } else if (order.canUndoReady) {
        actionsHTML = `
          <div class="mt-3">
            <button type="button" class="btn rounded-pill py-2 fw-medium text-dark border-0 w-100" style="background-color: #eeeeee" data-action="undo-ready" data-id="${escapeHtml(rawId)}">
              <i class="fa-solid fa-rotate-left me-1"></i> Undo ready (back to preparing)
            </button>
          </div>
        `;
      }
    }

    return `
      <article class="bg-white rounded-4 p-3 p-md-4 shadow-sm" role="button" data-card-id="${escapeHtml(rawId)}">
        <div class="d-flex justify-content-between align-items-start mb-3">
          <div>
            <div class="d-flex align-items-center gap-2 mb-1">
              <span class="h5 fw-bold text-dark mb-0">${escapeHtml(displayNum)}</span>
              ${badgeHTML}
            </div>
            <div class="small text-secondary">
              <i class="fa-regular fa-clock me-1 d-none d-md-inline"></i>${escapeHtml(subMeta)}
            </div>
          </div>
          <div class="text-end">
            <div class="text-uppercase text-secondary fw-semibold d-none d-md-block" style="font-size: 0.7rem">Total</div>
            <div class="h5 fw-bold text-dark mb-0">EGP ${displayTotal.toFixed(2)}</div>
          </div>
        </div>

        <div class="rounded-3 p-3" style="background-color: #f3f3f3">
          ${itemsHTML}
        </div>

        ${calloutHTML}
        ${driverHTML}
        ${actionsHTML}
      </article>
    `;
  }

  function attachActionListeners(container) {
    container.querySelectorAll("[data-card-id]").forEach((card) => {
      card.addEventListener("click", async (e) => {
        if (
          e.target.closest("[data-action]") ||
          e.target.closest("[data-stop-card-click]")
        ) {
          return;
        }
        const orderId = card.getAttribute("data-card-id");
        await openOrderDetailsPage(orderId);
      });
    });

    container.querySelectorAll("[data-action]").forEach((el) => {
      el.addEventListener("click", async (e) => {
        e.stopPropagation();
        const action = e.currentTarget.getAttribute("data-action");
        const orderId = e.currentTarget.getAttribute("data-id");
        const displayNum =
          e.currentTarget.getAttribute("data-num") || `#${orderId}`;

        if (action === "accept")
          await handleAcceptOrder(orderId, e.currentTarget);
        if (action === "decline") openDeclineModal(orderId, displayNum);
        if (action === "ready")
          await handleMarkReady(orderId, displayNum, e.currentTarget);
        if (action === "undo-ready")
          await handleUndoReady(orderId, e.currentTarget);
        if (action === "back-to-orders") closeOrderDetailsPage();
      });
    });
  }

  async function openOrderDetailsPage(id) {
    selectedOrderId = id;
    ordersListView.classList.add("d-none");
    orderDetailsView.classList.remove("d-none");
    orderDetailsView.innerHTML = `
      <div class="text-center py-5 text-secondary">
        <div class="spinner-border spinner-border-sm mb-2" style="color: #d91400" role="status"></div>
        <div class="small">Loading order details...</div>
      </div>
    `;
    window.scrollTo({ top: 0, behavior: "smooth" });
    await renderOrderDetailsPage(id);
  }

  function closeOrderDetailsPage() {
    selectedOrderId = null;
    orderDetailsView.classList.add("d-none");
    orderDetailsView.innerHTML = "";
    ordersListView.classList.remove("d-none");
    loadAllViews();
  }

  async function renderOrderDetailsPage(id) {
    try {
      const details = await apiRequest(`${API_BASE}/${encodeURIComponent(id)}`);
      const card = details.order || {};
      const timeline = details.timeline || {};
      const driver = details.driver || {};
      const rawId = String(card.id || id);
      const displayNum = card.orderNumber
        ? `#${String(card.orderNumber).replace(/^#/, "")}`
        : `#${rawId}`;

      const statusText =
        card.status === "PICKED_UP"
          ? "OUT FOR DELIVERY"
          : card.status === "READY"
            ? "READY FOR PICKUP"
            : (card.status || "").toUpperCase();

      const steps = [
        {
          title: "Order received",
          desc: details.paymentMethod
            ? `Payment via ${formatFulfillment(details.paymentMethod)} (${formatFulfillment(details.paymentStatus || "Pending")})`
            : "Order logged via Loqma",
          time: timeline.received,
        },
        {
          title: "Order accepted by kitchen",
          desc: "Confirmed and queued for preparation",
          time: timeline.accepted,
        },
        {
          title: "In preparation",
          desc: `Started ${formatMinutesAgo(card.receivedMinutesAgo)}`,
          time: timeline.accepted,
          isPrepStep: true,
        },
        {
          title: "Ready for pickup",
          desc: "Handover at front counter",
          time: timeline.ready,
        },
        {
          title: "Picked up by driver",
          desc: driver.name
            ? `Assigned to ${driver.name}`
            : "Pending driver pickup",
          time: timeline.pickedUp,
        },
      ];

      if (timeline.delivered || card.status === "DELIVERED") {
        steps.push({
          title: "Delivered",
          desc: "Completed at customer destination",
          time: timeline.delivered,
        });
      }

      let currentIndex = 0;
      if (card.status === "DELIVERED") currentIndex = 5;
      else if (card.status === "PICKED_UP") currentIndex = 4;
      else if (card.status === "READY") currentIndex = 3;
      else if (card.status === "PREPARING" || card.status === "ACCEPTED")
        currentIndex = 2;

      const completedCount = Math.min(currentIndex + 1, steps.length);

      const timelineHTML = steps
        .map((step, idx) => {
          const isDone = idx < currentIndex || card.status === "DELIVERED";
          const isCurrent = idx === currentIndex && card.status !== "DELIVERED";
          const dotStyle = isDone
            ? "background-color: #1e7e3e; color: #ffffff;"
            : isCurrent
              ? "background-color: #d91400; color: #ffffff;"
              : "background-color: #e5e7eb; color: #9ca3af;";
          const iconHTML = isDone
            ? `<i class="fa-solid fa-check" style="font-size: 0.65rem"></i>`
            : `<span class="rounded-circle bg-white d-inline-block" style="width: 6px; height: 6px"></span>`;
          const timeLabel = step.time
            ? formatTimeOnly(step.time)
            : isCurrent
              ? "Current"
              : "Pending";

          return `
            <div class="d-flex justify-content-between align-items-start py-2 ${idx < steps.length - 1 ? "border-bottom" : ""}">
              <div class="d-flex align-items-start gap-3">
                <div class="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 mt-1" style="width: 22px; height: 22px; ${dotStyle}">
                  ${iconHTML}
                </div>
                <div>
                  <div class="fw-semibold text-dark small d-flex align-items-center gap-2">
                    <span>${escapeHtml(step.title)}</span>
                    ${isCurrent ? `<span class="badge rounded-pill" style="background-color: #eaf5ee; color: #1e7e3e; font-size: 0.68rem">Current</span>` : ""}
                  </div>
                  <div class="text-secondary" style="font-size: 0.78rem">${escapeHtml(step.desc)}</div>
                </div>
              </div>
              <div class="small fw-medium ${isCurrent ? "text-danger" : "text-secondary"}">${escapeHtml(timeLabel)}</div>
            </div>
          `;
        })
        .join("");

      let itemsSubtotal = 0;
      let totalUnits = 0;
      const itemsHTML = (card.items || [])
        .map((i) => {
          const qty = Number(i.quantity || 1);
          totalUnits += qty;
          const lineTotal = Number(i.priceAtPlacement || 0) * qty;
          itemsSubtotal += lineTotal;
          const mods = [];
          if (i.size) mods.push(i.size);
          if (Array.isArray(i.extras)) mods.push(...i.extras);
          if (i.note) mods.push(`"${i.note}"`);

          return `
            <div class="rounded-3 p-3 mb-2 d-flex justify-content-between align-items-center" style="background-color: #f3f3f3">
              <div>
                <div class="fw-semibold text-dark">${qty}× ${escapeHtml(i.name)}</div>
                ${mods.length ? `<div class="small text-secondary">${escapeHtml(mods.join(", "))}</div>` : ""}
              </div>
              <div class="fw-semibold text-dark">EGP ${lineTotal.toFixed(2)}</div>
            </div>
          `;
        })
        .join("");

      const finalTotal =
        card.total != null && Number(card.total) > 0
          ? Number(card.total)
          : itemsSubtotal;
      const deliveryAndFees = Math.max(finalTotal - itemsSubtotal, 0);

      const noteHTML = card.customerNotes
        ? `
          <div class="alert alert-warning border-0 rounded-3 d-flex align-items-start gap-2 py-2 px-3 mt-3 mb-3 small">
            <i class="fa-regular fa-file-lines mt-1"></i>
            <div>
              <div class="fw-bold text-uppercase" style="font-size: 0.68rem">Note for kitchen</div>
              <div>"${escapeHtml(card.customerNotes)}"</div>
            </div>
          </div>
        `
        : "";

      let topActionHTML = "";
      let bottomMobileActionHTML = "";
      if (card.canAccept) {
        topActionHTML = `
          <div class="d-flex gap-2">
            <button type="button" class="btn rounded-pill px-4 py-2 fw-medium text-dark border-0" style="background-color: #eeeeee" data-action="decline" data-id="${escapeHtml(rawId)}" data-num="${escapeHtml(displayNum)}">Decline</button>
            <button type="button" class="btn rounded-pill px-4 py-2 fw-medium text-white border-0" style="background-color: #d91400" data-action="accept" data-id="${escapeHtml(rawId)}">Accept order</button>
          </div>
        `;
      } else if (card.canMarkReady) {
        topActionHTML = `
          <button type="button" class="btn btn-dark rounded-pill px-4 py-2 fw-medium border-0 d-none d-md-inline-block" data-action="ready" data-id="${escapeHtml(rawId)}" data-num="${escapeHtml(displayNum)}">
            Mark ready
          </button>
        `;
        bottomMobileActionHTML = `
          <div class="d-md-none mt-4">
            <button type="button" class="btn btn-dark rounded-pill py-3 fw-semibold border-0 w-100" data-action="ready" data-id="${escapeHtml(rawId)}" data-num="${escapeHtml(displayNum)}">
              <i class="fa-solid fa-check me-1"></i> Mark ready
            </button>
          </div>
        `;
      } else if (card.canUndoReady) {
        topActionHTML = `
          <button type="button" class="btn rounded-pill px-4 py-2 fw-medium text-dark border-0" style="background-color: #eeeeee" data-action="undo-ready" data-id="${escapeHtml(rawId)}">
            Undo ready
          </button>
        `;
      }

      const driverStatusLabel = formatDriverStatusLabel(driver.status);
      const driverBadgeStyle =
        driver.status === "ON_THE_WAY" || driver.status === "ASSIGNED"
          ? "background-color: #eaf5ee; color: #1e7e3e;"
          : "background-color: #f3f3f3; color: #6c757d;";

      const driverCardHTML = driver.name
        ? `
          <div class="rounded-3 p-3 d-flex align-items-center justify-content-between gap-2" style="background-color: #f3f3f3">
            <div class="d-flex align-items-center gap-3">
              <div class="rounded-circle bg-white border d-flex align-items-center justify-content-center" style="width: 40px; height: 40px">
                <i class="fa-solid fa-motorcycle text-dark"></i>
              </div>
              <div>
                <div class="fw-semibold text-dark">
                  ${escapeHtml(driver.name)}
                  ${driver.phone ? `<span class="text-secondary fw-normal small ms-1">· ${escapeHtml(driver.phone)}</span>` : ""}
                </div>
                <div class="small text-secondary">
                  ${driver.plateNumber ? `Plate: ${escapeHtml(driver.plateNumber)}` : ""}
                  ${driver.averageRating != null ? ` · ★ ${Number(driver.averageRating).toFixed(1)}` : ""}
                </div>
              </div>
            </div>
            ${
              driver.phone
                ? `<a href="tel:${escapeHtml(driver.phone)}" class="btn btn-sm rounded-pill bg-white border text-dark fw-medium px-3 py-2">
                     <i class="fa-solid fa-phone me-1"></i> Contact
                   </a>`
                : ""
            }
          </div>
        `
        : `
          <div class="rounded-3 p-3 small text-secondary d-flex align-items-center gap-2" style="background-color: #f3f3f3">
            <i class="fa-solid fa-motorcycle"></i>
            <span>${escapeHtml(driverStatusLabel)}</span>
          </div>
        `;

      orderDetailsView.innerHTML = `
        <div class="mb-3">
          <button type="button" class="btn btn-link text-decoration-none text-secondary p-0 small fw-medium" data-action="back-to-orders">
            <i class="fa-solid fa-arrow-left me-1"></i> Back to orders
          </button>
        </div>

        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
          <div class="d-flex align-items-center gap-2">
            <h1 class="h3 fw-bold text-dark mb-0">Order ${escapeHtml(displayNum)}</h1>
            <span class="badge rounded-pill text-secondary fw-semibold px-3 py-1" style="background-color: #eeeeee">
              <i class="fa-solid fa-fire-burner me-1"></i>${escapeHtml(statusText)}
            </span>
          </div>
          ${topActionHTML}
        </div>

        <div class="bg-white rounded-4 p-3 p-md-4 mb-3 shadow-sm">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <span class="text-uppercase fw-semibold text-secondary" style="font-size: 0.72rem; letter-spacing: 0.5px">Order timeline</span>
            <span class="small text-secondary">${completedCount} of ${steps.length} steps completed</span>
          </div>
          ${timelineHTML}
        </div>

        <div class="bg-white rounded-4 p-3 p-md-4 mb-3 shadow-sm">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h2 class="h6 fw-bold text-dark mb-0">Items</h2>
            <span class="small text-secondary">${(card.items || []).length} item(s) · ${totalUnits} unit(s)</span>
          </div>
          ${itemsHTML}
          ${noteHTML}
          <div class="pt-2 mt-2 border-top small">
            <div class="d-flex justify-content-between text-secondary mb-1">
              <span>Subtotal</span>
              <span>EGP ${itemsSubtotal.toFixed(2)}</span>
            </div>
            <div class="d-flex justify-content-between text-secondary mb-2">
              <span>Service & delivery</span>
              <span>EGP ${deliveryAndFees.toFixed(2)}</span>
            </div>
            <div class="d-flex justify-content-between align-items-center pt-2 border-top">
              <div>
                <div class="fw-bold text-dark fs-6">Total</div>
                ${details.paymentMethod ? `<div class="text-secondary" style="font-size: 0.75rem">${escapeHtml(formatFulfillment(details.paymentMethod))} · ${escapeHtml(formatFulfillment(details.paymentStatus || ""))}</div>` : ""}
              </div>
              <div class="h4 fw-bold text-dark mb-0">EGP ${finalTotal.toFixed(2)}</div>
            </div>
          </div>
        </div>

        <div class="bg-white rounded-4 p-3 p-md-4 mb-3 shadow-sm">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h2 class="h6 fw-bold text-dark mb-0">Delivery & customer</h2>
            <i class="fa-solid fa-location-dot text-secondary"></i>
          </div>
          <div class="row g-3">
            <div class="col-12 col-md-6">
              <div class="rounded-3 p-3 h-100" style="background-color: #f3f3f3">
                <div class="text-uppercase fw-semibold text-secondary mb-1" style="font-size: 0.68rem">Customer</div>
                <div class="fw-bold text-dark">${escapeHtml(details.customerName || "Customer")}</div>
                <div class="small text-secondary mb-2">${escapeHtml(details.contactPhone || "")}</div>
                ${
                  details.contactPhone
                    ? `<a href="tel:${escapeHtml(details.contactPhone)}" class="small fw-semibold text-dark text-decoration-none">
                         <i class="fa-solid fa-phone me-1"></i> Call customer
                       </a>`
                    : ""
                }
              </div>
            </div>
            <div class="col-12 col-md-6">
              <div class="rounded-3 p-3 h-100" style="background-color: #f3f3f3">
                <div class="text-uppercase fw-semibold text-secondary mb-1" style="font-size: 0.68rem">Drop-off destination</div>
                <div class="small fw-medium text-dark">${escapeHtml(details.deliveryAddress || "No address provided")}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="bg-white rounded-4 p-3 p-md-4 shadow-sm">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h2 class="h6 fw-bold text-dark mb-0">Driver info</h2>
            <span class="badge rounded-pill fw-semibold" style="${driverBadgeStyle}">${escapeHtml(driverStatusLabel)}</span>
          </div>
          ${driverCardHTML}
        </div>

        ${bottomMobileActionHTML}
      `;

      attachActionListeners(orderDetailsView);
    } catch (err) {
      orderDetailsView.innerHTML = `
        <div class="mb-3">
          <button type="button" class="btn btn-link text-decoration-none text-secondary p-0 small fw-medium" data-action="back-to-orders">
            <i class="fa-solid fa-arrow-left me-1"></i> Back to orders
          </button>
        </div>
        <div class="bg-white rounded-4 p-4 shadow-sm text-center text-danger">
          <i class="fa-solid fa-triangle-exclamation fs-3 mb-2"></i>
          <div class="fw-semibold">Could not load order details</div>
          <div class="small text-secondary mt-1">${escapeHtml(err.message)}</div>
        </div>
      `;
      attachActionListeners(orderDetailsView);
    }
  }

  async function handleAcceptOrder(id, btn) {
    btn.disabled = true;
    try {
      await apiRequest(`${API_BASE}/${encodeURIComponent(id)}/accept`, {
        method: "POST",
      });
      showToast("Order accepted and moved to kitchen", "success");
      await loadAllViews();
    } catch (err) {
      btn.disabled = false;
      showToast(`Could not accept order: ${err.message}`, "error");
    }
  }

  function openDeclineModal(id, displayNum) {
    pendingDeclineOrderId = id;
    document.getElementById("declineModalOrderId").textContent = displayNum;
    document.getElementById("declineNotesInput").value = "";
    declineModal.show();
  }

  document
    .getElementById("confirmDeclineBtn")
    .addEventListener("click", async () => {
      if (!pendingDeclineOrderId) return;
      const reason =
        document.querySelector('input[name="declineReason"]:checked')?.value ||
        "OTHER";
      const note = document.getElementById("declineNotesInput").value.trim();

      if (reason === "OTHER" && !note) {
        showToast("Please type a reason in the note box.", "error");
        return;
      }

      declineModal.hide();
      try {
        await apiRequest(
          `${API_BASE}/${encodeURIComponent(pendingDeclineOrderId)}/decline`,
          {
            method: "POST",
            body: JSON.stringify({ reason, note }),
          },
        );
        pendingDeclineOrderId = null;
        showToast("Order declined", "success");
        if (selectedOrderId) {
          closeOrderDetailsPage();
        } else {
          await loadAllViews();
        }
      } catch (err) {
        showToast(`Could not decline order: ${err.message}`, "error");
      }
    });

  async function handleMarkReady(id, displayNum, btn) {
    btn.disabled = true;
    try {
      await apiRequest(`${API_BASE}/${encodeURIComponent(id)}/ready`, {
        method: "POST",
      });
      lastReadyOrder = { id, displayNum };
      showUndoToast(displayNum);
      await loadAllViews();
    } catch (err) {
      btn.disabled = false;
      showToast(`Could not mark order ready: ${err.message}`, "error");
    }
  }

  async function handleUndoReady(id, btn) {
    if (btn) btn.disabled = true;
    try {
      await apiRequest(`${API_BASE}/${encodeURIComponent(id)}/undo-ready`, {
        method: "POST",
      });
      undoToast.classList.remove("show");
      lastReadyOrder = null;
      showToast("Order moved back to preparing", "success");
      await loadAllViews();
    } catch (err) {
      if (btn) btn.disabled = false;
      showToast(`Could not undo ready status: ${err.message}`, "error");
    }
  }

  function showUndoToast(displayNum) {
    undoToastText.textContent = `Order ${displayNum} marked ready`;
    undoToast.classList.add("show");
    clearTimeout(undoTimeout);
    undoTimeout = setTimeout(() => {
      undoToast.classList.remove("show");
      lastReadyOrder = null;
    }, 6000);
  }

  document
    .getElementById("undoReadyBtn")
    .addEventListener("click", async () => {
      if (!lastReadyOrder) return;
      const { id } = lastReadyOrder;
      undoToast.classList.remove("show");
      clearTimeout(undoTimeout);
      await handleUndoReady(id, null);
    });

  document.querySelectorAll(".order-tab").forEach((btn) => {
    btn.addEventListener("click", async () => {
      document
        .querySelectorAll(".order-tab")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      updateTabBadgeStyles();
      currentTab = btn.getAttribute("data-tab");
      historyPage = 0;
      await loadAllViews();
    });
  });

  document.getElementById("prevPageBtn").addEventListener("click", async () => {
    if (historyPage > 0) {
      historyPage--;
      await loadHistory();
    }
  });

  document.getElementById("nextPageBtn").addEventListener("click", async () => {
    historyPage++;
    await loadHistory();
  });

  function resetSyncTimer() {
    lastSyncedSeconds = 0;
    if (lastSyncedText) {
      lastSyncedText.innerHTML = `<i class="fa-solid fa-rotate-right me-1"></i> Synced just now`;
    }
  }

  setInterval(() => {
    lastSyncedSeconds += 5;
    if (lastSyncedText) {
      lastSyncedText.innerHTML = `<i class="fa-solid fa-rotate-right me-1"></i> Synced ${lastSyncedSeconds}s ago`;
    }
  }, 5000);

  setInterval(loadAllViews, 15000);

  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  updateTabBadgeStyles();
  loadAllViews();
});
