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

document.addEventListener("DOMContentLoaded", () => {
  const MENU_API = "http://localhost:8080/api/owner/menu";
  const PHOTO_API = "http://localhost:8080/api/owner/menu-items";

  let allItems = [];
  let activeStockFilter = "all";
  let activeCategoryFilter = "ALL";
  let searchQuery = "";
  let lastToggledItem = null;
  let isSubmitting = false;

  const modalEl = document.getElementById("menuItemModal");
  const modalInstance = new bootstrap.Modal(modalEl);
  const modalTitle = document.getElementById("menuItemModalLabel");
  const form = document.getElementById("menuItemForm");
  const submitBtn = form.querySelector('button[type="submit"]');
  const deleteItemBtn = document.getElementById("deleteItemBtn");
  const editItemIdInput = document.getElementById("editItemId");
  const existingPhotoUrlInput = document.getElementById("existingPhotoUrl");

  const photoInput = document.getElementById("itemPhoto");
  const photoPreview = document.getElementById("photoPreview");
  const photoPreviewContainer = document.getElementById(
    "photoPreviewContainer",
  );

  const categorySelect = document.getElementById("categorySelect");
  const newCategoryContainer = document.getElementById("newCategoryContainer");
  const newCategoryInput = document.getElementById("newCategoryInput");

  const basePriceInput = document.getElementById("itemBasePrice");
  const discountInput = document.getElementById("itemDiscount");
  const discountPreview = document.getElementById("discountPreview");
  const finalPriceText = document.getElementById("finalPriceText");
  const discountBadgeText = document.getElementById("discountBadgeText");

  const sizesListContainer = document.getElementById("sizesListContainer");
  const extrasListContainer = document.getElementById("extrasListContainer");

  const sectionsContainer = document.getElementById("menuSectionsContainer");
  const sectionPillsContainer = document.getElementById(
    "sectionPillsContainer",
  );
  const searchInput = document.getElementById("menuSearchInput");
  const stockFilterButtons = document.querySelectorAll(
    "#stockFilterGroup button",
  );

  const stockAlertBanner = document.getElementById("stockAlertBanner");
  const stockAlertText = document.getElementById("stockAlertText");
  const undoStockBtn = document.getElementById("undoStockBtn");

  function getItemDiscount(item) {
    return Number(
      item.discountPercent ?? item.discountPercentage ?? item.discount ?? 0,
    );
  }

  function normalizeCategory(cat) {
    return (cat || "").trim();
  }

  function deduplicateItems(items) {
    const map = new Map();
    items.forEach((item) => {
      if (item && item.id != null) {
        map.set(String(item.id), item);
      }
    });
    return Array.from(map.values());
  }

  async function loadMenu() {
    try {
      const res = await fetch(MENU_API, {
        method: "GET",
        headers: buildHeaders(true),
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        allItems = deduplicateItems(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Could not load menu:", err);
      showToast("Could not load menu items", "error");
    } finally {
      const firstOutOfStock = allItems.find((i) => !i.available);
      if (firstOutOfStock && !lastToggledItem) {
        showOutOfStockWarning(firstOutOfStock);
      }
      renderAll();
    }
  }

  function showOutOfStockWarning(item) {
    lastToggledItem = { id: item.id, name: item.name };
    stockAlertText.textContent = `${item.name} marked out of stock`;
    stockAlertBanner.classList.remove("d-none");
    stockAlertBanner.classList.add("d-flex");
  }

  function hideOutOfStockWarning() {
    stockAlertBanner.classList.add("d-none");
    stockAlertBanner.classList.remove("d-flex");
  }

  function getUniqueCategories() {
    const seen = new Map();
    allItems.forEach((i) => {
      const raw = normalizeCategory(i.category);
      if (!raw) return;
      const key = raw.toLowerCase();
      if (!seen.has(key)) {
        seen.set(key, raw);
      }
    });
    return Array.from(seen.values());
  }

  function renderAll() {
    updateCounts();
    const categories = getUniqueCategories();
    if (
      activeCategoryFilter !== "ALL" &&
      !categories.some(
        (c) => c.toLowerCase() === activeCategoryFilter.toLowerCase(),
      )
    ) {
      activeCategoryFilter = "ALL";
    }
    renderCategoryPills(categories);
    renderCategoryDropdown(categories);
    renderMenuCards();
  }

  function updateCounts() {
    const inStock = allItems.filter((i) => i.available).length;
    document.getElementById("countAll").textContent = allItems.length;
    document.getElementById("countIn").textContent = inStock;
    document.getElementById("countOut").textContent = allItems.length - inStock;
  }

  function renderCategoryPills(categories) {
    sectionPillsContainer.innerHTML = categories
      .map((cat) => {
        const isActive =
          activeCategoryFilter.toLowerCase() === cat.toLowerCase();
        const count = allItems.filter(
          (i) =>
            normalizeCategory(i.category).toLowerCase() === cat.toLowerCase(),
        ).length;
        return `
          <button
            type="button"
            class="btn btn-sm rounded-pill px-3 border flex-shrink-0 ${
              isActive ? "btn-dark text-white" : "bg-white text-dark"
            }"
            data-category="${cat}"
          >${cat} <span class="text-secondary">(${count})</span></button>
        `;
      })
      .join("");

    sectionPillsContainer.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCategoryFilter =
          activeCategoryFilter.toLowerCase() ===
          btn.dataset.category.toLowerCase()
            ? "ALL"
            : btn.dataset.category;
        renderAll();
      });
    });
  }

  function renderCategoryDropdown(categories) {
    const opts = categories
      .map((c) => `<option value="${c}">${c}</option>`)
      .join("");

    categorySelect.innerHTML = `
      <option value="" disabled ${categories.length > 0 ? "selected" : ""}>Select a category...</option>
      ${opts}
      <option value="__NEW__" ${categories.length === 0 ? "selected" : ""}>+ Create new category...</option>
    `;

    if (categories.length === 0) {
      newCategoryContainer.classList.remove("d-none");
      newCategoryInput.required = true;
    } else {
      newCategoryContainer.classList.add("d-none");
      newCategoryInput.required = false;
    }
  }

  function renderMenuCards() {
    const filtered = allItems.filter((item) => {
      const cat = normalizeCategory(item.category) || "Uncategorized";
      const matchesStock =
        activeStockFilter === "all" ||
        (activeStockFilter === "in" && item.available) ||
        (activeStockFilter === "out" && !item.available);
      const matchesCat =
        activeCategoryFilter === "ALL" ||
        cat.toLowerCase() === activeCategoryFilter.toLowerCase();
      const matchesSearch =
        !searchQuery ||
        item.name.toLowerCase().includes(searchQuery) ||
        (item.description &&
          item.description.toLowerCase().includes(searchQuery));
      return matchesStock && matchesCat && matchesSearch;
    });

    if (filtered.length === 0) {
      sectionsContainer.innerHTML = `
        <div class="bg-white rounded-4 border p-4 text-center text-secondary small">No menu items found.</div>
      `;
      return;
    }

    const grouped = filtered.reduce((acc, item) => {
      const rawCat = normalizeCategory(item.category) || "Other";
      const key = rawCat.toLowerCase();
      if (!acc[key]) {
        acc[key] = { displayName: rawCat, items: [] };
      }
      acc[key].items.push(item);
      return acc;
    }, {});

    sectionsContainer.innerHTML = Object.values(grouped)
      .map(({ displayName: catName, items }) => {
        const rowsHtml = items
          .map((item) => {
            const imgSrc =
              item.photo || "https://placehold.co/64x64?text=Loqma";
            const discount = getItemDiscount(item);
            const originalPrice = Number(item.basePrice || 0);
            const finalPrice = originalPrice * (1 - discount / 100);

            const outBadge = !item.available
              ? `<span class="badge rounded-pill ms-2 fw-medium" style="background-color: #fef3c7; color: #b45309; font-size: 0.7rem;">Out of stock</span>`
              : "";

            const discountBadge =
              discount > 0
                ? `<span class="badge rounded-pill ms-1 bg-danger-subtle text-danger" style="font-size: 0.7rem;">-${discount}%</span>`
                : "";

            const priceHtml =
              discount > 0
                ? `<span class="text-secondary text-decoration-line-through me-1">EGP ${originalPrice.toFixed(2)}</span>
                   <span class="fw-semibold text-danger">EGP ${finalPrice.toFixed(2)}</span>`
                : `<span class="text-secondary fw-medium">EGP ${originalPrice.toFixed(2)}</span>`;

            return `
              <div class="bg-white rounded-4 border shadow-sm p-3 d-flex align-items-center justify-content-between">
                <div class="d-flex align-items-center gap-3 min-w-0">
                  <img
                    src="${imgSrc}"
                    alt="${item.name}"
                    class="rounded-3 border flex-shrink-0"
                    style="width: 60px; height: 60px; object-fit: cover; ${
                      !item.available ? "opacity: 0.65;" : ""
                    }"
                  />
                  <div class="min-w-0">
                    <div class="fw-semibold text-dark d-flex align-items-center flex-wrap">
                      <span class="text-truncate">${item.name}</span>
                      ${discountBadge}
                    </div>
                    <div class="text-secondary small d-none d-md-block text-truncate">${
                      item.description || ""
                    }</div>
                    <div class="small d-flex align-items-center flex-wrap mt-1">
                      ${priceHtml}
                      ${outBadge}
                    </div>
                  </div>
                </div>

                <div class="d-flex align-items-center gap-2 ms-2 flex-shrink-0">
                  <div class="form-check form-switch m-0">
                    <input
                      class="form-check-input stock-toggle"
                      type="checkbox"
                      role="switch"
                      data-id="${item.id}"
                      ${item.available ? "checked" : ""}
                    />
                  </div>
                  <button
                    type="button"
                    class="btn btn-light btn-sm rounded-circle border d-flex align-items-center justify-content-center edit-item-btn"
                    data-id="${item.id}"
                    style="width: 34px; height: 34px;"
                    title="Edit item"
                  >
                    <i class="fa-solid fa-pen text-secondary" style="font-size: 0.8rem;"></i>
                  </button>
                </div>
              </div>
            `;
          })
          .join("");

        return `
          <div>
            <div class="d-flex justify-content-between align-items-center mb-2 px-1">
              <h2 class="h6 fw-bold text-dark mb-0">${catName}</h2>
              <span class="text-secondary" style="font-size: 0.78rem;">${items.length} items</span>
            </div>
            <div class="d-flex flex-column gap-2">${rowsHtml}</div>
          </div>
        `;
      })
      .join("");

    document.querySelectorAll(".stock-toggle").forEach((el) => {
      el.addEventListener("change", (e) =>
        updateItemStock(e.target.dataset.id, e.target.checked, true),
      );
    });

    document.querySelectorAll(".edit-item-btn").forEach((btn) => {
      btn.addEventListener("click", () => openEditModal(btn.dataset.id));
    });
  }

  document.querySelectorAll(".open-add-modal-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      resetModalForm();
      modalTitle.textContent = "Add New Item";
    });
  });

  function openEditModal(itemId) {
    const item = allItems.find((i) => String(i.id) === String(itemId));
    if (!item) return;

    resetModalForm();
    modalTitle.textContent = "Edit Menu Item";
    editItemIdInput.value = item.id;
    existingPhotoUrlInput.value = item.photo || "";
    if (deleteItemBtn) deleteItemBtn.classList.remove("d-none");

    document.getElementById("itemName").value = item.name || "";
    basePriceInput.value = item.basePrice ?? "";
    discountInput.value = getItemDiscount(item);
    document.getElementById("itemDescription").value = item.description || "";
    document.getElementById("itemAvailable").checked = Boolean(item.available);

    if (item.category) {
      const normalizedItemCat = normalizeCategory(item.category);
      const matchingOption = Array.from(categorySelect.options).find(
        (opt) => opt.value.toLowerCase() === normalizedItemCat.toLowerCase(),
      );
      if (matchingOption) {
        categorySelect.value = matchingOption.value;
      }
      newCategoryContainer.classList.add("d-none");
      newCategoryInput.required = false;
    }

    if (item.photo) {
      photoPreview.src = item.photo;
      photoPreviewContainer.classList.remove("d-none");
    }

    if (Array.isArray(item.sizes)) {
      item.sizes.forEach((s) => addSizeRow(s.id, s.sizeName, s.price));
    }

    if (Array.isArray(item.extras)) {
      item.extras.forEach((ext) => addExtraRow(ext.id, ext.name, ext.price));
    }

    updateDiscountPreview();
    modalInstance.show();
  }

  function resetModalForm() {
    form.reset();
    editItemIdInput.value = "";
    existingPhotoUrlInput.value = "";
    if (deleteItemBtn) deleteItemBtn.classList.add("d-none");
    discountInput.value = 0;
    discountPreview.classList.add("d-none");
    photoPreviewContainer.classList.add("d-none");
    photoPreview.src = "";
    sizesListContainer.innerHTML = "";
    extrasListContainer.innerHTML = "";
    renderCategoryDropdown(getUniqueCategories());
  }

  if (deleteItemBtn) {
    deleteItemBtn.addEventListener("click", async () => {
      const itemId = editItemIdInput.value;
      if (!itemId || isSubmitting) return;

      const item = allItems.find((i) => String(i.id) === String(itemId));
      const itemName = item ? item.name : "this item";

      const confirmed = await showConfirm({
        title: `Delete "${itemName}"?`,
        text: "This item will be permanently removed from your menu.",
        confirm: "Delete item",
        icon: "fa-solid fa-trash",
        danger: true,
      });
      if (!confirmed) return;

      isSubmitting = true;
      deleteItemBtn.disabled = true;
      if (submitBtn) submitBtn.disabled = true;

      try {
        const res = await fetch(`${MENU_API}/${itemId}`, {
          method: "DELETE",
          headers: buildHeaders(true),
        });

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody.message || `Delete failed (${res.status})`);
        }

        allItems = allItems.filter((i) => String(i.id) !== String(itemId));

        if (lastToggledItem && String(lastToggledItem.id) === String(itemId)) {
          lastToggledItem = null;
          hideOutOfStockWarning();
        }

        modalInstance.hide();
        renderAll();
        showToast(`"${itemName}" deleted`, "success");
      } catch (err) {
        console.error("Could not delete item:", err);
        showToast(err.message, "error");
      } finally {
        isSubmitting = false;
        deleteItemBtn.disabled = false;
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  function updateDiscountPreview() {
    const price = parseFloat(basePriceInput.value) || 0;
    const discount = parseFloat(discountInput.value) || 0;
    if (price > 0 && discount > 0 && discount <= 100) {
      const finalPrice = price * (1 - discount / 100);
      finalPriceText.textContent = `EGP ${finalPrice.toFixed(2)}`;
      discountBadgeText.textContent = `-${discount}%`;
      discountPreview.classList.remove("d-none");
    } else {
      discountPreview.classList.add("d-none");
    }
  }
  basePriceInput.addEventListener("input", updateDiscountPreview);
  discountInput.addEventListener("input", updateDiscountPreview);

  categorySelect.addEventListener("change", () => {
    if (categorySelect.value === "__NEW__") {
      newCategoryContainer.classList.remove("d-none");
      newCategoryInput.required = true;
      newCategoryInput.focus();
    } else {
      newCategoryContainer.classList.add("d-none");
      newCategoryInput.required = false;
      newCategoryInput.value = "";
    }
  });

  function addSizeRow(id = "", sizeName = "", price = "") {
    const row = document.createElement("div");
    row.className = "d-flex gap-2 align-items-center size-row";
    row.dataset.id = id || "";
    row.innerHTML = `
      <input type="text" class="form-control form-control-sm size-name" maxlength="50" placeholder="Size (e.g., Large)" value="${sizeName}" required />
      <input type="number" step="0.01" min="0.01" class="form-control form-control-sm size-price" style="max-width: 110px;" placeholder="Price" value="${price}" required />
      <button type="button" class="btn btn-sm btn-outline-danger remove-row-btn">&times;</button>
    `;
    row
      .querySelector(".remove-row-btn")
      .addEventListener("click", () => row.remove());
    sizesListContainer.appendChild(row);
  }
  document
    .getElementById("addSizeRowBtn")
    .addEventListener("click", () => addSizeRow());

  function addExtraRow(id = "", name = "", price = "") {
    const row = document.createElement("div");
    row.className = "d-flex gap-2 align-items-center extra-row";
    row.dataset.id = id || "";
    row.innerHTML = `
      <input type="text" class="form-control form-control-sm extra-name" maxlength="100" placeholder="Extra (e.g., Tahini)" value="${name}" required />
      <input type="number" step="0.01" min="0" class="form-control form-control-sm extra-price" style="max-width: 110px;" placeholder="Price" value="${price}" required />
      <button type="button" class="btn btn-sm btn-outline-danger remove-row-btn">&times;</button>
    `;
    row
      .querySelector(".remove-row-btn")
      .addEventListener("click", () => row.remove());
    extrasListContainer.appendChild(row);
  }
  document
    .getElementById("addExtraRowBtn")
    .addEventListener("click", () => addExtraRow());

  photoInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    photoPreview.src = URL.createObjectURL(file);
    photoPreviewContainer.classList.remove("d-none");
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    isSubmitting = true;
    if (submitBtn) submitBtn.disabled = true;
    if (deleteItemBtn) deleteItemBtn.disabled = true;

    const editId = editItemIdInput.value;
    const isEdit = Boolean(editId);

    const rawNewCat = normalizeCategory(newCategoryInput.value);
    const existingCats = getUniqueCategories();
    const matchedExistingCat = existingCats.find(
      (c) => c.toLowerCase() === rawNewCat.toLowerCase(),
    );

    const chosenCategory =
      categorySelect.value === "__NEW__"
        ? matchedExistingCat || rawNewCat
        : normalizeCategory(categorySelect.value);

    const sizes = Array.from(document.querySelectorAll(".size-row")).map(
      (row) => ({
        id: row.dataset.id || null,
        sizeName: row.querySelector(".size-name").value.trim(),
        price: parseFloat(row.querySelector(".size-price").value),
      }),
    );

    const extras = Array.from(document.querySelectorAll(".extra-row")).map(
      (row) => ({
        id: row.dataset.id || null,
        name: row.querySelector(".extra-name").value.trim(),
        price: parseFloat(row.querySelector(".extra-price").value),
      }),
    );

    const discountVal = parseFloat(discountInput.value) || 0;

    const payload = {
      category: chosenCategory,
      name: document.getElementById("itemName").value.trim(),
      description: document.getElementById("itemDescription").value.trim(),
      basePrice: parseFloat(basePriceInput.value),
      discountPercent: discountVal,
      discountPercentage: discountVal,
      photo: existingPhotoUrlInput.value || null,
      sizes,
      extras,
    };

    try {
      const url = isEdit ? `${MENU_API}/${editId}` : MENU_API;
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: buildHeaders(true),
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.message || `Save failed (${res.status})`);
      }
      let savedItem = await res.json();
      if (
        savedItem.discountPercent == null &&
        savedItem.discountPercentage == null
      ) {
        savedItem.discountPercent = discountVal;
      }

      const desiredAvailable = document.getElementById("itemAvailable").checked;
      if (savedItem.available !== desiredAvailable) {
        const stockRes = await fetch(`${MENU_API}/${savedItem.id}/stock`, {
          method: "PATCH",
          headers: buildHeaders(true),
          body: JSON.stringify({ available: desiredAvailable }),
        });
        if (stockRes.ok) {
          const updatedStockItem = await stockRes.json();
          savedItem = {
            ...savedItem,
            ...updatedStockItem,
            discountPercent:
              updatedStockItem.discountPercent ??
              savedItem.discountPercent ??
              discountVal,
          };
        }
      }

      const photoFile = photoInput.files[0];
      if (photoFile) {
        const formData = new FormData();
        formData.append("file", photoFile);

        const photoRes = await fetch(`${PHOTO_API}/${savedItem.id}/photo`, {
          method: "POST",
          headers: buildHeaders(false),
          body: formData,
        });

        if (photoRes.ok) {
          const photoData = await photoRes.json();
          savedItem = { ...savedItem, photo: photoData.photo };
        }
      }

      const targetId = isEdit ? String(editId) : String(savedItem.id);
      const idx = allItems.findIndex((i) => String(i.id) === targetId);
      if (idx !== -1) {
        allItems[idx] = savedItem;
      } else {
        allItems.push(savedItem);
      }
      allItems = deduplicateItems(allItems);

      if (!savedItem.available) {
        showOutOfStockWarning(savedItem);
      }

      modalInstance.hide();
      renderAll();
      showToast(isEdit ? "Menu item updated" : "Menu item added", "success");
    } catch (err) {
      console.error("Could not save item:", err);
      showToast(err.message, "error");
    } finally {
      isSubmitting = false;
      if (submitBtn) submitBtn.disabled = false;
      if (deleteItemBtn) deleteItemBtn.disabled = false;
    }
  });

  async function updateItemStock(id, available, showBanner) {
    try {
      const res = await fetch(`${MENU_API}/${id}/stock`, {
        method: "PATCH",
        headers: buildHeaders(true),
        body: JSON.stringify({ available }),
      });
      if (!res.ok) throw new Error("Failed to update stock");

      const item = allItems.find((i) => String(i.id) === String(id));
      if (item) {
        item.available = available;
        if (showBanner && !available) {
          showOutOfStockWarning(item);
        } else {
          hideOutOfStockWarning();
        }
        showToast(
          `${item.name} is now ${available ? "in stock" : "out of stock"}`,
          "success",
        );
      }
      renderAll();
    } catch (err) {
      console.error("Could not update stock:", err);
      showToast("Failed to update stock status", "error");
    }
  }

  undoStockBtn.addEventListener("click", () => {
    if (lastToggledItem) {
      updateItemStock(lastToggledItem.id, true, false);
      lastToggledItem = null;
    }
  });

  searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value.trim().toLowerCase();
    renderMenuCards();
  });

  stockFilterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeStockFilter = btn.dataset.stock;
      stockFilterButtons.forEach((b) => {
        b.classList.remove("btn-dark");
        b.classList.add("bg-white", "border", "text-secondary");
      });
      btn.classList.add("btn-dark");
      btn.classList.remove("bg-white", "border", "text-secondary");
      renderMenuCards();
    });
  });

  loadMenu();
});
