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
  let historyPage = 0;
  const historySize = 20;
  let lastReadyOrder = null;
  let undoTimeout = null;
  let pendingDeclineOrderId = null;
  let lastSyncedSeconds = 0;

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
  const orderDetailsModal = new bootstrap.Modal(
    document.getElementById("orderDetailsModal"),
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

  async function loadAllViews() {
    try {
      const [newOrders, acceptedOrders] = await Promise.all([
        apiRequest(`${API_BASE}?tab=new`),
        apiRequest(`${API_BASE}?tab=accepted`),
      ]);

      setConnectionStatus(true);
      updateCounters(newOrders.length, acceptedOrders.length);

      if (currentTab === "history") {
        kitchenTerminalSection.classList.add("d-none");
        historyPagination.classList.remove("d-none");
        historyPagination.classList.add("d-flex");
        await loadHistory();
      } else {
        historyPagination.classList.add("d-none");
        historyPagination.classList.remove("d-flex");

        if (currentTab === "new") {
          renderOrderCards(newOrders, ordersListContainer, "new");
          kitchenTerminalSection.classList.remove("d-none");
          renderOrderCards(
            acceptedOrders,
            kitchenTerminalContainer,
            "in_progress",
          );
        } else {
          kitchenTerminalSection.classList.add("d-none");
          renderOrderCards(acceptedOrders, ordersListContainer, "in_progress");
        }
      }

      resetSyncTimer();
    } catch (err) {
      setConnectionStatus(false);
      ordersListContainer.innerHTML = `
        <div class="bg-white rounded-4 p-4 shadow-sm text-center text-danger">
          <i class="fa-solid fa-triangle-exclamation fs-3 mb-2"></i>
          <div class="fw-semibold">Failed to load orders from server</div>
          <div class="small text-secondary mt-1">${escapeHtml(err.message)}</div>
        </div>
      `;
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
    badgeProgress.textContent = progressCount;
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
    attachCardEventListeners(container);
  }

  function formatMinutesAgo(mins) {
    if (mins == null) return "";
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    return `${hrs}h ${mins % 60}m ago`;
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
      const statusLabel = formatFulfillment(order.status || "PREPARING");
      const statusBadgeClass =
        order.status === "READY"
          ? "bg-success-subtle text-success"
          : "bg-warning-subtle text-warning-emphasis";
      badgeHTML = `<span class="badge rounded-pill ${statusBadgeClass} fw-semibold">${escapeHtml(statusLabel)}</span>`;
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
      <article class="bg-white rounded-4 p-3 p-md-4 shadow-sm" data-order-id="${escapeHtml(rawId)}">
        <div class="d-flex justify-content-between align-items-start mb-3">
          <div>
            <div class="d-flex align-items-center gap-2 mb-1">
              <span class="h5 fw-bold text-dark mb-0" role="button" data-action="details" data-id="${escapeHtml(rawId)}">${escapeHtml(displayNum)}</span>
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
        ${actionsHTML}
      </article>
    `;
  }

  function attachCardEventListeners(container) {
    container.querySelectorAll("[data-action]").forEach((el) => {
      el.addEventListener("click", async (e) => {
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
        if (action === "details") await openOrderDetails(orderId);
      });
    });
  }

  async function handleAcceptOrder(id, btn) {
    btn.disabled = true;
    try {
      await apiRequest(`${API_BASE}/${encodeURIComponent(id)}/accept`, {
        method: "POST",
      });
      await loadAllViews();
    } catch (err) {
      btn.disabled = false;
      alert(`Could not accept order: ${err.message}`);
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
        alert("Please type a reason in the note box.");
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
        await loadAllViews();
      } catch (err) {
        alert(`Could not decline order: ${err.message}`);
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
      alert(`Could not mark order ready: ${err.message}`);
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
      await loadAllViews();
    } catch (err) {
      if (btn) btn.disabled = false;
      alert(`Could not undo ready status: ${err.message}`);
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

  async function openOrderDetails(id) {
    try {
      const details = await apiRequest(`${API_BASE}/${encodeURIComponent(id)}`);
      const card = details.order || {};
      const displayNum = card.orderNumber
        ? `#${String(card.orderNumber).replace(/^#/, "")}`
        : `#${id}`;

      document.getElementById("detailOrderId").textContent = displayNum;
      document.getElementById("detailOrderMeta").textContent =
        `${formatFulfillment(card.fulfillment || "Order")} · ${formatMinutesAgo(card.receivedMinutesAgo)}`;

      let itemsSubtotal = 0;
      const itemsList = (card.items || [])
        .map((i) => {
          const mods = [];
          if (i.size) mods.push(i.size);
          if (Array.isArray(i.extras)) mods.push(...i.extras);
          if (i.note) mods.push(`"${i.note}"`);
          const lineTotal =
            Number(i.priceAtPlacement || 0) * Number(i.quantity || 1);
          itemsSubtotal += lineTotal;
          return `
          <div class="d-flex justify-content-between py-2 border-bottom">
            <div>
              <strong>${i.quantity}× ${escapeHtml(i.name)}</strong>
              <div class="small text-secondary">${escapeHtml(mods.join(", "))}</div>
            </div>
            <div class="fw-semibold">EGP ${lineTotal.toFixed(2)}</div>
          </div>`;
        })
        .join("");

      const displayTotal =
        card.total != null && Number(card.total) > 0
          ? Number(card.total)
          : itemsSubtotal;

      const driverInfo =
        details.driver && details.driver.name
          ? `<p class="mb-1"><strong>Driver:</strong> ${escapeHtml(details.driver.name)} (${escapeHtml(details.driver.status || "")})</p>`
          : "";

      document.getElementById("orderDetailsBody").innerHTML = `
        ${details.customerName ? `<p class="mb-1"><strong>Customer:</strong> ${escapeHtml(details.customerName)}</p>` : ""}
        ${details.contactPhone ? `<p class="mb-1"><strong>Phone:</strong> ${escapeHtml(details.contactPhone)}</p>` : ""}
        ${details.deliveryAddress ? `<p class="mb-1"><strong>Address:</strong> ${escapeHtml(details.deliveryAddress)}</p>` : ""}
        ${details.paymentMethod ? `<p class="mb-3"><strong>Payment:</strong> ${escapeHtml(details.paymentMethod)} (${escapeHtml(details.paymentStatus || "")})</p>` : ""}
        ${driverInfo}
        <div class="mb-3">${itemsList}</div>
        <div class="d-flex justify-content-between fw-bold fs-5">
          <span>Total</span>
          <span>EGP ${displayTotal.toFixed(2)}</span>
        </div>
      `;
      orderDetailsModal.show();
    } catch (err) {
      alert(`Could not load order details: ${err.message}`);
    }
  }

  document.querySelectorAll(".order-tab").forEach((btn) => {
    btn.addEventListener("click", async () => {
      document
        .querySelectorAll(".order-tab")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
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

  loadAllViews();
});
