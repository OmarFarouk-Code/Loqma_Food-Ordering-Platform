// Loqma – Promotions page (Points / Coupons / Today's Deals)
//
// Depends on: ../../assets/js/config.js (API_BASE_URL), ../../assets/js/api.js (api.get),
//             Bootstrap bundle (tabs + toast).
//
// ─── API CONTRACT (change paths here only) ────────────────────────────────────
// GET /api/customer/rewards
//     -> { balance: int, egpValue: double,
//          redemptionOptions?: [{ points:int, icon?:string, description:string }],
//          earnRule?: string }            (maps RewardAccount; options/rule are optional)
// GET /api/customer/rewards/transactions?page=0&size=10
//     -> PagedResponse<{ id, type: EARNED|REDEEMED|EXPIRED|ADJUSTMENT,
//                        pointsChange:int, orderNumber, restaurantName, date }>
//                                         (maps RewardTransaction, newest first)
// GET /api/customer/coupons
//     -> [{ id, name, code, discountAmount, minimumOrderAmount, expiryDate }]
//        or PagedResponse of the same. Server returns only active, non-expired coupons.
// GET /api/customer/deals?page=0&size=10
//     -> PagedResponse<{ menuItemId, restaurantId, restaurantName, name, photo,
//                        originalPrice, discountedPrice?, discountPercent? }>
//        (menu items where discountPercent > 0 and isAvailable)
// GET /api/auth/me        -> { name, email, role, status }   (header name, optional)
// GET /api/carts/{id}/receipt                                  (header cart badge, optional)

const PROMO = {
  endpoints: {
    rewards: "/api/customer/rewards",
    transactions: "/api/customer/rewards/transactions",
    coupons: "/api/customer/coupons",
    deals: "/api/customer/deals",
    me: "/api/auth/me",
    cartReceipt: (cartId) => `/api/carts/${encodeURIComponent(cartId)}/receipt`,
  },
  pageSize: 10,
  restaurantPage: "restaurant.html", // opened as ?id=<restaurantId>
  // Used when the rewards response doesn't send them.
  defaultEarnRule: "Earn 1 point for every EGP 10 you spend. Redeem at checkout.",
  defaultRedemptionOptions: [
    { points: 100, icon: "payments", description: "EGP 10 discount at checkout" },
    { points: 150, icon: "two_wheeler", description: "Free delivery on any order" },
  ],
};

const state = {
  loaded: { points: false, coupons: false, deals: false },
  historyPage: 0,
  dealsPage: 0,
};

const moneyFmt = new Intl.NumberFormat("en-EG", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const money = (n) => `EGP ${moneyFmt.format(Number(n) || 0)}`;

/* ───────────────────────────── helpers ───────────────────────────── */

// Tiny DOM builder. Text always goes in via textContent, so API data can't inject HTML.
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key === "dataset") Object.assign(node.dataset, value);
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

const icon = (name, cls = "") => el("span", { class: `material-symbols-outlined ${cls}`.trim(), "aria-hidden": "true", text: name });

function setText(id, value) {
  const node = document.getElementById(id);
  if (node) node.textContent = value;
}

function stateBox(iconName, message, retry) {
  return el(
    "div",
    { class: "state-box" },
    icon(iconName),
    el("p", { class: "mb-2", text: message }),
    retry && el("button", { type: "button", class: "btn btn-soft rounded-pill px-3", onclick: retry, text: "Try again" }),
  );
}

function skeletons(count, height) {
  return Array.from({ length: count }, () => el("div", { class: "skeleton w-100", style: `height:${height}px`, "aria-hidden": "true" }));
}

// Accepts an array or a PagedResponse ({ items: [] })
const toItems = (data) => (Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : []);

function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return `Today, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
  }
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

/* ───────────────────────────── points ───────────────────────────── */

async function loadPoints() {
  const options = document.getElementById("redeem-options");
  try {
    const rewards = await api.get(PROMO.endpoints.rewards);
    setText("points-balance", moneyFmt.format(rewards.balance ?? 0));
    setText("points-egp-value", `Worth ${money(rewards.egpValue)}`);
    setText("points-earn-rule", rewards.earnRule || PROMO.defaultEarnRule);
    renderRedeemOptions(rewards.redemptionOptions?.length ? rewards.redemptionOptions : PROMO.defaultRedemptionOptions);
    state.loaded.points = true;
  } catch (err) {
    console.error("[Loqma] rewards failed:", err);
    setText("points-balance", "—");
    setText("points-egp-value", "We couldn't load your balance.");
    options.replaceChildren();
  }
  loadHistory({ append: false });
}

function renderRedeemOptions(list) {
  const row = document.getElementById("redeem-options");
  row.replaceChildren(
    ...list.map((opt) =>
      el(
        "div",
        { class: "col-12 col-md-6" },
        el(
          "div",
          { class: "card promo-card h-100" },
          el(
            "div",
            { class: "card-body p-3 d-flex align-items-start gap-3" },
            el("span", { class: "icon-circle mt-1" }, icon(opt.icon || "redeem")),
            el(
              "div",
              { class: "d-flex flex-column" },
              el("span", { class: "fw-bold", text: `${moneyFmt.format(opt.points)} points` }),
              el("span", { class: "small text-muted-loqma", text: opt.description }),
            ),
          ),
        ),
      ),
    ),
  );
}

async function loadHistory({ append }) {
  const list = document.getElementById("points-history");
  const moreBtn = document.getElementById("history-load-more");
  if (!append) {
    state.historyPage = 0;
    list.replaceChildren(el("li", { class: "list-group-item p-3" }, ...skeletons(3, 44)));
  }
  moreBtn.disabled = true;

  try {
    const data = await api.get(`${PROMO.endpoints.transactions}?page=${state.historyPage}&size=${PROMO.pageSize}`);
    const items = toItems(data);
    if (!append) list.replaceChildren();

    if (!append && items.length === 0) {
      list.append(el("li", { class: "list-group-item" }, stateBox("history", "No points activity yet. Order something to start earning.")));
    } else {
      items.forEach((tx) => list.append(historyRow(tx)));
    }
    moreBtn.classList.toggle("d-none", !data?.hasNext);
    if (data?.hasNext) state.historyPage += 1;
  } catch (err) {
    console.error("[Loqma] history failed:", err);
    if (!append)
      list.replaceChildren(
        el(
          "li",
          { class: "list-group-item" },
          stateBox("error", "We couldn't load your points history.", () => loadHistory({ append: false })),
        ),
      );
  } finally {
    moreBtn.disabled = false;
  }
}

function historyTitle(tx) {
  const order = tx.orderNumber ? `Order #${tx.orderNumber.replace(/^#/, "")}` : "";
  switch (tx.type) {
    case "REDEEMED":
      return ["Redeemed at Checkout", order].filter(Boolean).join(" · ");
    case "EXPIRED":
      return "Points expired";
    case "ADJUSTMENT":
      return "Points adjustment";
    default:
      return [order, tx.restaurantName].filter(Boolean).join(" · ") || "Points earned";
  }
}

function historyRow(tx) {
  const change = Number(tx.pointsChange) || 0;
  const positive = change > 0;
  return el(
    "li",
    { class: "list-group-item history-row d-flex align-items-center justify-content-between gap-3" },
    el(
      "div",
      { class: "min-w-0 overflow-hidden" },
      el("div", { class: "fw-medium text-truncate", text: historyTitle(tx) }),
      el("div", { class: "small text-muted-loqma", text: formatDate(tx.date) }),
    ),
    el("span", { class: positive ? "points-earned" : "points-spent", text: `${positive ? "+" : "−"}${Math.abs(change)} pts` }),
  );
}

/* ───────────────────────────── coupons ───────────────────────────── */

async function loadCoupons() {
  const list = document.getElementById("coupons-list");
  list.replaceChildren(...skeletons(3, 80));
  setText("coupons-count", "—");
  try {
    const items = toItems(await api.get(PROMO.endpoints.coupons));
    list.replaceChildren();
    setText("coupons-count", `${items.length} available`);
    if (items.length === 0) {
      list.append(stateBox("local_activity", "No coupons available right now. Check back soon."));
    } else {
      items.forEach((c) => list.append(couponCard(c)));
    }
    state.loaded.coupons = true;
  } catch (err) {
    console.error("[Loqma] coupons failed:", err);
    setText("coupons-count", "");
    list.replaceChildren(stateBox("error", "We couldn't load your coupons.", loadCoupons));
  }
}

function couponCard(c) {
  const min = Number(c.minimumOrderAmount) || 0;
  return el(
    "div",
    { class: "card promo-card" },
    el(
      "div",
      { class: "card-body p-3 d-flex align-items-center justify-content-between gap-3" },
      el(
        "div",
        { class: "d-flex align-items-center gap-3 min-w-0" },
        el("span", { class: "coupon-icon" }, icon("percent")),
        el(
          "div",
          { class: "min-w-0" },
          el(
            "div",
            { class: "d-flex flex-wrap align-items-center gap-2 mb-1" },
            el("span", { class: "coupon-code", text: c.code }),
            el("span", { class: "badge-soft-red", text: `${money(c.discountAmount)} off` }),
          ),
          el("span", { class: "small text-muted-loqma", text: min > 0 ? `Minimum order ${money(min)}` : "No minimum order" }),
        ),
      ),
      copyButton(c.code),
    ),
  );
}

function copyButton(code) {
  const btn = el(
    "button",
    { type: "button", class: "btn btn-soft rounded-pill px-3 flex-shrink-0", "aria-label": `Copy code ${code}` },
    icon("content_copy"),
    el("span", { text: "Copy code" }),
  );
  btn.addEventListener("click", async () => {
    const ok = await copyText(code);
    showToast(ok ? `${code} copied` : `Couldn't copy. Code: ${code}`);
    if (!ok) return;
    const original = [...btn.childNodes];
    btn.classList.add("is-copied");
    btn.replaceChildren(icon("check"), el("span", { text: "Copied" }));
    setTimeout(() => {
      btn.classList.remove("is-copied");
      btn.replaceChildren(...original);
    }, 2000);
  });
  return btn;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for http:// pages or restricted clipboard
    const ta = el("textarea", { style: "position:fixed;opacity:0", "aria-hidden": "true" });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

function showToast(message) {
  setText("copy-toast-text", message);
  bootstrap.Toast.getOrCreateInstance(document.getElementById("copy-toast"), { delay: 2000 }).show();
}

/* ───────────────────────────── deals ───────────────────────────── */

async function loadDeals({ append }) {
  const list = document.getElementById("deals-list");
  const moreBtn = document.getElementById("deals-load-more");
  if (!append) {
    state.dealsPage = 0;
    list.replaceChildren(...skeletons(3, 120));
  }
  moreBtn.disabled = true;

  try {
    const data = await api.get(`${PROMO.endpoints.deals}?page=${state.dealsPage}&size=${PROMO.pageSize}`);
    const items = toItems(data);
    if (!append) list.replaceChildren();

    if (!append && items.length === 0) {
      list.append(stateBox("percent", "No deals today. New discounts land every day at 11:00 AM."));
    } else {
      items.forEach((d) => list.append(dealCard(d)));
    }
    moreBtn.classList.toggle("d-none", !data?.hasNext);
    if (data?.hasNext) state.dealsPage += 1;
    state.loaded.deals = true;
  } catch (err) {
    console.error("[Loqma] deals failed:", err);
    if (!append) list.replaceChildren(stateBox("error", "We couldn't load today's deals.", () => loadDeals({ append: false })));
  } finally {
    moreBtn.disabled = false;
  }
}

function dealPrices(d) {
  const original = Number(d.originalPrice ?? d.price);
  let discounted = d.discountedPrice != null ? Number(d.discountedPrice) : NaN;
  if (Number.isNaN(discounted) && d.discountPercent > 0) {
    discounted = Math.round(original * (1 - d.discountPercent / 100) * 100) / 100;
  }
  return { original, discounted };
}

function dealCard(d) {
  const { original, discounted } = dealPrices(d);
  const hasDiscount = !Number.isNaN(discounted) && discounted < original;
  const href = d.restaurantId ? `${PROMO.restaurantPage}?id=${encodeURIComponent(d.restaurantId)}` : "restaurant-list.html";

  const image = d.photo
    ? el("img", { class: "deal-img", src: d.photo, alt: d.name || "", loading: "lazy" })
    : el("div", { class: "deal-img d-flex align-items-center justify-content-center" }, icon("restaurant"));

  return el(
    "div",
    { class: "card promo-card promo-card--shadow deal-card" },
    el(
      "div",
      { class: "card-body p-3 d-flex align-items-center justify-content-between gap-3" },
      el(
        "div",
        { class: "d-flex align-items-center gap-3 min-w-0" },
        image,
        el(
          "div",
          { class: "min-w-0" },
          el("span", { class: "badge-soft-gray d-inline-block mb-1", text: "Valid today" }),
          el("h3", { class: "section-title text-truncate mb-0", text: d.name }),
          el("div", { class: "small text-muted-loqma text-truncate mb-1", text: d.restaurantName || "" }),
          el(
            "div",
            { class: "d-flex align-items-baseline gap-2" },
            el("span", { class: "deal-price", text: money(hasDiscount ? discounted : original) }),
            hasDiscount && el("span", { class: "deal-old-price", text: money(original) }),
          ),
        ),
      ),
      el("a", { class: "btn btn-soft rounded-pill px-3 flex-shrink-0", href }, el("span", { text: "View menu" }), icon("arrow_forward")),
    ),
  );
}

/* ───────────────────────────── header (optional extras) ───────────────────────────── */

async function loadHeader() {
  // Render nav user area (login/logout chip)
  if (typeof Auth !== "undefined") {
    Auth.renderPromoHeaderUserArea({
      loginUrl:    "../../../pages/auth/login.html",
      registerUrl: "../../../pages/auth/register.html",
    });
  }

  if (localStorage.getItem("loqma_token")) {
    try {
      const me = await api.get(PROMO.endpoints.me);
      if (me?.name) {
        setText("user-name", me.name);
        // Also keep name in storage for other pages
        localStorage.setItem("loqma_name", me.name);
      }
    } catch {
      /* not logged in or token expired: keep what Auth rendered */
    }
  }
  const cartId = localStorage.getItem("cartId");
  if (cartId) {
    try {
      const cart = await api.get(PROMO.endpoints.cartReceipt(cartId));
      const count = (cart.items || []).reduce((n, i) => n + (Number(i.quantity) || 0), 0);
      const badge = document.getElementById("cart-badge");
      badge.textContent = count;
      badge.classList.toggle("d-none", count === 0);
    } catch {
      /* leave badge hidden */
    }
  }
}

/* ───────────────────────────── init ───────────────────────────── */

/** Renders a full-page "login to see promotions" empty state over the tab content */
function renderGuestWall() {
  const container = document.querySelector(".promo-container");
  if (!container) return;

  // Hide the real tabs content
  const tabs    = container.querySelector("#promo-tabs");
  const content = container.querySelector(".tab-content");
  if (tabs)    tabs.style.display    = "none";
  if (content) content.style.display = "none";

  const wall = document.createElement("div");
  wall.style.cssText = "text-align:center;padding:64px 24px;";
  wall.innerHTML = `
    <span class="material-symbols-outlined" style="font-size:64px;color:#dc2626;display:block;margin-bottom:16px;">confirmation_number</span>
    <h2 style="font-weight:700;margin-bottom:8px;">Log in to see your promotions</h2>
    <p style="color:#6b7280;margin-bottom:32px;max-width:380px;margin-left:auto;margin-right:auto;">
      Sign in to view your reward points, available coupons, and today's exclusive deals.
    </p>
    <div style="display:flex;flex-direction:column;gap:12px;max-width:280px;margin:0 auto;">
      <a href="../../../pages/auth/login.html"
         style="background:#dc2626;color:#fff;border-radius:10px;padding:13px;font-weight:600;text-decoration:none;display:block;">
        Log in
      </a>
      <a href="../../../pages/auth/register.html"
         style="background:#fff;color:#dc2626;border:2px solid #dc2626;border-radius:10px;padding:11px;font-weight:600;text-decoration:none;display:block;">
        Create account
      </a>
    </div>`;
  container.appendChild(wall);
}

document.addEventListener("DOMContentLoaded", () => {
  setText("footer-year", new Date().getFullYear());
  loadHeader();

  // If not logged in → show guest wall and stop
  const token = localStorage.getItem("loqma_token");
  if (!token) {
    renderGuestWall();
    return;
  }

  // Tabs load their data the first time they are opened
  document.getElementById("tab-coupons").addEventListener("shown.bs.tab", () => {
    if (!state.loaded.coupons) loadCoupons();
  });
  document.getElementById("tab-deals").addEventListener("shown.bs.tab", () => {
    if (!state.loaded.deals) loadDeals({ append: false });
  });

  document.getElementById("history-load-more").addEventListener("click", () => loadHistory({ append: true }));
  document.getElementById("deals-load-more").addEventListener("click", () => loadDeals({ append: true }));

  // Deep link: promotions.html#coupons or #deals opens that tab
  const hash = location.hash.replace("#", "");
  if (["coupons", "deals"].includes(hash)) {
    bootstrap.Tab.getOrCreateInstance(document.getElementById(`tab-${hash}`)).show();
  }

  loadPoints();
});
