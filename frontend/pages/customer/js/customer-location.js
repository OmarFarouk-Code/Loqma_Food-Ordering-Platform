(() => {
  const BASE = typeof API_BASE_URL !== "undefined" ? API_BASE_URL : "http://localhost:8080";
  let cachedPromise = null;

  function parseGps(gpsLocation) {
    if (!gpsLocation || typeof gpsLocation !== "string") return null;
    const parts = gpsLocation.split(",").map(Number);
    if (parts.length !== 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return null;
    return { lat: parts[0], lng: parts[1] };
  }

  function extractDefaultCoords(addresses) {
    if (!Array.isArray(addresses) || !addresses.length) return null;
    const def = addresses.find((a) => a.isDefault) || addresses[0];
    return parseGps(def?.gpsLocation);
  }

  async function fetchDefaultCoords() {
    const token =
      typeof Auth !== "undefined" && Auth.getToken
        ? Auth.getToken()
        : localStorage.getItem("loqma_token");
    if (!token) return null;

    try {
      const res = await fetch(`${BASE}/api/customer/addresses`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return null;
      const addresses = await res.json();
      return extractDefaultCoords(addresses);
    } catch {
      return null;
    }
  }

  function getCoords() {
    if (!cachedPromise) {
      cachedPromise = fetchDefaultCoords();
    }
    return cachedPromise;
  }

  window.addEventListener("loqma:addresses-changed", (event) => {
    const addresses = event.detail?.addresses;
    cachedPromise = Promise.resolve(extractDefaultCoords(addresses));
  });

  window.LoqmaCustomerLocation = { getCoords };
})();
