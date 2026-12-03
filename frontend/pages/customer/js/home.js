// Loqma - Home page behaviour

document.addEventListener("DOMContentLoaded", () => {
  setupSearchTabs();
  loadRestaurantsIntoPage({
    containerIds: ["featured-restaurants-grid", "popular-restaurants-grid"],
    featuredCount: 4,
  });

  updateDataFromCart();
});

let cart, userId = localStorage.getItem('userId');
const BASE =
  typeof API_BASE_URL !== "undefined"
    ? API_BASE_URL
    : "http://localhost:8080";


function setupSearchTabs() {
  const restaurantsTab = document.getElementById("tab-restaurants");
  const dishesTab = document.getElementById("tab-dishes");
  const searchInput = document.getElementById("main-search-input");

  if (!restaurantsTab || !dishesTab || !searchInput) return;

  function selectTab(selectedTab, otherTab, placeholderText) {
    selectedTab.classList.add("search-tabs__tab--active");
    otherTab.classList.remove("search-tabs__tab--active");
    searchInput.placeholder = placeholderText;
  }

  restaurantsTab.addEventListener("click", () => {
    selectTab(restaurantsTab, dishesTab, "Search restaurants");
  });

  dishesTab.addEventListener("click", () => {
    selectTab(dishesTab, restaurantsTab, "Search dishes or ingredients");
  });
}

// Favourite buttons on static (non-API) cards, if any remain
function setupFavoriteButtons() {
  attachFavoriteListeners(document);
}

function goToRestaurant(restaurantId) {
  window.location.href = `restaurant.html?id=${restaurantId}`;
}


// Logged-in Navbar Addresses & Leaflet GPS Picker
(() => {
  const DEFAULT_MAP_VIEW = [30.0444, 31.2357];
  const fmtCoord = (n) => Number(n).toFixed(6);

  let savedAddresses = [];
  let listModalInstance = null;
  let addressModalInstance = null;
  let map = null;
  let marker = null;
  let geo = null; // { lat, lng }

  function getToken() {
    return typeof Auth !== "undefined" && Auth.getToken ? Auth.getToken() : null;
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
      readout.textContent =
        "Pinned at " +
        fmtCoord(lat) +
        ", " +
        fmtCoord(lng) +
        (label ? " (" + label + ")" : "");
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
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      map.on("click", (e) =>
        setPoint(e.latlng.lat, e.latlng.lng, { keepView: true })
      );
    }
    if (geo) {
      setPoint(geo.lat, geo.lng);
    }
    setTimeout(() => map && map.invalidateSize(), 120);
  }

  async function geocode(query) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      const res = await fetch(
        "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=" +
          encodeURIComponent(query),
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
    if (def) {
      labelEl.textContent = def.area || def.label || "Addresses";
    } else {
      labelEl.textContent = "Add address";
    }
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
        </div>
      `;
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
              ${
                !addr.isDefault
                  ? `<button type="button" class="address-card__action" data-default-addr="${addr.id}">Set default</button>`
                  : ""
              }
            </div>
          </div>
        </div>
      `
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
        readoutEl.textContent =
          "No location selected yet. Search, use your current location, or tap the map.";
        readoutEl.classList.remove("ok");
      }
    }

    addressModalInstance.show();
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
    } catch (_) {
      // ignore
    }
  }

  async function setDefaultAddress(addressId) {
    const token = getToken();
    if (!token) return;
    await fetch(`${BASE}/api/customer/addresses/${addressId}/default`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
    });
    await loadAddresses();
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadAddresses();

    const navBtn = document.getElementById("nav-address-btn");
    if (navBtn) {
      navBtn.addEventListener("click", openListModal);
    }

    const addBtn = document.getElementById("btn-add-address");
    if (addBtn) {
      addBtn.addEventListener("click", () => openAddressModal(null));
    }

    const addressModalEl = document.getElementById("addressModal");
    if (addressModalEl) {
      addressModalEl.addEventListener("shown.bs.modal", ensureMap);
    }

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
            showFormError(
              "We couldn't find that place. Try a street and area, or tap the map to drop the pin."
            );
          } else {
            const label =
              hit.label.length > 90 ? hit.label.slice(0, 87) + "..." : hit.label;
            setPoint(hit.lat, hit.lng, { zoom: 17, label });
          }
        } catch (_) {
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
            setPoint(pos.coords.latitude, pos.coords.longitude, {
              zoom: 17,
              label: "Current location",
            });
          },
          () => {
            useLocBtn.disabled = false;
            showFormError(
              "Could not get your current location. Search or tap the map instead."
            );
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
          showFormError(
            "Please pin your location on the map (search, use current location, or tap the map)."
          );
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

        const url = id
          ? `${BASE}/api/customer/addresses/${id}`
          : `${BASE}/api/customer/addresses`;
        const method = id ? "PUT" : "POST";

        showFormError("");

        try {
          const res = await fetch(url, {
            method,
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(payload),
          });

          if (res.ok) {
            if (addressModalInstance) addressModalInstance.hide();
            await loadAddresses();
            openListModal();
          } else {
            const errData = await res.json().catch(() => null);
            showFormError(
              (errData && errData.message) || `Failed to save address (${res.status})`
            );
          }
        } catch (err) {
          showFormError(err.message || "Network error saving address");
        }
      });
    }
  });
})();


async function getCart() {
  const res = await fetch(`${BASE}/api/carts/user/${userId}/receipt`, {
    method: "GET"
  });

  cart = await res.json();

  updateCartRedirect();
}

function updateCartItemCount() {
  const cartBadge = document.getElementById("cart-badge");
  if (cart.itemCount) {
    cartBadge.innerText = cart.itemCount;
    cartBadge.className = 'icon-button__badge';
  } else {
    cartBadge.innerText = "";
    cartBadge.className = "";
  }
}

async function updateDataFromCart() {
  await getCart();
  updateCartItemCount();
}

function updateCartRedirect() {
  document.getElementById("cart-icon").href = `cart.html?id=${cart.id}`;
}