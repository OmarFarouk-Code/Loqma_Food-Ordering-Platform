const RESTAURANT_ACCOUNT_API = `${API_BASE_URL}/api/owner/restaurant`;

const CUISINE_OPTIONS = [
  "Egyptian",
  "Fast food",
  "Burgers",
  "Pizza",
  "Grills",
  "Seafood",
  "Chicken",
  "Sandwiches",
  "Italian",
  "Asian",
  "Healthy",
  "Breakfast",
  "Desserts",
  "Coffee & drinks",
];

let currentProfile = {};
let pendingLogoFile = null;
let pendingCoverFile = null;

const ownerNameInput =
  document.getElementById("ownerName") ||
  document.getElementById("fullName") ||
  document.querySelector('input[name="ownerName"]');
const navbarOwnerName =
  document.getElementById("navbarOwnerName") ||
  document.querySelector(".username .fs-6");
const ownerPhoneInput = document.getElementById("ownerPhone");
const ownerEmailInput = document.getElementById("ownerEmail");
const restaurantNameInput = document.getElementById("restaurantName");
const branchNameInput = document.getElementById("branchName");
const primaryCuisineSelect = document.getElementById("primaryCuisine");
const fullAddressInput = document.getElementById("fullAddress");
const restaurantPhoneInput = document.getElementById("restaurantPhone");

const logoInput =
  document.getElementById("logoUrl") || document.getElementById("logo");
const coverImageInput =
  document.getElementById("coverImageUrl") ||
  document.getElementById("coverImage");
const logoPreviewImg = document.getElementById("logoPreviewImg");
const coverPreviewImg = document.getElementById("coverPreviewImg");
const logoFileInput = document.getElementById("logoFileInput");
const coverFileInput = document.getElementById("coverFileInput");

const deliveryFeeInput = document.getElementById("deliveryFee");
const minOrderInput =
  document.getElementById("minimumOrderAmount") ||
  document.getElementById("minOrder");
const prepTimeInput = document.getElementById("preparationTime");
const maxDistanceInput = document.getElementById("maxDeliveryDistance");
const gpsInput = document.getElementById("gpsLocation");

const saveChangesBtn = document.getElementById("saveChangesBtn");
const logoutBtn = document.getElementById("logoutBtn");

function syncBrandMedia(logoUrl, coverUrl) {
  const cleanLogo = (logoUrl || "").trim();
  const cleanCover = (coverUrl || "").trim();

  if (logoInput) logoInput.value = cleanLogo;
  if (coverImageInput) coverImageInput.value = cleanCover;

  if (logoPreviewImg && !pendingLogoFile) {
    logoPreviewImg.src = cleanLogo || "https://placehold.co/96x96?text=Logo";
  }
  if (coverPreviewImg && !pendingCoverFile) {
    coverPreviewImg.src =
      cleanCover || "https://placehold.co/800x240?text=Restaurant+Cover+Photo";
  }
}

function populateCuisineOptions() {
  if (!primaryCuisineSelect) return;

  const currentSelection = primaryCuisineSelect.value;
  primaryCuisineSelect.innerHTML = "";

  CUISINE_OPTIONS.forEach((cuisine) => {
    primaryCuisineSelect.add(new Option(cuisine, cuisine));
  });

  if (currentSelection) {
    const match = CUISINE_OPTIONS.find(
      (c) => c.toLowerCase() === currentSelection.toLowerCase(),
    );
    if (match) {
      primaryCuisineSelect.value = match;
    }
  }
}

function getHeaders(isJson = true) {
  if (typeof getGlobalHeaders === "function") {
    return getGlobalHeaders(isJson);
  }
  const headers = { Accept: "application/json" };
  if (isJson) headers["Content-Type"] = "application/json";
  const token =
    localStorage.getItem("loqma_token") || localStorage.getItem("token");
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

async function uploadRestaurantImage(endpoint, file) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(endpoint, {
    method: "POST",
    headers: getHeaders(false),
    body: formData,
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new Error(
      errBody.message || `Image upload failed (${response.status})`,
    );
  }
  return response.json();
}

async function loadAccountData() {
  try {
    const response = await fetch(RESTAURANT_ACCOUNT_API, {
      method: "GET",
      headers: getHeaders(true),
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch profile: ${response.status}`);
    }

    const data = await response.json();
    currentProfile = data;

    if (ownerNameInput) ownerNameInput.value = data.ownerName || "";
    if (navbarOwnerName) {
      navbarOwnerName.textContent = data.ownerName || "Owner";
    }
    if (ownerPhoneInput)
      ownerPhoneInput.value = data.ownerPhone ?? data.phone ?? "";
    if (ownerEmailInput) {
      const resolvedEmail =
        data.ownerEmail ?? data.email ?? data.user?.email ?? "";
      if (resolvedEmail) {
        ownerEmailInput.value = resolvedEmail;
      } else {
        try {
          const meRes = await fetch(`${API_BASE_URL}/api/auth/me`, {
            method: "GET",
            headers: getHeaders(true),
            cache: "no-store",
          });
          if (meRes.ok) {
            const me = await meRes.json();
            ownerEmailInput.value = me.email || "";
          }
        } catch (meErr) {
          console.warn("Could not fetch email from /api/auth/me:", meErr);
        }
      }
    }

    if (restaurantNameInput) restaurantNameInput.value = data.name || "";
    if (branchNameInput) branchNameInput.value = data.branch || "";
    if (fullAddressInput) fullAddressInput.value = data.address || "";
    if (restaurantPhoneInput) restaurantPhoneInput.value = data.phone || "";

    syncBrandMedia(data.logo, data.coverImage);

    if (deliveryFeeInput && data.deliveryFee != null) {
      deliveryFeeInput.value = data.deliveryFee;
    }
    if (minOrderInput && data.minimumOrderAmount != null) {
      minOrderInput.value = data.minimumOrderAmount;
    }
    if (prepTimeInput && (data.prepTime ?? data.prep_time) != null) {
      prepTimeInput.value = data.prepTime ?? data.prep_time;
    }
    if (
      maxDistanceInput &&
      (data.maxDeliveryDistance ?? data.max_delivery_distance) != null
    ) {
      maxDistanceInput.value =
        data.maxDeliveryDistance ?? data.max_delivery_distance;
    }
    if (gpsInput) gpsInput.value = data.gpsLocation || "";

    if (data.cuisine && primaryCuisineSelect) {
      const existingOption = Array.from(primaryCuisineSelect.options).find(
        (opt) => opt.value.toLowerCase() === data.cuisine.toLowerCase(),
      );
      if (existingOption) {
        primaryCuisineSelect.value = existingOption.value;
      } else {
        primaryCuisineSelect.add(new Option(data.cuisine, data.cuisine));
        primaryCuisineSelect.value = data.cuisine;
      }
    }
  } catch (error) {
    console.error("Error loading account data:", error);
    showToast("Could not load account profile", "error");
  }
}

async function saveAccountData() {
  if (!saveChangesBtn) return;

  saveChangesBtn.disabled = true;
  const originalHTML = saveChangesBtn.innerHTML;
  saveChangesBtn.textContent = "Saving...";

  const resolvedOwnerNameInput =
    ownerNameInput ||
    document.getElementById("ownerName") ||
    document.getElementById("fullName") ||
    document.querySelector('input[name="ownerName"]');

  try {
    let latestLogo = logoInput
      ? logoInput.value.trim() || null
      : (currentProfile.logo ?? null);
    let latestCover = coverImageInput
      ? coverImageInput.value.trim() || null
      : (currentProfile.coverImage ?? null);

    if (pendingLogoFile) {
      const logoRes = await uploadRestaurantImage(
        `${RESTAURANT_ACCOUNT_API}/logo`,
        pendingLogoFile,
      );
      latestLogo = logoRes.logo ?? logoRes.url ?? latestLogo;
      pendingLogoFile = null;
      if (logoFileInput) logoFileInput.value = "";
    }

    if (pendingCoverFile) {
      const coverRes = await uploadRestaurantImage(
        `${RESTAURANT_ACCOUNT_API}/cover-image`,
        pendingCoverFile,
      );
      latestCover = coverRes.coverImage ?? coverRes.url ?? latestCover;
      pendingCoverFile = null;
      if (coverFileInput) coverFileInput.value = "";
    }

    const payload = {
      ownerName: resolvedOwnerNameInput
        ? resolvedOwnerNameInput.value.trim() || null
        : null,
      ownerPhone: ownerPhoneInput ? ownerPhoneInput.value.trim() || null : null,
      name: restaurantNameInput ? restaurantNameInput.value.trim() : "",
      branch: branchNameInput ? branchNameInput.value.trim() : "",
      cuisine: primaryCuisineSelect ? primaryCuisineSelect.value.trim() : "",
      logo: latestLogo,
      coverImage: latestCover,
      address: fullAddressInput
        ? fullAddressInput.value.trim() || null
        : (currentProfile.address ?? null),
      phone: restaurantPhoneInput
        ? restaurantPhoneInput.value.trim() || null
        : (currentProfile.phone ?? null),
      deliveryFee:
        deliveryFeeInput && deliveryFeeInput.value !== ""
          ? Number(deliveryFeeInput.value)
          : Number(currentProfile.deliveryFee ?? 0),
      minimumOrderAmount:
        minOrderInput && minOrderInput.value !== ""
          ? Number(minOrderInput.value)
          : Number(currentProfile.minimumOrderAmount ?? 0),
      prepTime:
        prepTimeInput && prepTimeInput.value !== ""
          ? Number(prepTimeInput.value)
          : Number(currentProfile.prepTime ?? 25),
      maxDeliveryDistance:
        maxDistanceInput && maxDistanceInput.value !== ""
          ? Number(maxDistanceInput.value)
          : Number(currentProfile.maxDeliveryDistance ?? 15),
      gpsLocation: gpsInput
        ? gpsInput.value.trim() || null
        : (currentProfile.gpsLocation ?? null),
    };

    const response = await fetch(RESTAURANT_ACCOUNT_API, {
      method: "PUT",
      headers: getHeaders(true),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(
        errorBody.message || `Update failed (${response.status})`,
      );
    }

    currentProfile = await response.json();
    syncBrandMedia(currentProfile.logo, currentProfile.coverImage);

    if (navbarOwnerName && currentProfile.ownerName) {
      navbarOwnerName.textContent = currentProfile.ownerName;
    }
    if (resolvedOwnerNameInput && currentProfile.ownerName) {
      resolvedOwnerNameInput.value = currentProfile.ownerName;
    }
    if (prepTimeInput && currentProfile.prepTime != null) {
      prepTimeInput.value = currentProfile.prepTime;
    }
    if (maxDistanceInput && currentProfile.maxDeliveryDistance != null) {
      maxDistanceInput.value = currentProfile.maxDeliveryDistance;
    }
    if (typeof applyGlobalNavbarProfile === "function") {
      const displayBranch =
        currentProfile.name && currentProfile.branch
          ? `${currentProfile.name} - ${currentProfile.branch}`
          : currentProfile.branch || currentProfile.name || "";
      applyGlobalNavbarProfile(currentProfile.ownerName, displayBranch);
    }
    showToast("Changes saved successfully", "success");
  } catch (error) {
    console.error("Error saving changes:", error);
    showToast(error.message, "error");
  } finally {
    saveChangesBtn.disabled = false;
    saveChangesBtn.innerHTML = originalHTML;
  }
}

async function handleLogout() {
  const ok = await showConfirm({
    title: "Log out?",
    text: "You will need to sign in again to manage your restaurant.",
    confirm: "Log out",
    icon: "fa-solid fa-right-from-bracket",
    danger: true,
  });
  if (!ok) return;

  if (typeof logoutOwner === "function") {
    logoutOwner();
    return;
  }
  localStorage.removeItem("loqma_token");
  localStorage.removeItem("token");
  localStorage.removeItem("loqma_role");
  localStorage.removeItem("loqma_id");
  localStorage.removeItem("loqma_name");
  window.location.replace("../../auth/login.html");
}

document.addEventListener("DOMContentLoaded", () => {
  populateCuisineOptions();
  loadAccountData();

  if (logoFileInput) {
    logoFileInput.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      pendingLogoFile = file;
      if (logoPreviewImg) {
        logoPreviewImg.src = URL.createObjectURL(file);
      }
    });
  }

  if (coverFileInput) {
    coverFileInput.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      pendingCoverFile = file;
      if (coverPreviewImg) {
        coverPreviewImg.src = URL.createObjectURL(file);
      }
    });
  }

  if (logoInput) {
    logoInput.addEventListener("input", () =>
      syncBrandMedia(logoInput.value, coverImageInput?.value),
    );
  }

  if (coverImageInput) {
    coverImageInput.addEventListener("input", () =>
      syncBrandMedia(logoInput?.value, coverImageInput.value),
    );
  }

  if (saveChangesBtn) {
    saveChangesBtn.addEventListener("click", saveAccountData);
  }
  if (logoutBtn) {
    logoutBtn.addEventListener("click", handleLogout);
  }
});
