(() => {
  const BASE = typeof API_BASE_URL !== "undefined" ? API_BASE_URL : "http://localhost:8080";
  const DEFAULT_MAP_VIEW = [30.0444, 31.2357];
  const fmtCoord = (n) => Number(n).toFixed(6);

  let savedAddresses = [];
  let listModalInstance = null;
  let addressModalInstance = null;
  let map = null;
  let marker = null;
  let geo = null;

  function getToken() {
    return typeof Auth !== "undefined" && Auth.getToken
      ? Auth.getToken()
      : localStorage.getItem("loqma_token");
  }

  function injectModals() {
    if (document.getElementById("addressesListModal")) return;
    const wrapper = document.createElement("div");
    wrapper.innerHTML = `
      <div class="modal fade" id="addressesListModal" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="addressesListModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered modal-lg">
          <div class="modal-content" style="border-radius: 16px; border: none;">
            <div class="modal-header border-0 pb-2">
              <h5 class="modal-title fw-bold" id="addressesListModalLabel">Delivery addresses</h5>
              <div class="d-flex align-items-center gap-2 ms-auto">
                <button type="button" class="address-btn-add" id="btn-add-address">+ Add address</button>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
              </div>
            </div>
            <div class="modal-body pt-2">
              <div class="row g-3" id="addresses-grid"></div>
            </div>
          </div>
        </div>
      </div>

      <div class="modal fade" id="addressModal" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="addressModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered modal-lg">
          <div class="modal-content" style="border-radius: 16px; border: none;">
            <div class="modal-header border-0 pb-0">
              <h5 class="modal-title fw-bold" id="addressModalLabel">Add Address</h5>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <form id="address-form">
              <div class="modal-body">
                <div id="address-form-error" class="alert alert-danger py-2 small d-none" role="alert"></div>
                <input type="hidden" id="addr-id" />
                <input type="hidden" id="addr-gps" />
                <div class="row g-2 mb-3">
                  <div class="col-md-4">
                    <label for="addr-label" class="form-label small fw-semibold">Label</label>
                    <select id="addr-label" class="form-select" required>
                      <option value="HOME">Home</option>
                      <option value="WORK">Work</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                  <div class="col-md-4">
                    <label for="addr-area" class="form-label small fw-semibold">Area</label>
                    <input type="text" id="addr-area" class="form-control" placeholder="e.g. Maadi" required />
                  </div>
                  <div class="col-md-4">
                    <label for="addr-street" class="form-label small fw-semibold">Street</label>
                    <input type="text" id="addr-street" class="form-control" placeholder="e.g. Road 9" required />
                  </div>
                </div>
                <div class="row g-2 mb-3">
                  <div class="col-4">
                    <label for="addr-building" class="form-label small fw-semibold">Building</label>
                    <input type="text" id="addr-building" class="form-control" placeholder="12" />
                  </div>
                  <div class="col-4">
                    <label for="addr-floor" class="form-label small fw-semibold">Floor</label>
                    <input type="text" id="addr-floor" class="form-control" placeholder="3" />
                  </div>
                  <div class="col-4">
                    <label for="addr-apartment" class="form-label small fw-semibold">Apt</label>
                    <input type="text" id="addr-apartment" class="form-control" placeholder="5" />
                  </div>
                </div>
                <div class="mb-3">
                  <label for="addr-loc-query" class="form-label small fw-semibold">Pin your location on the map</label>
                  <div class="loc-search mb-2">
                    <input type="text" id="addr-loc-query" maxlength="255" class="form-control" placeholder="Search an address or landmark" autocomplete="off" />
                    <button type="button" id="addr-loc-search-btn" class="address-card__action px-3">Search</button>
                  </div>
                  <button type="button" id="addr-use-location" class="loc-link-btn mb-2">
                    <span class="material-symbols-outlined icon-18">my_location</span>
                    Use my current location
                  </button>
                  <div id="addr-loc-map" class="loc-map" role="application" aria-label="Map. Tap to place your delivery pin."></div>
                  <div id="addr-loc-readout" class="loc-readout mt-1" aria-live="polite">
                    No location selected yet. Search, use your current location, or tap the map.
                  </div>
                </div>
                <div class="form-check">
                  <input class="form-check-input" type="checkbox" id="addr-default" />
                  <label class="form-check-label small" for="addr-default">Set as default address</label>
                </div>
              </div>
              <div class="modal-footer border-0 pt-0">
                <button type="button" class="btn btn-light rounded-pill px-4" data-bs-dismiss="modal">Cancel</button>
                <button type="submit" class="btn btn-danger rounded-pill px-4">Save address</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrapper);
  }

  function showFormError(msg) {
    const errEl = document.getElementById("address-form-error");
    if (!errEl) return;
    if (!msg) {
      errEl.classList.add("d-none");
      errEl.textContent = "";
    } else {
      errEl.textContent = msg;
      errEl.classList.remove("d-none");
    }
  }

  function setPoint(lat, lng, { zoom, label, keepView } = {}) {
    geo = { lat, lng };
    const gpsInput = document.getElementById("addr-gps");
    if (gpsInput) gpsInput.value = `${fmtCoord(lat)},${fmtCoord(lng)}`;

    const readout = document.getElementById("addr-loc-readout");
    if (readout) {
      readout.textContent = `Pinned at ${fmtCoord(lat)}, ${fmtCoord(lng)}${label ? ` (${label})` : ""}`;
      readout.classList.add("ok");
    }
    showFormError("");

    if (!map) return;
    if (!marker) {
      marker = L.marker([lat, lng], { draggable: true }).addTo(map);
      marker.on("dragend", () => {
        const p = marker.getLatLng();
        setPoint(p.lat, p.lng, { keepView: true });
      });
    } else {
      marker.setLatLng([lat, lng]);
    }
    if (!keepView) {
      map.setView([lat, lng], zoom || Math.max(map.getZoom(), 16));
    }
  }

  function ensureMap() {
    const mapEl = document.getElementById("addr-loc-map");
    if (!mapEl || typeof window.L === "undefined") return;
    if (!map) {
      map = L.map(mapEl).setView(DEFAULT_MAP_VIEW, 11);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      map.on("click", (e) => setPoint(e.latlng.lat, e.latlng.lng, { keepView: true }));
    }
    if (geo) setPoint(geo.lat, geo.lng);
    setTimeout(() => map && map.invalidateSize(), 120);
  }

  async function geocode(query) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`,
        { signal: ctrl.signal }
      );
      if (!res.ok) throw new Error("Geocoder error " + res.status);
      const results = await res.json();
      if (!results.length) return null;
      return {
        lat: parseFloat(results[0].lat),
        lng: parseFloat(results[0].lon),
        label: String(results[0].display_name || ""),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  function formatAddressLine(addr) {
    const parts = [addr.street, addr.area].filter(Boolean);
    const details = [
      addr.building ? `Bldg ${addr.building}` : "",
      addr.floor ? `Floor ${addr.floor}` : "",
      addr.apartment ? `Apt ${addr.apartment}` : "",
    ].filter(Boolean);
    return [parts.join(", "), details.join(", ")].filter(Boolean).join(" · ");
  }

  function updateNavLabel() {
    const labelEl = document.getElementById("nav-address-label");
    if (!labelEl) return;
    const def = savedAddresses.find((a) => a.isDefault) || savedAddresses[0];
    labelEl.textContent = def ? def.area || def.label || "Addresses" : "Add address";
  }

  function renderAddresses() {
    updateNavLabel();
    const grid = document.getElementById("addresses-grid");
    if (!grid) return;

    if (!savedAddresses.length) {
      grid.innerHTML = `
        <div class="col-12">
          <div class="address-card text-center py-4">
            <div class="address-card__text">No saved addresses yet. Click "+ Add address" to pin your location!</div>
          </div>
        </div>`;
      return;
    }

    grid.innerHTML = savedAddresses
      .map(
        (addr) => `
        <div class="col-12 col-md-6">
          <div class="address-card ${addr.isDefault ? "address-card--default" : ""}">
            <div>
              <div class="d-flex align-items-center justify-content-between mb-1">
                <span class="address-card__label">${addr.label || "HOME"}</span>
                ${addr.isDefault ? '<span class="address-card__badge">Default</span>' : ""}
              </div>
              <div class="address-card__text">${formatAddressLine(addr)}</div>
            </div>
            <div class="d-flex align-items-center gap-2 pt-2">
              <button type="button" class="address-card__action" data-edit-addr="${addr.id}">Edit</button>
              ${!addr.isDefault ? `<button type="button" class="address-card__action" data-default-addr="${addr.id}">Set default</button>` : ""}
            </div>
          </div>
        </div>`
      )
      .join("");

    grid.querySelectorAll("[data-edit-addr]").forEach((btn) => {
      btn.addEventListener("click", () => openAddressModal(btn.dataset.editAddr));
    });
    grid.querySelectorAll("[data-default-addr]").forEach((btn) => {
      btn.addEventListener("click", () => setDefaultAddress(btn.dataset.defaultAddr));
    });
  }

  function openListModal() {
    const modalEl = document.getElementById("addressesListModal");
    if (!modalEl || typeof bootstrap === "undefined") return;
    listModalInstance = bootstrap.Modal.getOrCreateInstance(modalEl);
    listModalInstance.show();
  }

  function openAddressModal(addressId = null) {
    const modalEl = document.getElementById("addressModal");
    if (!modalEl || typeof bootstrap === "undefined") return;
    if (listModalInstance) listModalInstance.hide();

    addressModalInstance = bootstrap.Modal.getOrCreateInstance(modalEl);
    showFormError("");

    const titleEl = document.getElementById("addressModalLabel");
    const idEl = document.getElementById("addr-id");
    const labelEl = document.getElementById("addr-label");
    const areaEl = document.getElementById("addr-area");
    const streetEl = document.getElementById("addr-street");
    const buildingEl = document.getElementById("addr-building");
    const floorEl = document.getElementById("addr-floor");
    const apartmentEl = document.getElementById("addr-apartment");
    const gpsEl = document.getElementById("addr-gps");
    const defaultEl = document.getElementById("addr-default");
    const queryEl = document.getElementById("addr-loc-query");
    const readoutEl = document.getElementById("addr-loc-readout");

    if (queryEl) queryEl.value = "";

    if (addressId) {
      const addr = savedAddresses.find((a) => a.id === addressId);
      if (!addr) return;
      titleEl.textContent = "Edit Address";
      idEl.value = addr.id;
      labelEl.value = addr.label || "HOME";
      areaEl.value = addr.area || "";
      streetEl.value = addr.street || "";
      buildingEl.value = addr.building || "";
      floorEl.value = addr.floor || "";
      apartmentEl.value = addr.apartment || "";
      defaultEl.checked = Boolean(addr.isDefault);

      const parts = (addr.gpsLocation || "").split(",").map(Number);
      if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
        geo = { lat: parts[0], lng: parts[1] };
        gpsEl.value = `${fmtCoord(parts[0])},${fmtCoord(parts[1])}`;
        if (readoutEl) {
          readoutEl.textContent = `Pinned at ${fmtCoord(parts[0])}, ${fmtCoord(parts[1])}`;
          readoutEl.classList.add("ok");
        }
      } else {
        geo = null;
        gpsEl.value = "";
      }
    } else {
      titleEl.textContent = "Add Address";
      idEl.value = "";
      labelEl.value = "HOME";
      areaEl.value = "";
      streetEl.value = "";
      buildingEl.value = "";
      floorEl.value = "";
      apartmentEl.value = "";
      gpsEl.value = "";
      geo = null;
      defaultEl.checked = savedAddresses.length === 0;
      if (readoutEl) {
        readoutEl.textContent = "No location selected yet. Search, use your current location, or tap the map.";
        readoutEl.classList.remove("ok");
      }
    }

    addressModalInstance.show();
  }

  function notifyChanged() {
    window.dispatchEvent(
      new CustomEvent("loqma:addresses-changed", { detail: { addresses: savedAddresses } })
    );
  }

  async function loadAddresses() {
    const token = getToken();
    const navBtn = document.getElementById("nav-address-btn");
    if (!token || !navBtn) return;

    navBtn.classList.remove("d-none");
    try {
      const res = await fetch(`${BASE}/api/customer/addresses`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      savedAddresses = await res.json();
      renderAddresses();
      notifyChanged();
    } catch {
      // ignore
    }
  }

  async function setDefaultAddress(addressId) {
    const token = getToken();
    if (!token) return;
    await fetch(`${BASE}/api/customer/addresses/${encodeURIComponent(addressId)}/default`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
    });
    await loadAddresses();
  }

  function bindEvents() {
    const navBtn = document.getElementById("nav-address-btn");
    if (navBtn) navBtn.addEventListener("click", openListModal);

    const addBtn = document.getElementById("btn-add-address");
    if (addBtn) addBtn.addEventListener("click", () => openAddressModal(null));

    const addressModalEl = document.getElementById("addressModal");
    if (addressModalEl) addressModalEl.addEventListener("shown.bs.modal", ensureMap);

    const searchBtn = document.getElementById("addr-loc-search-btn");
    const queryInput = document.getElementById("addr-loc-query");
    if (searchBtn && queryInput) {
      const doSearch = async () => {
        const q = queryInput.value.trim();
        if (!q) {
          showFormError("Type an address or landmark to search for.");
          queryInput.focus();
          return;
        }
        searchBtn.disabled = true;
        searchBtn.textContent = "Searching...";
        try {
          const hit = await geocode(q);
          if (!hit || !Number.isFinite(hit.lat) || !Number.isFinite(hit.lng)) {
            showFormError("We couldn't find that place. Try a street and area, or tap the map to drop the pin.");
          } else {
            const label = hit.label.length > 90 ? hit.label.slice(0, 87) + "..." : hit.label;
            setPoint(hit.lat, hit.lng, { zoom: 17, label });
          }
        } catch {
          showFormError("Location search failed. Tap the map to drop your pin.");
        } finally {
          searchBtn.disabled = false;
          searchBtn.textContent = "Search";
        }
      };
      searchBtn.addEventListener("click", doSearch);
      queryInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          doSearch();
        }
      });
    }

    const useLocBtn = document.getElementById("addr-use-location");
    if (useLocBtn) {
      useLocBtn.addEventListener("click", () => {
        if (!navigator.geolocation) {
          showFormError("Geolocation is not supported by your browser.");
          return;
        }
        useLocBtn.disabled = true;
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            useLocBtn.disabled = false;
            setPoint(pos.coords.latitude, pos.coords.longitude, { zoom: 17, label: "Current location" });
          },
          () => {
            useLocBtn.disabled = false;
            showFormError("Could not get your current location. Search or tap the map instead.");
          },
          { enableHighAccuracy: true, timeout: 10000 }
        );
      });
    }

    const form = document.getElementById("address-form");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const token = getToken();
        if (!token) return;

        const gpsVal = document.getElementById("addr-gps").value.trim();
        if (!gpsVal) {
          showFormError("Please pin your location on the map (search, use current location, or tap the map).");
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
          gpsLocation: gpsVal,
          isDefault: document.getElementById("addr-default").checked,
        };

        const url = id ? `${BASE}/api/customer/addresses/${encodeURIComponent(id)}` : `${BASE}/api/customer/addresses`;
        const method = id ? "PUT" : "POST";
        showFormError("");

        try {
          const res = await fetch(url, {
            method,
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify(payload),
          });
          if (res.ok) {
            if (addressModalInstance) addressModalInstance.hide();
            await loadAddresses();
            openListModal();
          } else {
            const errData = await res.json().catch(() => null);
            showFormError((errData && errData.message) || `Failed to save address (${res.status})`);
          }
        } catch (err) {
          showFormError(err.message || "Network error saving address");
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    injectModals();
    bindEvents();
    loadAddresses();
  });

  window.LoqmaAddressPicker = {
    openListModal,
    openAddressModal,
    reload: loadAddresses,
    getAddresses: () => savedAddresses,
  };
})();
