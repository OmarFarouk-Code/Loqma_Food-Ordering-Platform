(() => {
  const BASE = typeof API_BASE_URL !== "undefined" ? API_BASE_URL : "";
  const LOGIN_URL = "../../pages/auth/login.html";
  const DEFAULT_MAP_VIEW = [30.0444, 31.2357];
  const currencyFormatter = new Intl.NumberFormat("en-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  let cart = null;
  let restaurant = null;
  let savedAddresses = [];
  let selectedAddressId = null;
  let map = null;
  let marker = null;
  let geo = null;
  let listModal;
  let addressModal;
  let returnToAddressList = false;
  let previewVersion = 0;
  let appliedCouponCode;
  let selectedRewardOption = null;
  let rewardsBalance = 0;

  const REWARD_OPTIONS = [
    { id: "DISCOUNT_10", points: 100, icon: "payments", label: "EGP 10 discount" },
    { id: "FREE_DELIVERY", points: 150, icon: "two_wheeler", label: "Free delivery" },
  ];

  const formatMoney = (value) => `EGP ${currencyFormatter.format(Number(value) || 0)}`;
  const getToken = () =>
    typeof Auth !== "undefined" ? Auth.getToken() : localStorage.getItem("loqma_token");
  const escapeHtml = (value) =>
    String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  async function request(path, options = {}) {
    const headers = { ...options.headers };
    const authToken = getToken();
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    if (options.body !== undefined) headers["Content-Type"] = "application/json";

    const response = await fetch(`${BASE}${path}`, {
      ...options,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
    if (!response.ok) {
      throw new Error(
        data?.message || data?.detail || data?.error || text || `${response.status} ${response.statusText}`,
      );
    }
    return data;
  }

  function setText(id, value) {
    const element = document.getElementById(id);
    if (element) element.textContent = value ?? "";
  }

  function showCheckoutError(message = "") {
    const element = document.getElementById("checkout-error");
    element.textContent = message;
    element.classList.toggle("d-none", !message);
  }

  function showAddressError(message = "") {
    const element = document.getElementById("address-form-error");
    element.textContent = message;
    element.classList.toggle("d-none", !message);
  }

  function setCouponFeedback(message = "", type = "") {
    const el = document.getElementById("coupon-feedback");
    if (!el) return;
    el.textContent = message;
    el.classList.remove("d-none", "checkout-coupon-feedback--success", "checkout-coupon-feedback--error");
    if (!message) {
      el.classList.add("d-none");
      return;
    }
    if (type === "success") el.classList.add("checkout-coupon-feedback--success");
    else if (type === "error") el.classList.add("checkout-coupon-feedback--error");
  }

  function updateCartBadge(itemCount) {
    const badge = document.getElementById("cart-badge");
    const count = Number(itemCount) || 0;
    badge.textContent = count ? String(count) : "";
    badge.classList.toggle("icon-button__badge", count > 0);
  }

  async function loadCart() {
    const userId = localStorage.getItem("loqma_id");
    if (!userId) throw new Error("Please sign in again to check out.");

    cart = await request(`/api/carts/user/${encodeURIComponent(userId)}/receipt`);
    updateCartBadge(cart.itemCount);
    if (!cart.items?.length) throw new Error("Your cart is empty. Add items before checking out.");

    restaurant = await request(
      `/api/carts/items/restaurant?itemId=${encodeURIComponent(cart.items[0].id)}`,
    );
    setText("summary-restaurant", restaurant.name || "Your restaurant");
    renderSummaryItems(
      cart.items.map((item) => ({
        name: item.menuItemName,
        size: item.selectedSizeName,
        extras: (item.selectedExtras || []).map((extra) => extra.name),
        note: item.customerNote,
        quantity: item.quantity,
        lineTotal: item.linePrice,
      })),
    );
    renderTotals(cart);
  }

  function renderSummaryItems(items = []) {
    const container = document.getElementById("summary-items");
    container.replaceChildren();
    container.classList.toggle("checkout-empty", items.length === 0);
    if (!items.length) {
      container.textContent = "No items in your cart.";
      return;
    }

    items.forEach((item) => {
      const details = [item.size, ...(item.extras || [])].filter(Boolean).join(", ");
      const line = document.createElement("div");
      line.className = "checkout-line";
      line.innerHTML = `
        <div class="checkout-line__row">
          <span>${escapeHtml(item.name)} <span class="checkout-line__meta">× ${Number(item.quantity) || 0}</span></span>
          <span>${formatMoney(item.lineTotal)}</span>
        </div>
        ${details ? `<div class="checkout-line__meta">${escapeHtml(details)}</div>` : ""}
        ${item.note ? `<div class="checkout-line__note">${escapeHtml(item.note)}</div>` : ""}
      `;
      container.append(line);
    });
  }

  function renderTotals(totals) {
    setText("subtotal", formatMoney(totals.subtotal));
    setText("delivery-fee", totals.freeDelivery ? "Free" : formatMoney(totals.deliveryFee));
    setText("service-fee", formatMoney(totals.serviceFee));
    setText("tax", formatMoney(totals.tax));
    setText("total", formatMoney(totals.total ?? totals.totalPrice));
    setText("checkout-total", formatMoney(totals.total ?? totals.totalPrice));
    const discount = Number(totals.discount) || 0;
    document.getElementById("discount-row").classList.toggle("d-none", discount <= 0);
    setText("discount", discount > 0 ? `-${formatMoney(discount)}` : "");
    const pointsDiscount = Number(totals.pointsDiscount) || 0;
    const pointsRow = document.getElementById("points-discount-row");
    if (pointsRow) {
      pointsRow.classList.toggle("d-none", pointsDiscount <= 0);
      setText("points-discount", pointsDiscount > 0 ? `-${formatMoney(pointsDiscount)}` : "");
    }
  }

  function formatAddressLine(address) {
    const parts = [address.street, address.area].filter(Boolean);
    const details = [
      address.building ? `Bldg ${address.building}` : "",
      address.floor ? `Floor ${address.floor}` : "",
      address.apartment ? `Apt ${address.apartment}` : "",
    ].filter(Boolean);
    return [parts.join(", "), details.join(", ")].filter(Boolean).join(" · ");
  }

  function selectedAddress() {
    return savedAddresses.find((address) => address.id === selectedAddressId) || null;
  }

  function renderAddresses() {
    const list = document.getElementById("address-list");
    list.replaceChildren();
    if (!savedAddresses.length) {
      const empty = document.createElement("p");
      empty.className = "checkout-muted";
      empty.textContent = "No saved addresses yet. Add one to continue.";
      list.append(empty);
    } else {
      savedAddresses.forEach((address) => {
        const label = document.createElement("label");
        label.className = "checkout-choice checkout-address";
        const checked = address.id === selectedAddressId;
        label.innerHTML = `
          <input type="radio" name="addressId" value="${escapeHtml(address.id)}"${checked ? " checked" : ""}>
          <span class="checkout-radio" aria-hidden="true"></span>
          <span class="checkout-choice__body">
            <span class="checkout-strong">${escapeHtml(address.label || "Address")}${address.isDefault ? ' <span class="checkout-tag">Default</span>' : ""}</span>
            <span class="checkout-muted">${escapeHtml(formatAddressLine(address))}</span>
          </span>
        `;
        list.append(label);
      });
    }

    const grid = document.getElementById("addresses-grid");
    grid.replaceChildren();
    if (!savedAddresses.length) {
      const empty = document.createElement("div");
      empty.className = "col-12";
      empty.textContent = 'No saved addresses yet. Click "+ Add address" to pin your location.';
      grid.append(empty);
      return;
    }
    savedAddresses.forEach((address) => {
      const col = document.createElement("div");
      col.className = "col-12 col-md-6";
      col.innerHTML = `
        <div class="address-card ${address.isDefault ? "address-card--default" : ""}">
          <div class="d-flex align-items-center justify-content-between mb-1">
            <span class="address-card__label">${escapeHtml(address.label || "HOME")}</span>
            ${address.isDefault ? '<span class="address-card__badge">Default</span>' : ""}
          </div>
          <div class="address-card__text">${escapeHtml(formatAddressLine(address))}</div>
          <div class="d-flex align-items-center gap-2 pt-2">
            <button type="button" class="address-card__action" data-edit-addr="${escapeHtml(address.id)}">Edit</button>
            ${!address.isDefault ? `<button type="button" class="address-card__action" data-default-addr="${escapeHtml(address.id)}">Set default</button>` : ""}
          </div>
        </div>
      `;
      grid.append(col);
    });
    grid.querySelectorAll("[data-edit-addr]").forEach((button) => {
      button.addEventListener("click", () => openAddressModal(button.dataset.editAddr, true));
    });
    grid.querySelectorAll("[data-default-addr]").forEach((button) => {
      button.addEventListener("click", () => setDefaultAddress(button.dataset.defaultAddr));
    });
  }

  async function loadAddresses() {
    const addresses = await request("/api/customer/addresses");
    savedAddresses = Array.isArray(addresses) ? addresses : [];
    if (!savedAddresses.some((address) => address.id === selectedAddressId)) {
      selectedAddressId =
        savedAddresses.find((address) => address.isDefault)?.id || savedAddresses[0]?.id || null;
    }
    renderAddresses();
    updateSelectedAddressFields();
  }

  function updateSelectedAddressFields() {
    const address = selectedAddress();
    document.getElementById("phone").value = address?.phone || "";
    const instructions = address?.deliveryInstructions?.toLowerCase() || "";
    document.getElementById("instrDoor").checked = !instructions || instructions.includes("door");
    document.getElementById("instrCall").checked = instructions.includes("call");
  }

  async function setDefaultAddress(addressId) {
    try {
      await request(`/api/customer/addresses/${encodeURIComponent(addressId)}/default`, {
        method: "PATCH",
      });
      selectedAddressId = addressId;
      await loadAddresses();
      await previewCheckout();
    } catch (error) {
      showCheckoutError(error.message);
    }
  }

  function openListModal() {
    listModal = bootstrap.Modal.getOrCreateInstance(document.getElementById("addressesListModal"));
    listModal.show();
  }

  function openAddressModal(addressId = null, fromAddressList = false) {
    if (listModal) listModal.hide();
    returnToAddressList = fromAddressList;
    addressModal = bootstrap.Modal.getOrCreateInstance(document.getElementById("addressModal"));
    showAddressError();
    const address = addressId ? savedAddresses.find((item) => item.id === addressId) : null;
    if (addressId && !address) return;

    setText("addressModalLabel", address ? "Edit Address" : "Add Address");
    document.getElementById("addr-id").value = address?.id || "";
    document.getElementById("addr-label").value = address?.label || "HOME";
    document.getElementById("addr-area").value = address?.area || "";
    document.getElementById("addr-street").value = address?.street || "";
    document.getElementById("addr-building").value = address?.building || "";
    document.getElementById("addr-floor").value = address?.floor || "";
    document.getElementById("addr-apartment").value = address?.apartment || "";
    document.getElementById("addr-default").checked = address
      ? Boolean(address.isDefault)
      : savedAddresses.length === 0;
    document.getElementById("addr-loc-query").value = "";

    geo = null;
    if (address?.gpsLocation) {
      const [lat, lng] = address.gpsLocation.split(",").map(Number);
      if (Number.isFinite(lat) && Number.isFinite(lng)) geo = { lat, lng };
    }
    document.getElementById("addr-gps").value = geo
      ? `${geo.lat.toFixed(6)},${geo.lng.toFixed(6)}`
      : "";
    const readout = document.getElementById("addr-loc-readout");
    readout.textContent = geo
      ? `Pinned at ${geo.lat.toFixed(6)}, ${geo.lng.toFixed(6)}`
      : "No location selected yet. Search, use your current location, or tap the map.";
    readout.classList.toggle("ok", Boolean(geo));
    addressModal.show();
  }

  function setPoint(lat, lng, options = {}) {
    geo = { lat, lng };
    document.getElementById("addr-gps").value = `${lat.toFixed(6)},${lng.toFixed(6)}`;
    const readout = document.getElementById("addr-loc-readout");
    readout.textContent = `Pinned at ${lat.toFixed(6)}, ${lng.toFixed(6)}${options.label ? ` (${options.label})` : ""}`;
    readout.classList.add("ok");
    showAddressError();
    if (!map) return;

    if (!marker) {
      marker = L.marker([lat, lng], { draggable: true }).addTo(map);
      marker.on("dragend", () => {
        const point = marker.getLatLng();
        setPoint(point.lat, point.lng, { keepView: true });
      });
    } else {
      marker.setLatLng([lat, lng]);
    }
    if (!options.keepView) map.setView([lat, lng], options.zoom || Math.max(map.getZoom(), 16));
  }

  function ensureMap() {
    const mapElement = document.getElementById("addr-loc-map");
    if (!mapElement || typeof window.L === "undefined") return;
    if (!map) {
      map = L.map(mapElement).setView(DEFAULT_MAP_VIEW, 11);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      map.on("click", (event) => setPoint(event.latlng.lat, event.latlng.lng, { keepView: true }));
    }
    if (geo) setPoint(geo.lat, geo.lng);
    else if (marker) {
      map.removeLayer(marker);
      marker = null;
    }
    setTimeout(() => map?.invalidateSize(), 120);
  }

  async function geocode(query) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`,
        { signal: controller.signal },
      );
      if (!response.ok) throw new Error(`Location search failed (${response.status})`);
      const results = await response.json();
      if (!results.length) return null;
      return {
        lat: Number(results[0].lat),
        lng: Number(results[0].lon),
        label: String(results[0].display_name || ""),
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  function useCurrentLocation(button) {
    if (!navigator.geolocation) {
      showAddressError("Geolocation is not supported by your browser.");
      return;
    }
    button.disabled = true;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        button.disabled = false;
        setPoint(position.coords.latitude, position.coords.longitude, {
          zoom: 17,
          label: "Current location",
        });
      },
      () => {
        button.disabled = false;
        showAddressError("Could not get your current location. Search or tap the map instead.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function loadCoupons() {
    const list = document.getElementById("coupon-list");
    try {
      const data = await request("/api/customer/coupons");
      const coupons = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
      list.replaceChildren();
      coupons.forEach((coupon) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "checkout-coupon";
        button.textContent = `${coupon.code} · ${formatMoney(coupon.discountAmount)} off`;
        button.addEventListener("click", () => {
          const code = coupon.code || "";
          document.getElementById("coupon-code").value = code;
          appliedCouponCode = code;
          previewCheckout({ couponOverride: code, fromCouponAction: true });
        });
        list.append(button);
      });
    } catch (error) {
      list.textContent = "Available coupons could not be loaded.";
      console.error("Could not load checkout coupons:", error);
    }
  }

  function renderRewardOptions() {
    const container = document.getElementById("rewards-options");
    if (!container) return;
    container.replaceChildren();
    REWARD_OPTIONS.forEach((opt) => {
      const isSelected = selectedRewardOption === opt.id;
      const canAfford = rewardsBalance >= opt.points;
      const row = document.createElement("div");
      row.className = `checkout-reward-option${isSelected ? " checkout-reward-option--active" : ""}${!canAfford && !isSelected ? " checkout-reward-option--disabled" : ""}`;
      row.innerHTML = `
        <div class="checkout-reward-option__info">
          <span class="material-symbols-outlined icon-20" aria-hidden="true">${escapeHtml(opt.icon)}</span>
          <div>
            <div class="checkout-strong">${escapeHtml(opt.label)}</div>
            <div class="checkout-muted">${opt.points} points</div>
          </div>
        </div>
        <button type="button" class="checkout-reward-option__btn" ${!canAfford && !isSelected ? "disabled" : ""}>
          ${isSelected ? "Remove" : "Use"}
        </button>
      `;
      row.querySelector("button").addEventListener("click", () => {
        selectedRewardOption = isSelected ? null : opt.id;
        renderRewardOptions();
        previewCheckout();
      });
      container.append(row);
    });
  }

  async function loadRewards() {
    try {
      const rewards = await request("/api/customer/rewards");
      rewardsBalance = Number(rewards.balance) || 0;
      setText(
        "rewards-line",
        `${rewardsBalance} points · ${formatMoney(rewards.egpValue)} value`,
      );
      renderRewardOptions();
    } catch (error) {
      setText("rewards-line", "Your rewards balance could not be loaded.");
      console.error("Could not load checkout rewards:", error);
    }
  }

  function renderPreview(response, options = {}) {
    if (restaurant) restaurant.name = response.restaurantName || restaurant.name;
    setText("summary-restaurant", restaurant?.name || "Your restaurant");
    renderSummaryItems(response.items || []);
    renderTotals(response);
    const eta = response.estimatedDeliveryMinutes;
    setText(
      "delivery-eta",
      eta ? `Estimated delivery in ${eta} minutes` : "Select an address to see the arrival time",
    );
    const applied = Boolean(response.couponCode);
    document.getElementById("coupon-applied").classList.toggle("d-none", !applied);
    if (applied) {
      appliedCouponCode = response.couponCode;
      const input = document.getElementById("coupon-code");
      if (input && document.activeElement !== input) input.value = response.couponCode;
      const summaryText = `${response.couponCode} · −${formatMoney(response.discount)}`;
      setText("coupon-applied-text", summaryText);
      if (!options.preserveCouponFeedback) {
        setCouponFeedback(summaryText, "success");
      }
    } else {
      setText("coupon-applied-text", "");
      if (!options.preserveCouponFeedback) {
        setCouponFeedback("");
      }
    }
  }

  async function previewCheckout(options = {}) {
    const version = ++previewVersion;
    showCheckoutError();
    const requestedCoupon =
      options.couponOverride !== undefined
        ? options.couponOverride
        : appliedCouponCode !== undefined
          ? appliedCouponCode
          : null;
    if (options.fromCouponAction) setCouponFeedback("");

    try {
      const response = await request("/api/customer/checkout/preview", {
        method: "POST",
        body: {
          addressId: selectedAddressId,
          couponCode: requestedCoupon,
          rewardOption: selectedRewardOption,
        },
      });
      if (version === previewVersion) renderPreview(response);
    } catch (error) {
      if (version !== previewVersion) return;
      if (requestedCoupon) {
        try {
          const baseResponse = await request("/api/customer/checkout/preview", {
            method: "POST",
            body: {
              addressId: selectedAddressId,
              couponCode: "",
              rewardOption: selectedRewardOption,
            },
          });
          if (version !== previewVersion) return;
          appliedCouponCode = "";
          renderPreview(baseResponse, { preserveCouponFeedback: true });
          setCouponFeedback(error.message, "error");
          return;
        } catch (baseError) {
          if (version === previewVersion) showCheckoutError(baseError.message);
          return;
        }
      }
      showCheckoutError(error.message);
    }
  }

  function applyCoupon() {
    const code = document.getElementById("coupon-code").value.trim();
    if (!code) {
      appliedCouponCode = "";
      setCouponFeedback("Enter a promo code first.", "error");
      previewCheckout({ preserveCouponFeedback: true });
      return;
    }
    appliedCouponCode = code;
    previewCheckout({ couponOverride: code, fromCouponAction: true });
  }

  function setPaymentFields() {
    const isCard = document.getElementById("payCard").checked;
    document.getElementById("cardFields").classList.toggle("d-none", !isCard);
    ["cardNo", "exp", "cvv"].forEach((id) => {
      const input = document.getElementById(id);
      input.required = isCard;
      input.disabled = !isCard;
    });
  }

  function validateCard() {
    const number = document.getElementById("cardNo").value.trim().replace(/[\s-]/g, "");
    const expiry = document.getElementById("exp").value.trim();
    const cvv = document.getElementById("cvv").value.trim();
    if (!/^\d{16}$/.test(number)) return "Enter a valid 16-digit card number.";
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) return "Enter the expiry date as MM/YY.";
    if (!/^\d{3}$/.test(cvv)) return "Enter a valid 3-digit CVV.";
    const [month, year] = expiry.split("/").map(Number);
    const today = new Date();
    if (year + 2000 < today.getFullYear() ||
      (year + 2000 === today.getFullYear() && month < today.getMonth() + 1)) {
      return "This card has expired.";
    }
    return "";
  }

  async function placeOrder(event) {
    event.preventDefault();
    showCheckoutError();
    if (!selectedAddressId) {
      showCheckoutError("Choose or add a delivery address before placing your order.");
      return;
    }
    const phone = document.getElementById("phone").value.trim();
    if (!phone) {
      showCheckoutError("Enter a contact phone number for your delivery.");
      document.getElementById("phone").focus();
      return;
    }
    const paymentMethod = document.querySelector('input[name="pay"]:checked').value;
    if (paymentMethod === "CARD") {
      const cardError = validateCard();
      if (cardError) {
        showCheckoutError(cardError);
        return;
      }
    }

    const payload = {
      addressId: selectedAddressId,
      paymentMethod,
      contactPhone: phone,
      deliveryInstructions: document.getElementById("instrCall").checked
        ? "Call on arrival"
        : "Leave at door",
      options: document.getElementById("instrDoor").checked ? ["CONTACTLESS"] : [],
      couponCode: appliedCouponCode !== undefined ? appliedCouponCode : (document.getElementById("coupon-code").value.trim() || null),
      rewardOption: selectedRewardOption,
    };
    if (paymentMethod === "CARD") {
      payload.cardNumber = document.getElementById("cardNo").value.trim();
      payload.cardExpiry = document.getElementById("exp").value.trim();
      payload.cardCvv = document.getElementById("cvv").value.trim();
    }

    const buttons = [
      document.getElementById("place-order"),
      document.getElementById("place-order-mobile"),
    ];
    buttons.forEach((button) => {
      button.disabled = true;
      button.textContent = "Placing order…";
    });
    try {
      await request("/api/customer/checkout", { method: "POST", body: payload });
      window.location.href = "orders.html";
    } catch (error) {
      showCheckoutError(error.message);
      buttons.forEach((button) => {
        button.disabled = false;
        button.textContent = "Place order";
      });
    }
  }

  function bindEvents() {
    document.getElementById("address-list").addEventListener("change", (event) => {
      if (event.target.name !== "addressId") return;
      selectedAddressId = event.target.value;
      updateSelectedAddressFields();
      previewCheckout();
    });
    document.getElementById("add-address-btn").addEventListener("click", () => openAddressModal());
    document.getElementById("manage-addresses-btn").addEventListener("click", openListModal);
    document.getElementById("btn-add-address").addEventListener("click", () => openAddressModal(null, true));
    document.getElementById("use-current-location").addEventListener("click", () => {
      document.getElementById("addressModal").addEventListener(
        "shown.bs.modal",
        () => useCurrentLocation(document.getElementById("addr-use-location")),
        { once: true },
      );
      openAddressModal();
    });
    document.getElementById("addr-use-location").addEventListener("click", (event) =>
      useCurrentLocation(event.currentTarget),
    );
    document.getElementById("addressModal").addEventListener("shown.bs.modal", ensureMap);
    document.getElementById("addr-loc-search-btn").addEventListener("click", async () => {
      const button = document.getElementById("addr-loc-search-btn");
      const query = document.getElementById("addr-loc-query").value.trim();
      if (!query) {
        showAddressError("Type an address or landmark to search for.");
        return;
      }
      button.disabled = true;
      try {
        const result = await geocode(query);
        if (!result) {
          showAddressError("We couldn't find that place. Try a street and area, or tap the map.");
        } else {
          setPoint(result.lat, result.lng, {
            zoom: 17,
            label: result.label.slice(0, 90),
          });
        }
      } catch (error) {
        showAddressError(error.message);
      } finally {
        button.disabled = false;
      }
    });
    document.getElementById("addr-loc-query").addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        document.getElementById("addr-loc-search-btn").click();
      }
    });
    document.getElementById("address-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!geo) {
        showAddressError("Please pin your location on the map before saving.");
        return;
      }
      const id = document.getElementById("addr-id").value;
      const payload = {
        label: document.getElementById("addr-label").value,
        area: document.getElementById("addr-area").value.trim(),
        street: document.getElementById("addr-street").value.trim(),
        building: document.getElementById("addr-building").value.trim(),
        floor: document.getElementById("addr-floor").value.trim(),
        apartment: document.getElementById("addr-apartment").value.trim(),
        gpsLocation: document.getElementById("addr-gps").value,
        isDefault: document.getElementById("addr-default").checked,
      };
      if (!payload.area || !payload.street) {
        showAddressError("Enter the area and street for this address.");
        return;
      }
      const saveButton = event.submitter;
      if (saveButton) saveButton.disabled = true;
      try {
        const saved = await request(
          id ? `/api/customer/addresses/${encodeURIComponent(id)}` : "/api/customer/addresses",
          { method: id ? "PUT" : "POST", body: payload },
        );
        if (saved?.id) selectedAddressId = saved.id;
        else if (payload.isDefault) selectedAddressId = id || selectedAddressId;
        await loadAddresses();
        if (!selectedAddressId && savedAddresses[0]) selectedAddressId = savedAddresses[0].id;
        renderAddresses();
        addressModal.hide();
        if (returnToAddressList) openListModal();
        returnToAddressList = false;
        await previewCheckout();
      } catch (error) {
        showAddressError(error.message);
      } finally {
        if (saveButton) saveButton.disabled = false;
      }
    });
    document.getElementById("apply-coupon").addEventListener("click", applyCoupon);
    document.getElementById("remove-coupon").addEventListener("click", () => {
      appliedCouponCode = "";
      document.getElementById("coupon-code").value = "";
      setCouponFeedback("");
      previewCheckout();
    });
    document.getElementById("coupon-code").addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        applyCoupon();
      }
    });
    document.querySelectorAll('input[name="pay"]').forEach((input) =>
      input.addEventListener("change", setPaymentFields),
    );
    document.getElementById("checkoutForm").addEventListener("submit", placeOrder);
  }

  document.addEventListener("DOMContentLoaded", async () => {
    if (!getToken()) {
      window.location.href = LOGIN_URL;
      return;
    }
    bindEvents();
    setPaymentFields();
    const results = await Promise.allSettled([loadCart(), loadAddresses()]);
    const failed = results.find((result) => result.status === "rejected");
    if (failed) showCheckoutError(failed.reason.message);
    if (cart?.items?.length) await previewCheckout();
    loadCoupons();
    loadRewards();
  });
})();