(function (global, doc) {
  "use strict";

  var Data = global.AllInOneData;
  if (!Data || !Array.isArray(Data.PRODUCTS)) {
    throw new Error("AllInOneData catalog failed to load.");
  }

  var STORAGE_KEY = "allinone_engg_cart_v1";
  var PRODUCTS_STORAGE_KEY = "allinone_engg_products_v10";
  var OWNER_SESSION_KEY = "allinone_engg_owner_v1";
  var ENQUIRY_COMPLETED_KEY = "allinone_engg_enquiry_done_v1";
  // FNV-1a hash of owner passcode ("allinone2026").
  var OWNER_PASSCODE_HASH = "c090ea8f";
  var PRODUCT_MAP = Object.create(null);

  function cloneDefaultProducts() {
    return JSON.parse(JSON.stringify(Data.PRODUCTS));
  }

  function loadProductsFromStorage() {
    try {
      var raw = global.localStorage.getItem(PRODUCTS_STORAGE_KEY);
      if (!raw) return cloneDefaultProducts();
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return cloneDefaultProducts();
      return parsed;
    } catch (e) {
      return cloneDefaultProducts();
    }
  }

  var PRODUCTS = loadProductsFromStorage();

  function rebuildProductMap() {
    PRODUCT_MAP = Object.create(null);
    PRODUCTS.forEach(function (item) {
      PRODUCT_MAP[item.id] = item;
    });
  }

  function saveProductsToStorage() {
    try {
      global.localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(PRODUCTS));
      return true;
    } catch (e) {
      showToast("Storage full — use Export data.js or smaller images.");
      return false;
    }
  }

  rebuildProductMap();

  // =========================================================
  // Application State
  // =========================================================
  var state = {
    typeFilter: "All",
    categoryFilter: "All",
    sortBy: "featured",
    searchQuery: "",
    cart: loadCartFromStorage(), // [{ id, qty }]
    activeProductId: null,
    isCartOpen: false,
    isCheckoutOpen: false,
    isAdminOpen: false,
    isOwnerAuthOpen: false,
    isEnquiryOpen: false,
    pendingCartAction: null,
    adminDraftImage: "",
    adminRowUploadId: null,
    editingProductId: null,
    processingTimer: null
  };

  // =========================================================
  // DOM References
  // =========================================================
  var dom = {
    brandHomeBtn: doc.getElementById("brandHomeBtn"),
    searchForm: doc.getElementById("searchForm"),
    searchInput: doc.getElementById("searchInput"),
    clearSearchBtn: doc.getElementById("clearSearchBtn"),
    quickFilterBar: doc.getElementById("quickFilterBar"),
    heroBrowseProjectsBtn: doc.getElementById("heroBrowseProjectsBtn"),
    heroBrowseKitsBtn: doc.getElementById("heroBrowseKitsBtn"),
    catalogSection: doc.getElementById("catalogSection"),

    typeTabs: doc.getElementById("typeTabs"),
    countAll: doc.getElementById("countAll"),
    countMiniProjects: doc.getElementById("countMiniProjects"),
    countMajorProjects: doc.getElementById("countMajorProjects"),
    countDiyKits: doc.getElementById("countDiyKits"),
    countComponents: doc.getElementById("countComponents"),

    resultsSummary: doc.getElementById("resultsSummary"),
    sortSelect: doc.getElementById("sortSelect"),
    categoryPills: doc.getElementById("categoryPills"),
    toolbarResetBtn: doc.getElementById("toolbarResetBtn"),
    activeFilterStrip: doc.getElementById("activeFilterStrip"),
    activeFilterText: doc.getElementById("activeFilterText"),
    inlineResetBtn: doc.getElementById("inlineResetBtn"),

    productGrid: doc.getElementById("productGrid"),
    emptyState: doc.getElementById("emptyState"),
    emptyStateHint: doc.getElementById("emptyStateHint"),
    emptyResetBtn: doc.getElementById("emptyResetBtn"),

    backdrop: doc.getElementById("backdrop"),

    productModal: doc.getElementById("productModal"),
    closeProductModalBtn: doc.getElementById("closeProductModalBtn"),
    modalTypeBadge: doc.getElementById("modalTypeBadge"),
    modalCategory: doc.getElementById("modalCategory"),
    productModalBody: doc.getElementById("productModalBody"),

    openCartBtn: doc.getElementById("openCartBtn"),
    headerCartBadge: doc.getElementById("headerCartBadge"),
    cartDrawer: doc.getElementById("cartDrawer"),
    closeCartBtn: doc.getElementById("closeCartBtn"),
    drawerItemCount: doc.getElementById("drawerItemCount"),
    shippingBanner: doc.getElementById("shippingBanner"),
    cartItemsContainer: doc.getElementById("cartItemsContainer"),
    cartDrawerFooter: doc.getElementById("cartDrawerFooter"),
    cartSubtotal: doc.getElementById("cartSubtotal"),
    cartShipping: doc.getElementById("cartShipping"),
    cartTotal: doc.getElementById("cartTotal"),
    proceedCheckoutBtn: doc.getElementById("proceedCheckoutBtn"),

    checkoutModal: doc.getElementById("checkoutModal"),
    closeCheckoutModalBtn: doc.getElementById("closeCheckoutModalBtn"),
    checkoutSubtitle: doc.getElementById("checkoutSubtitle"),
    checkoutForm: doc.getElementById("checkoutForm"),
    checkoutSummaryItems: doc.getElementById("checkoutSummaryItems"),
    checkoutSubtotal: doc.getElementById("checkoutSubtotal"),
    checkoutShipping: doc.getElementById("checkoutShipping"),
    checkoutTotal: doc.getElementById("checkoutTotal"),
    placeOrderBtn: doc.getElementById("placeOrderBtn"),
    checkoutProcessing: doc.getElementById("checkoutProcessing"),
    checkoutReceipt: doc.getElementById("checkoutReceipt"),

    custName: doc.getElementById("custName"),
    custPhone: doc.getElementById("custPhone"),
    custPincode: doc.getElementById("custPincode"),
    custAddress: doc.getElementById("custAddress"),
    errCustName: doc.getElementById("errCustName"),
    errCustPhone: doc.getElementById("errCustPhone"),
    errCustPincode: doc.getElementById("errCustPincode"),
    errCustAddress: doc.getElementById("errCustAddress"),
    errPaymentMethod: doc.getElementById("errPaymentMethod"),

    openAdminBtn: doc.getElementById("openAdminBtn"),
    adminModal: doc.getElementById("adminModal"),
    closeAdminModalBtn: doc.getElementById("closeAdminModalBtn"),
    adminAddForm: doc.getElementById("adminAddForm"),
    adminFormTitle: doc.getElementById("adminFormTitle"),
    adminFormSubmitBtn: doc.getElementById("adminFormSubmitBtn"),
    adminCancelEditBtn: doc.getElementById("adminCancelEditBtn"),
    admName: doc.getElementById("admName"),
    admType: doc.getElementById("admType"),
    admCategory: doc.getElementById("admCategory"),
    admPrice: doc.getElementById("admPrice"),
    admMrp: doc.getElementById("admMrp"),
    admBadge: doc.getElementById("admBadge"),
    admDesc: doc.getElementById("admDesc"),
    admTags: doc.getElementById("admTags"),
    admStock: doc.getElementById("admStock"),
    admBom: doc.getElementById("admBom"),
    admImageFile: doc.getElementById("admImageFile"),
    admImageUrl: doc.getElementById("admImageUrl"),
    admImagePreview: doc.getElementById("admImagePreview"),
    admClearImageBtn: doc.getElementById("admClearImageBtn"),
    errAdmName: doc.getElementById("errAdmName"),
    errAdmPrice: doc.getElementById("errAdmPrice"),
    errAdmDesc: doc.getElementById("errAdmDesc"),
    adminTotalCount: doc.getElementById("adminTotalCount"),
    adminFilterInput: doc.getElementById("adminFilterInput"),
    adminItemsList: doc.getElementById("adminItemsList"),
    adminRowFileInput: doc.getElementById("adminRowFileInput"),
    adminResetDefaultsBtn: doc.getElementById("adminResetDefaultsBtn"),
    adminExportDataBtn: doc.getElementById("adminExportDataBtn"),
    adminLockBtn: doc.getElementById("adminLockBtn"),

    ownerAuthModal: doc.getElementById("ownerAuthModal"),
    closeOwnerAuthBtn: doc.getElementById("closeOwnerAuthBtn"),
    ownerAuthForm: doc.getElementById("ownerAuthForm"),
    ownerPasscodeInput: doc.getElementById("ownerPasscodeInput"),
    errOwnerPasscode: doc.getElementById("errOwnerPasscode"),

    openEnquiryBtn: doc.getElementById("openEnquiryBtn"),
    heroEnquiryBtn: doc.getElementById("heroEnquiryBtn"),
    enquiryModal: doc.getElementById("enquiryModal"),
    closeEnquiryModalBtn: doc.getElementById("closeEnquiryModalBtn"),
    enquiryForm: doc.getElementById("enquiryForm"),
    enqName: doc.getElementById("enqName"),
    enqEmail: doc.getElementById("enqEmail"),
    enqWhatsapp: doc.getElementById("enqWhatsapp"),
    enqPlace: doc.getElementById("enqPlace"),
    enqProduct: doc.getElementById("enqProduct"),
    enqMessage: doc.getElementById("enqMessage"),
    errEnqName: doc.getElementById("errEnqName"),
    errEnqEmail: doc.getElementById("errEnqEmail"),
    errEnqWhatsapp: doc.getElementById("errEnqWhatsapp"),
    errEnqPlace: doc.getElementById("errEnqPlace"),
    enquirySubmitError: doc.getElementById("enquirySubmitError"),
    submitEnquiryBtn: doc.getElementById("submitEnquiryBtn"),
    enquirySuccessView: doc.getElementById("enquirySuccessView"),
    enquirySuccessText: doc.getElementById("enquirySuccessText"),
    enquiryWaFollowupLink: doc.getElementById("enquiryWaFollowupLink"),
    enquiryDoneBtn: doc.getElementById("enquiryDoneBtn"),

    toastContainer: doc.getElementById("toastContainer")
  };

  // =========================================================
  // Pure Utility Helpers
  // =========================================================
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatINR(amount) {
    return "₹" + Number(amount || 0).toLocaleString("en-IN");
  }

  function discountPercent(price, mrp) {
    if (!mrp || mrp <= price) return 0;
    return Math.round(((mrp - price) / mrp) * 100);
  }

  function loadCartFromStorage() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(function (entry) {
        return entry && PRODUCT_MAP[entry.id] && Number(entry.qty) > 0;
      }).map(function (entry) {
        return { id: entry.id, qty: Math.min(99, Math.floor(Number(entry.qty))) };
      });
    } catch (e) {
      return [];
    }
  }

  function saveCartToStorage() {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.cart));
    } catch (e) {
      // Ignore storage quota / private mode restrictions cleanly
    }
  }

  function calculateCartTotals() {
    var itemCount = 0;
    var subtotal = 0;
    var detailedItems = [];

    state.cart.forEach(function (entry) {
      var product = PRODUCT_MAP[entry.id];
      if (!product) return;
      var qty = entry.qty;
      var lineTotal = product.price * qty;
      itemCount += qty;
      subtotal += lineTotal;
      detailedItems.push({
        product: product,
        qty: qty,
        lineTotal: lineTotal
      });
    });

    var shipping = 0;
    if (itemCount > 0 && subtotal < Data.FREE_SHIPPING_THRESHOLD) {
      shipping = Data.STANDARD_SHIPPING_FEE;
    }

    return {
      itemCount: itemCount,
      subtotal: subtotal,
      shipping: shipping,
      total: subtotal + shipping,
      items: detailedItems
    };
  }

  function getCartQty(productId) {
    for (var i = 0; i < state.cart.length; i++) {
      if (state.cart[i].id === productId) return state.cart[i].qty;
    }
    return 0;
  }

  // =========================================================
  // Crisp Inline SVG Hardware Illustrations
  // =========================================================
  function getProductSvg(iconType) {
    var svgs = {
      arduino: '<svg viewBox="0 0 80 80" width="76" height="76" fill="none"><rect x="12" y="18" width="56" height="44" rx="5" fill="#00979D" stroke="#0B4F54" stroke-width="2.5"/><rect x="8" y="29" width="10" height="12" rx="1.5" fill="#CBD5E1" stroke="#475569" stroke-width="1.5"/><rect x="30" y="30" width="20" height="20" rx="2" fill="#1E293B"/><circle cx="56" cy="26" r="3" fill="#FFE500"/><path d="M24 14v4M32 14v4M40 14v4M48 14v4M56 14v4M24 62v4M32 62v4M40 62v4M48 62v4M56 62v4" stroke="#F59E0B" stroke-width="2.5" stroke-linecap="round"/><text x="40" y="43" text-anchor="middle" fill="#FFFFFF" font-size="8" font-weight="bold" font-family="sans-serif">UNO</text></svg>',
      iot: '<svg viewBox="0 0 80 80" width="76" height="76" fill="none"><rect x="20" y="16" width="40" height="50" rx="4" fill="#1E293B" stroke="#0F172A" stroke-width="2.5"/><rect x="28" y="22" width="24" height="16" rx="2" fill="#94A3B8"/><path d="M31 12c5-4 13-4 18 0M35 8c3-2.5 7-2.5 10 0" stroke="#2874F0" stroke-width="2.5" stroke-linecap="round"/><circle cx="32" cy="52" r="3" fill="#22C55E"/><circle cx="48" cy="52" r="3" fill="#EF4444"/><path d="M15 26h5M15 34h5M15 42h5M15 50h5M60 26h5M60 34h5M60 42h5M60 50h5" stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round"/></svg>',
      robot: '<svg viewBox="0 0 80 80" width="76" height="76" fill="none"><rect x="18" y="22" width="44" height="32" rx="6" fill="#2874F0" stroke="#173D8B" stroke-width="2.5"/><circle cx="30" cy="36" r="6" fill="#FFFFFF" stroke="#172337" stroke-width="2"/><circle cx="50" cy="36" r="6" fill="#FFFFFF" stroke="#172337" stroke-width="2"/><circle cx="30" cy="36" r="2.2" fill="#172337"/><circle cx="50" cy="36" r="2.2" fill="#172337"/><rect x="10" y="48" width="12" height="16" rx="3" fill="#334155"/><rect x="58" y="48" width="12" height="16" rx="3" fill="#334155"/><path d="M40 12v10" stroke="#FB641B" stroke-width="3" stroke-linecap="round"/><circle cx="40" cy="11" r="3.5" fill="#FFE500" stroke="#FB641B" stroke-width="2"/></svg>',
      sensor: '<svg viewBox="0 0 80 80" width="76" height="76" fill="none"><rect x="12" y="24" width="56" height="30" rx="4" fill="#1D4ED8" stroke="#1E3A8A" stroke-width="2.5"/><circle cx="27" cy="39" r="10" fill="#E2E8F0" stroke="#475569" stroke-width="2"/><circle cx="27" cy="39" r="5" fill="#334155"/><circle cx="53" cy="39" r="10" fill="#E2E8F0" stroke="#475569" stroke-width="2"/><circle cx="53" cy="39" r="5" fill="#334155"/><path d="M32 54v10M37 54v10M43 54v10M48 54v10" stroke="#F59E0B" stroke-width="2.4" stroke-linecap="round"/></svg>',
      plant: '<svg viewBox="0 0 80 80" width="76" height="76" fill="none"><path d="M24 44h32l-4 22H28L24 44z" fill="#EA580C" stroke="#9A3412" stroke-width="2.5"/><rect x="21" y="38" width="38" height="7" rx="2" fill="#FB923C" stroke="#9A3412" stroke-width="2"/><path d="M40 38V20" stroke="#16A34A" stroke-width="3" stroke-linecap="round"/><path d="M40 27c-9-10-18-6-16 2 3 6 12 4 16-2z" fill="#22C55E" stroke="#15803D" stroke-width="1.8"/><path d="M40 23c9-10 18-6 16 2-3 6-12 4-16-2z" fill="#4ADE80" stroke="#15803D" stroke-width="1.8"/><circle cx="62" cy="20" r="5" fill="#38BDF8"/><path d="M62 14c3 4 5 6 5 9a5 5 0 1 1-10 0c0-3 2-5 5-9z" fill="#0284C7"/></svg>',
      relay: '<svg viewBox="0 0 80 80" width="76" height="76" fill="none"><rect x="12" y="18" width="56" height="44" rx="4" fill="#166534" stroke="#14532D" stroke-width="2.5"/><rect x="18" y="24" width="19" height="22" rx="2" fill="#2563EB" stroke="#1E40AF" stroke-width="1.8"/><rect x="43" y="24" width="19" height="22" rx="2" fill="#2563EB" stroke="#1E40AF" stroke-width="1.8"/><rect x="20" y="51" width="40" height="7" rx="1.5" fill="#22C55E"/><circle cx="28" cy="54.5" r="2" fill="#FEF08A"/><circle cx="40" cy="54.5" r="2" fill="#FEF08A"/><circle cx="52" cy="54.5" r="2" fill="#FEF08A"/></svg>',
      light: '<svg viewBox="0 0 80 80" width="76" height="76" fill="none"><circle cx="40" cy="33" r="15" fill="#FEF08A" stroke="#CA8A04" stroke-width="2.5"/><rect x="33" y="48" width="14" height="10" rx="2" fill="#64748B"/><rect x="35" y="58" width="10" height="5" rx="2" fill="#334155"/><path d="M40 10v5M21 18l4 4M59 18l-4 4M14 34h5M61 34h5" stroke="#F59E0B" stroke-width="2.5" stroke-linecap="round"/></svg>',
      lock: '<svg viewBox="0 0 80 80" width="76" height="76" fill="none"><path d="M27 36v-9a13 13 0 0 1 26 0v9" stroke="#334155" stroke-width="4.5" stroke-linecap="round"/><rect x="20" y="34" width="40" height="30" rx="5" fill="#2874F0" stroke="#173D8B" stroke-width="2.5"/><circle cx="40" cy="47" r="4.5" fill="#FFE500"/><path d="M40 51v6" stroke="#FFE500" stroke-width="3" stroke-linecap="round"/></svg>',
      meter: '<svg viewBox="0 0 80 80" width="76" height="76" fill="none"><rect x="12" y="18" width="56" height="44" rx="4" fill="#0F172A" stroke="#334155" stroke-width="2.5"/><rect x="18" y="24" width="44" height="24" rx="2" fill="#0EA5E9"/><path d="M22 40l8-8 7 5 9-10 10 9" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="26" cy="55" r="2.5" fill="#22C55E"/><circle cx="36" cy="55" r="2.5" fill="#FACC15"/><rect x="46" y="53" width="14" height="4" rx="1.5" fill="#94A3B8"/></svg>',
      bin: '<svg viewBox="0 0 80 80" width="76" height="76" fill="none"><path d="M22 28h36l-4 38H26L22 28z" fill="#64748B" stroke="#334155" stroke-width="2.5"/><path d="M18 22l42-6" stroke="#2874F0" stroke-width="5" stroke-linecap="round"/><circle cx="40" cy="46" r="8" fill="#E2E8F0"/><path d="M36 46h8M40 42v8" stroke="#16A34A" stroke-width="2.5" stroke-linecap="round"/></svg>',
      power: '<svg viewBox="0 0 80 80" width="76" height="76" fill="none"><rect x="16" y="20" width="48" height="42" rx="5" fill="#F8FAFC" stroke="#334155" stroke-width="2.5"/><path d="M43 27L31 43h9l-3 12 12-16h-9l3-12z" fill="#F59E0B" stroke="#B45309" stroke-width="1.8" stroke-linejoin="round"/></svg>'
    };
    return svgs[iconType] || svgs.arduino;
  }

  function getProductVisualHtml(product, wrapWithSvgBox) {
    if (product && product.image) {
      return (
        '<img class="product-photo" src="' +
        escapeHtml(product.image) +
        '" alt="' +
        escapeHtml(product.name) +
        '" loading="lazy" data-fallback-icon="' +
        escapeHtml(product.iconType || "arduino") +
        '" />'
      );
    }
    var svg = getProductSvg(product ? product.iconType : "arduino");
    return wrapWithSvgBox ? '<div class="card-svg-art">' + svg + "</div>" : svg;
  }

  // =========================================================
  // Filtering & Sorting
  // =========================================================
  function getFilteredProducts() {
    var query = state.searchQuery.trim().toLowerCase();

    var list = PRODUCTS.filter(function (p) {
      if (state.typeFilter !== "All" && p.type !== state.typeFilter) {
        return false;
      }
      if (state.categoryFilter !== "All" && p.category !== state.categoryFilter) {
        return false;
      }
      if (query) {
        var haystack = [
          p.name,
          p.type,
          p.category,
          p.shortDesc,
          p.tags.join(" "),
          p.bom.join(" ")
        ].join(" ").toLowerCase();
        if (haystack.indexOf(query) === -1) {
          return false;
        }
      }
      return true;
    });

    if (state.sortBy === "name-asc") {
      list = list.slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
    } else if (state.sortBy === "name-desc") {
      list = list.slice().sort(function (a, b) { return b.name.localeCompare(a.name); });
    }

    return list;
  }

  function updateTabCounts() {
    var miniCount = 0;
    var majorCount = 0;
    var kitCount = 0;
    var cmpCount = 0;
    PRODUCTS.forEach(function (p) {
      if (p.type === "Mini Projects") miniCount++;
      else if (p.type === "Major Projects") majorCount++;
      else if (p.type === "DIY Kits") kitCount++;
      else if (p.type === "Components") cmpCount++;
    });
    dom.countAll.textContent = String(PRODUCTS.length);
    dom.countMiniProjects.textContent = String(miniCount);
    if (dom.countMajorProjects) dom.countMajorProjects.textContent = String(majorCount);
    dom.countDiyKits.textContent = String(kitCount);
    dom.countComponents.textContent = String(cmpCount);
  }

  // =========================================================
  // Render Catalog Grid & Active Controls
  // =========================================================
  function renderCatalog() {
    var filtered = getFilteredProducts();
    var hasActiveFilters =
      state.typeFilter !== "All" ||
      state.categoryFilter !== "All" ||
      state.searchQuery.trim() !== "" ||
      state.sortBy !== "featured";

    // Sync type tabs
    var tabs = dom.typeTabs.querySelectorAll(".type-tab");
    Array.prototype.forEach.call(tabs, function (tab) {
      var active = tab.getAttribute("data-type") === state.typeFilter;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });

    // Sync category pills
    var pills = dom.categoryPills.querySelectorAll(".cat-pill");
    Array.prototype.forEach.call(pills, function (pill) {
      var active = pill.getAttribute("data-category") === state.categoryFilter;
      pill.classList.toggle("active", active);
    });

    // Sync quick-filter top bar
    if (dom.quickFilterBar) {
      var qfLinks = dom.quickFilterBar.querySelectorAll(".quick-filter-link");
      Array.prototype.forEach.call(qfLinks, function (btn) {
        var qt = btn.getAttribute("data-quick-type");
        var qc = btn.getAttribute("data-quick-cat");
        var active = qt === state.typeFilter && qc === state.categoryFilter;
        btn.classList.toggle("active", active);
      });
    }

    // Sync reset visibility & active filter strip
    dom.toolbarResetBtn.hidden = !hasActiveFilters;
    if (dom.clearSearchBtn) dom.clearSearchBtn.hidden = state.searchQuery.trim() === "";

    if (state.typeFilter !== "All" || state.categoryFilter !== "All" || state.searchQuery.trim() !== "") {
      var parts = [];
      if (state.typeFilter !== "All") parts.push("Type: " + state.typeFilter);
      if (state.categoryFilter !== "All") parts.push("Category: " + state.categoryFilter);
      if (state.searchQuery.trim() !== "") parts.push('Search: "' + state.searchQuery.trim() + '"');
      dom.activeFilterText.textContent = "Active filters — " + parts.join(" • ");
      dom.activeFilterStrip.hidden = false;
    } else {
      dom.activeFilterStrip.hidden = true;
    }

    dom.resultsSummary.textContent =
      "Showing " + filtered.length + " " + (filtered.length === 1 ? "item" : "items");

    if (filtered.length === 0) {
      dom.productGrid.innerHTML = "";
      dom.emptyState.hidden = false;
      dom.emptyStateHint.textContent = state.searchQuery.trim()
        ? 'No items matched "' + state.searchQuery.trim() + '" under current filters.'
        : "No items match the selected category and type filters.";
      return;
    }

    dom.emptyState.hidden = true;

    var cardsHtml = filtered.map(function (p) {
      var stockClass = p.stockStatus.indexOf("Low Stock") === 0 ? "stock-low" : "stock-in";
      var badgeClass = "badge-" + (p.badgeStyle || "project");
      var tagsHtml = p.tags.slice(0, 3).map(function (t) {
        return '<span class="tag-chip">' + escapeHtml(t) + "</span>";
      }).join("");
      var off = discountPercent(p.price, p.mrp);
      var waOrderText = encodeURIComponent(
        "Hi AllInOne Engg, I want to enquire / order: " + p.name + " (" + p.type + ") — " + formatINR(p.price) + ". Please share availability."
      );
      var waOrderUrl = "https://wa.me/" + Data.WHATSAPP_NUMBER + "?text=" + waOrderText;

      var hasPhoto = !!p.image;

      return (
        '<article class="product-card" data-product-id="' + escapeHtml(p.id) + '">' +
          '<div class="card-visual' + (hasPhoto ? " has-photo" : "") + '" data-action="view" data-id="' + escapeHtml(p.id) + '" role="button" tabindex="0" aria-label="View details for ' + escapeHtml(p.name) + '">' +
            '<span class="card-badge ' + badgeClass + '">' + escapeHtml(p.badge) + "</span>" +
            '<span class="card-type-pill">' + escapeHtml(p.type === "Mini Projects" ? "Mini Project" : p.type === "Major Projects" ? "Major Project" : p.type === "DIY Kits" ? "DIY Kit" : "Component") + "</span>" +
            getProductVisualHtml(p, true) +
          "</div>" +
          '<div class="card-body">' +
            '<div class="card-category-row">' +
              '<span class="card-category">' + escapeHtml(p.category) + "</span>" +
              '<span class="stock-pill ' + stockClass + '">' + escapeHtml(p.stockStatus) + "</span>" +
            "</div>" +
            '<h3 class="card-title" data-action="view" data-id="' + escapeHtml(p.id) + '">' + escapeHtml(p.name) + "</h3>" +
            '<p class="card-desc">' + escapeHtml(p.shortDesc) + "</p>" +
            '<div class="card-tags">' + tagsHtml + "</div>" +
            '<div class="card-price-row">' +
              '<span class="price-current">' + formatINR(p.price) + "</span>" +
              (p.mrp && p.mrp > p.price ? '<span class="price-mrp">' + formatINR(p.mrp) + "</span>" : "") +
              (off > 0 ? '<span class="price-off">' + off + "% off</span>" : "") +
            "</div>" +
            '<div class="free-delivery-tag">&#128666; Free Delivery Across India</div>' +
            '<div class="card-actions">' +
              '<button type="button" class="btn-details" data-action="view" data-id="' + escapeHtml(p.id) + '">View Details</button>' +
              '<button type="button" class="btn-enquiry-card" data-action="enquiry" data-id="' + escapeHtml(p.id) + '">Send Enquiry</button>' +
              '<a href="' + waOrderUrl + '" target="_blank" rel="noopener noreferrer" class="btn-wa-card">Order on WhatsApp</a>' +
            "</div>" +
          "</div>" +
        "</article>"
      );
    }).join("");

    dom.productGrid.innerHTML = cardsHtml;
  }

  // =========================================================
  // Cart Rendering & Actions
  // =========================================================
  function renderCart() {
    var totals = calculateCartTotals();

    if (dom.headerCartBadge) dom.headerCartBadge.textContent = String(totals.itemCount);
    dom.drawerItemCount.textContent = "(" + totals.itemCount + ")";

    // Shipping progress banner
    if (totals.itemCount === 0) {
      dom.shippingBanner.classList.remove("free");
      dom.shippingBanner.innerHTML =
        "Add engineering projects or components worth <strong>" +
        formatINR(Data.FREE_SHIPPING_THRESHOLD) +
        "+</strong> for FREE delivery!";
    } else if (totals.subtotal >= Data.FREE_SHIPPING_THRESHOLD) {
      dom.shippingBanner.classList.add("free");
      dom.shippingBanner.innerHTML =
        "✓ Congrats! Your order qualifies for <strong>FREE Delivery</strong>." +
        '<div class="shipping-bar-track"><div class="shipping-bar-fill" style="width:100%"></div></div>';
    } else {
      var remaining = Data.FREE_SHIPPING_THRESHOLD - totals.subtotal;
      var pct = Math.min(100, Math.round((totals.subtotal / Data.FREE_SHIPPING_THRESHOLD) * 100));
      dom.shippingBanner.classList.remove("free");
      dom.shippingBanner.innerHTML =
        "Add <strong>" + formatINR(remaining) + "</strong> more to unlock <strong>FREE Delivery</strong> (save ₹" + Data.STANDARD_SHIPPING_FEE + ")." +
        '<div class="shipping-bar-track"><div class="shipping-bar-fill" style="width:' + pct + '%"></div></div>';
    }

    if (totals.itemCount === 0) {
      dom.cartDrawerFooter.hidden = true;
      dom.cartItemsContainer.innerHTML =
        '<div class="cart-empty">' +
          '<svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true">' +
            '<circle cx="32" cy="32" r="28" fill="#EEF4FF"/>' +
            '<path d="M18 22h5l3 18h18l4-13H24" stroke="#2874F0" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<circle cx="29" cy="46" r="2.5" fill="#2874F0"/>' +
            '<circle cx="42" cy="46" r="2.5" fill="#2874F0"/>' +
          "</svg>" +
          "<h3>Your cart is empty</h3>" +
          "<p>Add ready-made mini projects, DIY kits, or components to get started.</p>" +
          '<button type="button" class="btn-primary" data-cart-action="browse">Browse Catalog</button>' +
        "</div>";
      return;
    }

    dom.cartDrawerFooter.hidden = false;
    dom.cartSubtotal.textContent = formatINR(totals.subtotal);
    dom.cartShipping.innerHTML =
      totals.shipping === 0
        ? '<span class="free-text">FREE</span>'
        : formatINR(totals.shipping);
    dom.cartTotal.textContent = formatINR(totals.total);

    dom.cartItemsContainer.innerHTML = totals.items.map(function (entry) {
      var p = entry.product;
      return (
        '<div class="cart-item-row" data-cart-id="' + escapeHtml(p.id) + '">' +
          '<div class="cart-item-thumb">' + getProductVisualHtml(p, false) + "</div>" +
          "<div>" +
            '<div class="cart-item-top">' +
              '<p class="cart-item-title">' + escapeHtml(p.name) + "</p>" +
              '<button type="button" class="cart-remove-btn" data-cart-action="remove" data-id="' + escapeHtml(p.id) + '" aria-label="Remove ' + escapeHtml(p.name) + '">Remove</button>' +
            "</div>" +
            '<div class="cart-item-meta">' + escapeHtml(p.type) + " &bull; " + formatINR(p.price) + " each</div>" +
            '<div class="cart-item-bottom">' +
              '<div class="qty-stepper">' +
                '<button type="button" class="qty-btn" data-cart-action="dec" data-id="' + escapeHtml(p.id) + '" aria-label="Decrease quantity">&minus;</button>' +
                '<span class="qty-val">' + entry.qty + "</span>" +
                '<button type="button" class="qty-btn" data-cart-action="inc" data-id="' + escapeHtml(p.id) + '" aria-label="Increase quantity">+</button>' +
              "</div>" +
              '<span class="cart-line-price">' + formatINR(entry.lineTotal) + "</span>" +
            "</div>" +
          "</div>" +
        "</div>"
      );
    }).join("");
  }

  function hasCompletedEnquiry() {
    try {
      return global.localStorage.getItem(ENQUIRY_COMPLETED_KEY) === "1";
    } catch (e) {
      return false;
    }
  }

  function markEnquiryCompleted() {
    try {
      global.localStorage.setItem(ENQUIRY_COMPLETED_KEY, "1");
    } catch (e) {}
  }

  function addToCart(productId, qty, skipEnquiryGate) {
    var product = PRODUCT_MAP[productId];
    if (!product) return false;
    if (product.type === "Major Projects") {
      openEnquiryModal(product.name, false);
      showToast("Major Projects are enquiry-only.");
      return false;
    }
    var addQty = qty || 1;

    if (!skipEnquiryGate && !hasCompletedEnquiry()) {
      state.pendingCartAction = {
        id: productId,
        qty: addQty,
        openCheckout: false
      };
      openEnquiryModal(product.name, true);
      showToast("Please fill your enquiry details before adding to cart.");
      return false;
    }

    var found = false;

    for (var i = 0; i < state.cart.length; i++) {
      if (state.cart[i].id === productId) {
        state.cart[i].qty = Math.min(99, state.cart[i].qty + addQty);
        found = true;
        break;
      }
    }
    if (!found) {
      state.cart.push({ id: productId, qty: addQty });
    }

    saveCartToStorage();
    renderCart();
    renderCatalog();
    showToast('Added "' + product.name + '" to cart');
    return true;
  }

  function updateCartItemQty(productId, delta) {
    for (var i = 0; i < state.cart.length; i++) {
      if (state.cart[i].id === productId) {
        var nextQty = state.cart[i].qty + delta;
        if (nextQty <= 0) {
          state.cart.splice(i, 1);
        } else {
          state.cart[i].qty = Math.min(99, nextQty);
        }
        break;
      }
    }
    saveCartToStorage();
    renderCart();
    renderCatalog();
  }

  function removeFromCart(productId) {
    state.cart = state.cart.filter(function (entry) {
      return entry.id !== productId;
    });
    saveCartToStorage();
    renderCart();
    renderCatalog();
  }

  // =========================================================
  // Product Details Modal
  // =========================================================
  function openProductModal(productId) {
    var p = PRODUCT_MAP[productId];
    if (!p) return;

    state.activeProductId = productId;
    closeOverlays(true);

    dom.modalTypeBadge.textContent = p.type;
    dom.modalCategory.textContent = p.category;

    var off = discountPercent(p.price, p.mrp);
    var inCartQty = getCartQty(p.id);
    var stockClass = p.stockStatus.indexOf("Low Stock") === 0 ? "stock-low" : "stock-in";

    var bomHtml = p.bom.map(function (item) {
      return "<li>" + escapeHtml(item) + "</li>";
    }).join("");

    var specsHtml = Object.keys(p.specs).map(function (key) {
      return "<tr><th>" + escapeHtml(key) + "</th><td>" + escapeHtml(p.specs[key]) + "</td></tr>";
    }).join("");

    var tagsHtml = p.tags.map(function (t) {
      return '<span class="tag-chip">' + escapeHtml(t) + "</span>";
    }).join("");

    var waQuestion = encodeURIComponent(
      "Hi AllInOne Engg, I want to enquire / order: " + p.name + " (" + p.type + ") — " + formatINR(p.price) + ". Please share delivery details."
    );

    dom.productModalBody.innerHTML =
      '<div class="detail-grid">' +
        '<div class="detail-visual">' +
          getProductVisualHtml(p, true) +
          '<span class="stock-pill ' + stockClass + '">' + escapeHtml(p.stockStatus) + "</span>" +
          '<div class="card-tags" style="justify-content:center;margin-bottom:0">' + tagsHtml + "</div>" +
        "</div>" +
        '<div class="detail-info">' +
          '<h3 id="modalTitle">' + escapeHtml(p.name) + "</h3>" +
          '<p class="detail-desc">' + escapeHtml(p.shortDesc) + "</p>" +
          '<div class="detail-price-box">' +
            '<span class="price-current">' + formatINR(p.price) + "</span>" +
            (p.mrp && p.mrp > p.price ? '<span class="price-mrp">' + formatINR(p.mrp) + "</span>" : "") +
            (off > 0 ? '<span class="price-off">' + off + "% off</span>" : "") +
            '<span class="free-delivery-tag detail-free-delivery">&#128666; Free Delivery Across India</span>' +
          "</div>" +
          '<div class="detail-section">' +
            "<h4>Bill of Materials / Included in Package</h4>" +
            '<ul class="bom-list">' + bomHtml + "</ul>" +
          "</div>" +
          '<div class="detail-section">' +
            "<h4>Key Specifications</h4>" +
            '<table class="specs-table"><tbody>' + specsHtml + "</tbody></table>" +
          "</div>" +
          '<div class="detail-cta-bar">' +
            '<button type="button" class="btn-add-cart" id="modalEnquiryBtn" data-product-name="' + escapeHtml(p.name) + '">Send Enquiry</button>' +
            '<a class="btn-wa-card" style="padding:10px 14px;" href="https://wa.me/' + Data.WHATSAPP_NUMBER + "?text=" + waQuestion + '" target="_blank" rel="noopener noreferrer">Order on WhatsApp</a>' +
            '<a class="btn-telegram-footer" style="padding:10px 14px;" href="https://t.me/+918050667825" target="_blank" rel="noopener noreferrer">Telegram</a>' +
            '<a class="btn-details" style="display:inline-flex;align-items:center;" href="tel:+918050667825">Call 8050667825</a>' +
          "</div>" +
        "</div>" +
      "</div>";

    dom.backdrop.hidden = false;
    dom.productModal.hidden = false;
    doc.body.style.overflow = "hidden";
    dom.closeProductModalBtn.focus();
  }

  // =========================================================
  // Cart Drawer & Checkout Flow
  // =========================================================
  function openCartDrawer() {
    closeOverlays(true);
    state.isCartOpen = true;
    renderCart();
    dom.backdrop.hidden = false;
    dom.cartDrawer.hidden = false;
    doc.body.style.overflow = "hidden";
    dom.closeCartBtn.focus();
  }

  function openCheckoutModal() {
    var totals = calculateCartTotals();
    if (totals.itemCount === 0) {
      showToast("Your cart is empty. Add items before checking out.");
      return;
    }

    closeOverlays(true);
    state.isCheckoutOpen = true;

    // Reset views to Form step
    dom.checkoutForm.hidden = false;
    dom.checkoutProcessing.hidden = true;
    dom.checkoutReceipt.hidden = true;
    dom.checkoutSubtitle.textContent = "Complete your delivery and payment details";
    clearCheckoutErrors();

    // Populate summary sidebar
    dom.checkoutSummaryItems.innerHTML = totals.items.map(function (entry) {
      return (
        '<div class="summary-item-line">' +
          '<span class="summary-item-name">' + escapeHtml(entry.product.name) + ' <span class="summary-item-qty">&times; ' + entry.qty + "</span></span>" +
          "<strong>" + formatINR(entry.lineTotal) + "</strong>" +
        "</div>"
      );
    }).join("");

    dom.checkoutSubtotal.textContent = formatINR(totals.subtotal);
    dom.checkoutShipping.innerHTML =
      totals.shipping === 0
        ? '<span class="free-text">FREE</span>'
        : formatINR(totals.shipping);
    dom.checkoutTotal.textContent = formatINR(totals.total);

    dom.backdrop.hidden = false;
    dom.checkoutModal.hidden = false;
    doc.body.style.overflow = "hidden";
    dom.custName.focus();
  }

  function clearCheckoutErrors() {
    var pairs = [
      [dom.custName, dom.errCustName],
      [dom.custPhone, dom.errCustPhone],
      [dom.custPincode, dom.errCustPincode],
      [dom.custAddress, dom.errCustAddress]
    ];
    pairs.forEach(function (pair) {
      pair[0].classList.remove("invalid");
      pair[1].textContent = "";
    });
    dom.errPaymentMethod.textContent = "";
  }

  function validateCheckoutForm() {
    clearCheckoutErrors();

    var name = dom.custName.value.trim();
    var rawPhone = dom.custPhone.value.trim();
    var digitsPhone = rawPhone.replace(/\D/g, "");
    if (digitsPhone.length === 12 && digitsPhone.indexOf("91") === 0) {
      digitsPhone = digitsPhone.slice(2);
    } else if (digitsPhone.length === 11 && digitsPhone.indexOf("0") === 0) {
      digitsPhone = digitsPhone.slice(1);
    }

    var pincode = dom.custPincode.value.trim();
    var address = dom.custAddress.value.trim();
    var paymentInput = dom.checkoutForm.querySelector('input[name="paymentMethod"]:checked');
    var paymentMethod = paymentInput ? paymentInput.value : "";

    var firstInvalid = null;

    if (name.length < 2) {
      dom.custName.classList.add("invalid");
      dom.errCustName.textContent = "Please enter your full name (min 2 characters).";
      firstInvalid = firstInvalid || dom.custName;
    }

    if (!/^[6-9]\d{9}$/.test(digitsPhone)) {
      dom.custPhone.classList.add("invalid");
      dom.errCustPhone.textContent = "Enter a valid 10-digit Indian mobile number.";
      firstInvalid = firstInvalid || dom.custPhone;
    }

    if (!/^[1-9]\d{5}$/.test(pincode)) {
      dom.custPincode.classList.add("invalid");
      dom.errCustPincode.textContent = "Enter a valid 6-digit pincode.";
      firstInvalid = firstInvalid || dom.custPincode;
    }

    if (address.length < 8) {
      dom.custAddress.classList.add("invalid");
      dom.errCustAddress.textContent = "Please enter complete delivery address (min 8 characters).";
      firstInvalid = firstInvalid || dom.custAddress;
    }

    if (!paymentMethod) {
      dom.errPaymentMethod.textContent = "Please select a payment method.";
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return null;
    }

    return {
      name: name,
      phone: digitsPhone,
      pincode: pincode,
      address: address,
      paymentMethod: paymentMethod
    };
  }

  function generateOrderId() {
    var rand = Math.floor(1000 + Math.random() * 9000);
    var suffix = String(Date.now()).slice(-4);
    return "AIOE-" + suffix + "-" + rand;
  }

  function buildWhatsAppOrderUrl(order) {
    var lines = [
      "Hello AllInOne Engg, I have placed an order:",
      "*Order ID:* " + order.orderId,
      "*Name:* " + order.customer.name,
      "*Phone:* " + order.customer.phone,
      "*Address:* " + order.customer.address + " - " + order.customer.pincode,
      "*Payment Method:* " + order.customer.paymentMethod,
      "",
      "*Items:*"
    ];

    order.items.forEach(function (entry, idx) {
      lines.push(
        (idx + 1) + ". " + entry.product.name +
        " x" + entry.qty +
        " = " + formatINR(entry.lineTotal)
      );
    });

    lines.push("");
    lines.push("Subtotal: " + formatINR(order.subtotal));
    lines.push("Shipping: " + (order.shipping === 0 ? "FREE" : formatINR(order.shipping)));
    lines.push("*Total Amount:* " + formatINR(order.total));

    return "https://wa.me/" + Data.WHATSAPP_NUMBER + "?text=" + encodeURIComponent(lines.join("\n"));
  }

  function renderOrderReceipt(order) {
    var rowsHtml = order.items.map(function (entry) {
      return (
        "<tr>" +
          "<td>" + escapeHtml(entry.product.name) + "</td>" +
          "<td>" + entry.qty + "</td>" +
          "<td>" + formatINR(entry.product.price) + "</td>" +
          "<td>" + formatINR(entry.lineTotal) + "</td>" +
        "</tr>"
      );
    }).join("");

    var waOrderUrl = buildWhatsAppOrderUrl(order);
    var paymentNote =
      order.customer.paymentMethod === "Cash on Delivery"
        ? "Order Confirmed (Pay on Delivery)"
        : "Simulated Payment Successful (" + escapeHtml(order.customer.paymentMethod) + ")";

    dom.checkoutSubtitle.textContent = "Order Confirmed — Receipt #" + order.orderId;
    dom.checkoutReceipt.innerHTML =
      '<div class="receipt-header-banner">' +
        '<div class="receipt-check-icon" aria-hidden="true">&#10003;</div>' +
        "<div>" +
          "<h3>Thank you, " + escapeHtml(order.customer.name) + "!</h3>" +
          "<p>" + paymentNote + " &bull; " + escapeHtml(order.timestamp) + "</p>" +
        "</div>" +
      "</div>" +
      '<div class="receipt-meta-grid">' +
        "<div><strong>Order ID</strong>" + escapeHtml(order.orderId) + "</div>" +
        "<div><strong>Payment Method</strong>" + escapeHtml(order.customer.paymentMethod) + "</div>" +
        "<div><strong>Mobile</strong>+91 " + escapeHtml(order.customer.phone) + "</div>" +
        "<div><strong>Delivery Address</strong>" + escapeHtml(order.customer.address) + ", " + escapeHtml(order.customer.pincode) + "</div>" +
      "</div>" +
      '<table class="receipt-table">' +
        "<thead><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Total</th></tr></thead>" +
        "<tbody>" + rowsHtml + "</tbody>" +
      "</table>" +
      '<div class="price-breakdown">' +
        '<div class="price-row"><span>Subtotal</span><span>' + formatINR(order.subtotal) + "</span></div>" +
        '<div class="price-row"><span>Shipping</span><span>' + (order.shipping === 0 ? '<span class="free-text">FREE</span>' : formatINR(order.shipping)) + "</span></div>" +
        '<div class="price-row price-total"><span>Total Amount</span><span>' + formatINR(order.total) + "</span></div>" +
      "</div>" +
      '<div class="receipt-actions">' +
        '<a href="' + waOrderUrl + '" target="_blank" rel="noopener noreferrer" class="btn-wa-order">' +
          "Send Order via WhatsApp" +
        "</a>" +
        '<button type="button" class="btn-continue-shopping" id="receiptContinueBtn">Continue Shopping</button>' +
      "</div>";

    dom.checkoutProcessing.hidden = true;
    dom.checkoutReceipt.hidden = false;
  }

  function handleCheckoutSubmit(event) {
    event.preventDefault();
    var customer = validateCheckoutForm();
    if (!customer) return;

    var totals = calculateCartTotals();
    if (totals.itemCount === 0) {
      showToast("Your cart is empty.");
      return;
    }

    // Snapshot order before clearing cart
    var orderSnapshot = {
      orderId: generateOrderId(),
      timestamp: new Date().toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
      }),
      customer: customer,
      items: totals.items,
      subtotal: totals.subtotal,
      shipping: totals.shipping,
      total: totals.total
    };

    dom.checkoutForm.hidden = true;
    dom.checkoutProcessing.hidden = false;
    dom.checkoutSubtitle.textContent = "Processing payment & saving order...";

    if (state.processingTimer) {
      global.clearTimeout(state.processingTimer);
    }

    var savePromise = global.AllInOneSupabase
      ? global.AllInOneSupabase.submitOrder(orderSnapshot).then(function () {
          return { saved: true };
        }).catch(function (err) {
          console.error("Supabase order save failed:", err);
          return { saved: false };
        })
      : Promise.resolve({ saved: false });

    var delayPromise = new Promise(function (resolve) {
      state.processingTimer = global.setTimeout(function () {
        state.processingTimer = null;
        resolve();
      }, 1100);
    });

    Promise.all([savePromise, delayPromise]).then(function (results) {
      if (!state.isCheckoutOpen) return;
      var saved = results[0] && results[0].saved;

      // Clear cart on successful order submission
      state.cart = [];
      saveCartToStorage();
      renderCart();
      renderCatalog();
      dom.checkoutForm.reset();
      syncPaymentOptionCards();
      renderOrderReceipt(orderSnapshot);
      showToast(saved ? "Order saved to backend!" : "Order confirmed (offline receipt ready)");
    });
  }

  function closeOverlays(keepScrollLock) {
    if (state.processingTimer) {
      global.clearTimeout(state.processingTimer);
      state.processingTimer = null;
    }
    state.isCartOpen = false;
    state.isCheckoutOpen = false;
    state.isAdminOpen = false;
    state.isOwnerAuthOpen = false;
    state.isEnquiryOpen = false;
    dom.productModal.hidden = true;
    dom.cartDrawer.hidden = true;
    dom.checkoutModal.hidden = true;
    dom.adminModal.hidden = true;
    dom.ownerAuthModal.hidden = true;
    dom.enquiryModal.hidden = true;
    dom.backdrop.hidden = true;
    if (!keepScrollLock) {
      doc.body.style.overflow = "";
    }
  }

  // =========================================================
  // Send Enquiry Modal (Saves to Supabase Backend)
  // =========================================================
  function clearEnquiryErrors() {
    var pairs = [
      [dom.enqName, dom.errEnqName],
      [dom.enqEmail, dom.errEnqEmail],
      [dom.enqWhatsapp, dom.errEnqWhatsapp],
      [dom.enqPlace, dom.errEnqPlace]
    ];
    pairs.forEach(function (pair) {
      pair[0].classList.remove("invalid");
      pair[1].textContent = "";
    });
    dom.enquirySubmitError.hidden = true;
    dom.enquirySubmitError.textContent = "";
  }

  function openEnquiryModal(prefillProduct, forCartGate) {
    closeOverlays(true);
    state.isEnquiryOpen = true;
    clearEnquiryErrors();
    dom.enquiryForm.hidden = false;
    dom.enquirySuccessView.hidden = true;
    dom.submitEnquiryBtn.disabled = false;
    dom.submitEnquiryBtn.textContent = forCartGate
      ? (state.pendingCartAction && state.pendingCartAction.openCheckout
          ? "Save Enquiry & Proceed"
          : "Save Enquiry & Add to Cart")
      : "Submit Enquiry";
    if (!forCartGate) {
      state.pendingCartAction = null;
    }
    var subtitle = dom.enquiryModal.querySelector(".modal-subtitle");
    if (subtitle) {
      subtitle.textContent = forCartGate
        ? "Fill this quick enquiry first to add items to your cart"
        : "Share your details — our team will contact you soon";
    }
    if (prefillProduct) {
      dom.enqProduct.value = prefillProduct;
    }
    dom.backdrop.hidden = false;
    dom.enquiryModal.hidden = false;
    doc.body.style.overflow = "hidden";
    dom.enqName.focus();
  }

  function validateEnquiryForm() {
    clearEnquiryErrors();
    var fullName = dom.enqName.value.trim();
    var email = dom.enqEmail.value.trim();
    var rawWa = dom.enqWhatsapp.value.trim();
    var digitsWa = rawWa.replace(/\D/g, "");
    if (digitsWa.length === 12 && digitsWa.indexOf("91") === 0) {
      digitsWa = digitsWa.slice(2);
    } else if (digitsWa.length === 11 && digitsWa.indexOf("0") === 0) {
      digitsWa = digitsWa.slice(1);
    }
    var place = dom.enqPlace.value.trim();
    var productName = dom.enqProduct.value.trim();
    var message = dom.enqMessage.value.trim();

    var firstInvalid = null;

    if (fullName.length < 2) {
      dom.enqName.classList.add("invalid");
      dom.errEnqName.textContent = "Please enter your full name.";
      firstInvalid = firstInvalid || dom.enqName;
    }

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      dom.enqEmail.classList.add("invalid");
      dom.errEnqEmail.textContent = "Please enter a valid Gmail or email address.";
      firstInvalid = firstInvalid || dom.enqEmail;
    }

    if (!/^[6-9]\d{9}$/.test(digitsWa)) {
      dom.enqWhatsapp.classList.add("invalid");
      dom.errEnqWhatsapp.textContent = "Enter a valid 10-digit WhatsApp number.";
      firstInvalid = firstInvalid || dom.enqWhatsapp;
    }

    if (place.length < 2) {
      dom.enqPlace.classList.add("invalid");
      dom.errEnqPlace.textContent = "Please enter your place or city.";
      firstInvalid = firstInvalid || dom.enqPlace;
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return null;
    }

    return {
      fullName: fullName,
      email: email,
      whatsappNumber: digitsWa,
      place: place,
      productName: productName,
      message: message
    };
  }

  function handleEnquirySubmit(event) {
    event.preventDefault();
    var data = validateEnquiryForm();
    if (!data) return;

    if (!global.AllInOneSupabase || typeof global.AllInOneSupabase.submitEnquiry !== "function") {
      dom.enquirySubmitError.textContent = "Backend connection is not ready. Please try WhatsApp Support.";
      dom.enquirySubmitError.hidden = false;
      return;
    }

    dom.submitEnquiryBtn.disabled = true;
    dom.submitEnquiryBtn.textContent = "Saving Enquiry...";

    global.AllInOneSupabase.submitEnquiry(data)
      .then(function () {
        markEnquiryCompleted();
        var pending = state.pendingCartAction;
        state.pendingCartAction = null;

        var waLines = [
          "Hi AllInOne Engg, I just submitted an enquiry:",
          "*Name:* " + data.fullName,
          "*Email:* " + data.email,
          "*WhatsApp:* " + data.whatsappNumber,
          "*Place:* " + data.place
        ];
        if (data.productName) waLines.push("*Project/Item:* " + data.productName);
        if (data.message) waLines.push("*Note:* " + data.message);

        dom.enquiryWaFollowupLink.href =
          "https://wa.me/" + Data.WHATSAPP_NUMBER + "?text=" + encodeURIComponent(waLines.join("\n"));

        dom.enquiryForm.reset();

        if (pending && pending.id && PRODUCT_MAP[pending.id]) {
          addToCart(pending.id, pending.qty || 1, true);
          if (pending.openCheckout) {
            openCheckoutModal();
            showToast("Enquiry saved! Proceed to checkout.");
            return;
          }
          dom.enquirySuccessText.textContent =
            "Thank you, " + data.fullName + "! Your enquiry has been saved and \"" +
            PRODUCT_MAP[pending.id].name + "\" has been added to your cart.";
          dom.enquiryForm.hidden = true;
          dom.enquirySuccessView.hidden = false;
          showToast("Enquiry saved & item added to cart!");
          return;
        }

        dom.enquirySuccessText.textContent =
          "Thank you, " + data.fullName + "! Your enquiry from " + data.place + " has been saved to our database. We will reach out on WhatsApp shortly.";
        dom.enquiryForm.hidden = true;
        dom.enquirySuccessView.hidden = false;
        showToast("Enquiry saved successfully!");
      })
      .catch(function (err) {
        dom.enquirySubmitError.textContent =
          "Could not save enquiry right now: " + (err && err.message ? err.message : "Network error");
        dom.enquirySubmitError.hidden = false;
      })
      .then(function () {
        dom.submitEnquiryBtn.disabled = false;
        dom.submitEnquiryBtn.textContent = "Submit Enquiry";
      });
  }

  // =========================================================
  // Owner-Only Access Gate (Hidden from Public Shoppers)
  // =========================================================
  function hashPasscode(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h = (h ^ str.charCodeAt(i)) >>> 0;
      h = Math.imul(h, 16777619) >>> 0;
    }
    return ("00000000" + h.toString(16)).slice(-8);
  }

  function isOwnerUnlocked() {
    try {
      return global.sessionStorage.getItem(OWNER_SESSION_KEY) === "1";
    } catch (e) {
      return false;
    }
  }

  function setOwnerUnlocked(unlocked) {
    try {
      if (unlocked) {
        global.sessionStorage.setItem(OWNER_SESSION_KEY, "1");
      } else {
        global.sessionStorage.removeItem(OWNER_SESSION_KEY);
      }
    } catch (e) {}
    syncAdminButtonVisibility();
  }

  function syncAdminButtonVisibility() {
    if (dom.openAdminBtn) {
      dom.openAdminBtn.hidden = !isOwnerUnlocked();
    }
  }

  function requestOwnerManageAccess() {
    if (isOwnerUnlocked()) {
      openAdminModal();
      return;
    }
    closeOverlays(true);
    state.isOwnerAuthOpen = true;
    dom.ownerAuthForm.reset();
    dom.errOwnerPasscode.textContent = "";
    dom.ownerPasscodeInput.classList.remove("invalid");
    dom.backdrop.hidden = false;
    dom.ownerAuthModal.hidden = false;
    doc.body.style.overflow = "hidden";
    dom.ownerPasscodeInput.focus();
  }

  function handleOwnerAuthSubmit(event) {
    event.preventDefault();
    var entered = dom.ownerPasscodeInput.value;
    if (hashPasscode(entered) !== OWNER_PASSCODE_HASH) {
      dom.ownerPasscodeInput.classList.add("invalid");
      dom.errOwnerPasscode.textContent = "Incorrect owner passcode.";
      dom.ownerPasscodeInput.focus();
      return;
    }
    setOwnerUnlocked(true);
    openAdminModal();
    showToast("Owner mode unlocked");
  }

  // =========================================================
  // Catalog Admin Manager (Add / Delete / Upload Real Photos)
  // =========================================================
  function inferIconType(type, category, name) {
    var lower = (name || "").toLowerCase();
    if (lower.indexOf("plant") !== -1 || lower.indexOf("water") !== -1) return "plant";
    if (lower.indexOf("robot") !== -1 || lower.indexOf("rover") !== -1 || lower.indexOf("servo") !== -1) return "robot";
    if (lower.indexOf("esp32") !== -1 || category === "IoT & ESP32") return "iot";
    if (lower.indexOf("relay") !== -1) return "relay";
    if (lower.indexOf("lamp") !== -1 || lower.indexOf("light") !== -1) return "light";
    if (lower.indexOf("lock") !== -1 || lower.indexOf("rfid") !== -1) return "lock";
    if (category === "Power & Basics") return "power";
    if (type === "Components") return "sensor";
    return "arduino";
  }

  function compressImageFile(file, callback) {
    if (!file || !file.type || file.type.indexOf("image/") !== 0) {
      showToast("Please select a valid image file (JPG, PNG, WebP).");
      return;
    }

    var reader = new FileReader();
    reader.onload = function (ev) {
      var dataUrl = ev.target && ev.target.result;
      if (!dataUrl) return;

      var img = new Image();
      img.onload = function () {
        var maxSide = 640;
        var w = img.width || maxSide;
        var h = img.height || maxSide;
        if (w > maxSide || h > maxSide) {
          if (w >= h) {
            h = Math.round((h * maxSide) / w);
            w = maxSide;
          } else {
            w = Math.round((w * maxSide) / h);
            h = maxSide;
          }
        }
        var canvas = doc.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        var compressed = canvas.toDataURL("image/jpeg", 0.82);
        callback(compressed);
      };
      img.onerror = function () {
        showToast("Could not decode the selected image.");
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }

  function setAdminDraftImage(src) {
    state.adminDraftImage = src || "";
    if (state.adminDraftImage) {
      dom.admImagePreview.innerHTML = '<img src="' + escapeHtml(state.adminDraftImage) + '" alt="Preview" />';
      dom.admClearImageBtn.hidden = false;
    } else {
      dom.admImagePreview.innerHTML = "<span>No photo</span>";
      dom.admClearImageBtn.hidden = true;
    }
  }

  function renderAdminList() {
    var query = (dom.adminFilterInput.value || "").trim().toLowerCase();
    var filtered = PRODUCTS.filter(function (p) {
      if (!query) return true;
      return (p.name + " " + p.type + " " + p.category).toLowerCase().indexOf(query) !== -1;
    });

    dom.adminTotalCount.textContent = String(PRODUCTS.length);

    if (filtered.length === 0) {
      dom.adminItemsList.innerHTML = '<p style="font-size:0.84rem;color:var(--text-secondary);padding:12px;">No items match your filter.</p>';
      return;
    }

    dom.adminItemsList.innerHTML = filtered.map(function (p) {
      return (
        '<div class="admin-item-row" data-admin-id="' + escapeHtml(p.id) + '">' +
          '<div class="admin-item-thumb">' + getProductVisualHtml(p, false) + "</div>" +
          '<div class="admin-item-main">' +
            '<div class="admin-item-info">' +
              "<strong>" + escapeHtml(p.name) + "</strong>" +
              "<span>" + escapeHtml(p.type) + " &bull; " + escapeHtml(p.category) + "</span>" +
            "</div>" +
            '<div class="admin-price-editor">' +
              '<label class="admin-price-field">Price ₹ <input type="number" min="1" class="admin-price-input" data-price-input="price" value="' + escapeHtml(p.price) + '" /></label>' +
              '<label class="admin-price-field">MRP ₹ <input type="number" min="1" class="admin-price-input" data-price-input="mrp" value="' + escapeHtml(p.mrp || p.price) + '" /></label>' +
              '<button type="button" class="btn-mini" data-admin-action="save-price" data-id="' + escapeHtml(p.id) + '">Save Price</button>' +
            "</div>" +
            '<div class="admin-item-actions" style="justify-content:flex-start">' +
              '<button type="button" class="btn-mini" data-admin-action="edit" data-id="' + escapeHtml(p.id) + '">Edit</button>' +
              '<button type="button" class="btn-mini" data-admin-action="upload" data-id="' + escapeHtml(p.id) + '">' +
                (p.image ? "Change Photo" : "Upload Photo") +
              "</button>" +
              (p.image ? '<button type="button" class="btn-mini" data-admin-action="clear-photo" data-id="' + escapeHtml(p.id) + '">Remove Photo</button>' : "") +
              '<button type="button" class="btn-mini btn-mini-danger" data-admin-action="delete" data-id="' + escapeHtml(p.id) + '">Delete</button>' +
            "</div>" +
          "</div>" +
        "</div>"
      );
    }).join("");
  }

  function openAdminModal() {
    if (!isOwnerUnlocked()) {
      requestOwnerManageAccess();
      return;
    }
    closeOverlays(true);
    state.isAdminOpen = true;
    renderAdminList();
    dom.backdrop.hidden = false;
    dom.adminModal.hidden = false;
    doc.body.style.overflow = "hidden";
    dom.admName.focus();
  }

  function refreshStoreUI() {
    rebuildProductMap();
    // Remove deleted products from cart safely
    state.cart = state.cart.filter(function (entry) {
      return !!PRODUCT_MAP[entry.id];
    });
    saveCartToStorage();
    updateTabCounts();
    renderCatalog();
    renderCart();
    if (state.isAdminOpen) {
      renderAdminList();
    }
  }

  function handleAdminAddSubmit(event) {
    event.preventDefault();
    dom.errAdmName.textContent = "";
    dom.errAdmPrice.textContent = "";
    dom.errAdmDesc.textContent = "";

    var name = dom.admName.value.trim();
    var price = Math.round(Number(dom.admPrice.value));
    var mrpRaw = Math.round(Number(dom.admMrp.value));
    var desc = dom.admDesc.value.trim();

    if (name.length < 2) {
      dom.errAdmName.textContent = "Enter a product name.";
      dom.admName.focus();
      return;
    }
    if (!price || price < 1) {
      dom.errAdmPrice.textContent = "Enter a valid price in ₹.";
      dom.admPrice.focus();
      return;
    }
    if (desc.length < 6) {
      dom.errAdmDesc.textContent = "Enter a short description.";
      dom.admDesc.focus();
      return;
    }

    var type = dom.admType.value;
    var category = dom.admCategory.value;
    var badge = dom.admBadge.value.trim() || "New Build";
    var stockStatus = dom.admStock.value.trim() || "In Stock";
    var tags = dom.admTags.value
      .split(",")
      .map(function (t) { return t.trim(); })
      .filter(Boolean);
    if (tags.length === 0) tags = [category, type];

    var bom = dom.admBom.value
      .split(/\r?\n/)
      .map(function (line) { return line.trim(); })
      .filter(Boolean);
    if (bom.length === 0) bom = ["Tested Hardware Unit", "Wiring & Code Documentation"];

    var badgeStyle = type === "DIY Kits" ? "kit" : type === "Components" ? "component" : type === "Major Projects" ? "major" : "project";
    var finalImage = state.adminDraftImage || dom.admImageUrl.value.trim() || "";

    if (state.editingProductId && PRODUCT_MAP[state.editingProductId]) {
      var existing = PRODUCT_MAP[state.editingProductId];
      existing.type = type;
      existing.category = category;
      existing.name = name;
      existing.shortDesc = desc;
      existing.price = price;
      existing.mrp = mrpRaw > price ? mrpRaw : Math.round(price * 1.25);
      existing.badge = badge;
      existing.badgeStyle = badgeStyle;
      existing.stockStatus = stockStatus;
      existing.tags = tags;
      existing.bom = bom;
      existing.image = finalImage;
      saveProductsToStorage();
      refreshStoreUI();
      exitAdminEditMode();
      showToast('Updated "' + existing.name + '"');
      return;
    }

    var newProduct = {
      id: "custom-" + Date.now(),
      type: type,
      category: category,
      name: name,
      shortDesc: desc,
      price: price,
      mrp: mrpRaw > price ? mrpRaw : Math.round(price * 1.25),
      badge: badge,
      badgeStyle: badgeStyle,
      stockStatus: stockStatus,
      stockCount: 10,
      iconType: inferIconType(type, category, name),
      image: finalImage,
      tags: tags,
      bom: bom,
      specs: {
        "Category": category,
        "Catalog Type": type,
        "Availability": stockStatus
      }
    };

    PRODUCTS.unshift(newProduct);
    saveProductsToStorage();
    refreshStoreUI();

    dom.adminAddForm.reset();
    dom.admBadge.value = "New Build";
    dom.admStock.value = "In Stock";
    setAdminDraftImage("");
    showToast('Added "' + newProduct.name + '" to store');
  }

  function startAdminEdit(productId) {
    var p = PRODUCT_MAP[productId];
    if (!p) return;
    state.editingProductId = p.id;
    dom.adminFormTitle.textContent = "Edit Item: " + p.name;
    dom.adminFormSubmitBtn.textContent = "Save Changes";
    dom.adminCancelEditBtn.hidden = false;

    dom.admName.value = p.name || "";
    dom.admType.value = p.type || "Mini Projects";
    dom.admCategory.value = p.category || "IoT & ESP32";
    dom.admPrice.value = p.price || "";
    dom.admMrp.value = p.mrp || "";
    dom.admBadge.value = p.badge || "";
    dom.admDesc.value = p.shortDesc || "";
    dom.admTags.value = Array.isArray(p.tags) ? p.tags.join(", ") : "";
    dom.admStock.value = p.stockStatus || "In Stock";
    dom.admBom.value = Array.isArray(p.bom) ? p.bom.join("\n") : "";
    dom.admImageFile.value = "";
    dom.admImageUrl.value = (p.image && p.image.indexOf("data:") !== 0) ? p.image : "";
    setAdminDraftImage(p.image || "");
    dom.admName.focus();
  }

  function exitAdminEditMode() {
    state.editingProductId = null;
    dom.adminFormTitle.textContent = "Add New Project / Kit / Component";
    dom.adminFormSubmitBtn.textContent = "Add Item to Store";
    dom.adminCancelEditBtn.hidden = true;
    dom.adminAddForm.reset();
    dom.admBadge.value = "New Build";
    dom.admStock.value = "In Stock";
    dom.admImageFile.value = "";
    dom.admImageUrl.value = "";
    setAdminDraftImage("");
  }

  function exportUpdatedDataJs() {
    var content =
      "(function (global) {\n" +
      '  "use strict";\n\n' +
      "  var WHATSAPP_NUMBER = " + JSON.stringify(Data.WHATSAPP_NUMBER) + ";\n\n" +
      "  var PRODUCTS = " + JSON.stringify(PRODUCTS, null, 2).replace(/\n/g, "\n  ") + ";\n\n" +
      "  global.AllInOneData = {\n" +
      "    WHATSAPP_NUMBER: WHATSAPP_NUMBER,\n" +
      "    FREE_SHIPPING_THRESHOLD: " + Data.FREE_SHIPPING_THRESHOLD + ",\n" +
      "    STANDARD_SHIPPING_FEE: " + Data.STANDARD_SHIPPING_FEE + ",\n" +
      "    PRODUCTS: PRODUCTS\n" +
      "  };\n" +
      "})(window);\n";

    var blob = new Blob([content], { type: "application/javascript;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = doc.createElement("a");
    a.href = url;
    a.download = "data.js";
    doc.body.appendChild(a);
    a.click();
    doc.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Exported data.js — place it in js/data.js to publish permanently.");
  }

  // =========================================================
  // Toast & Filter Reset Helpers
  // =========================================================
  function showToast(message) {
    var toast = doc.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);

    global.setTimeout(function () {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 2200);
  }

  function resetAllFilters() {
    state.typeFilter = "All";
    state.categoryFilter = "All";
    state.sortBy = "featured";
    state.searchQuery = "";
    if (dom.searchInput) dom.searchInput.value = "";
    dom.sortSelect.value = "featured";
    renderCatalog();
  }

  function syncPaymentOptionCards() {
    var labels = dom.checkoutForm.querySelectorAll(".payment-option");
    Array.prototype.forEach.call(labels, function (label) {
      var radio = label.querySelector('input[type="radio"]');
      label.classList.toggle("selected", !!(radio && radio.checked));
    });
  }

  // =========================================================
  // Event Wiring
  // =========================================================
  function bindEvents() {
    // Brand Logo resets filters & scrolls top
    if (dom.brandHomeBtn) {
      dom.brandHomeBtn.addEventListener("click", function () {
        resetAllFilters();
        global.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    // Search instant filtering
    if (dom.searchInput) {
      dom.searchInput.addEventListener("input", function () {
        state.searchQuery = dom.searchInput.value;
        renderCatalog();
      });
    }

    if (dom.searchForm) {
      dom.searchForm.addEventListener("submit", function (e) {
        e.preventDefault();
        state.searchQuery = dom.searchInput ? dom.searchInput.value : "";
        renderCatalog();
        dom.catalogSection.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }

    if (dom.clearSearchBtn) {
      dom.clearSearchBtn.addEventListener("click", function () {
        state.searchQuery = "";
        if (dom.searchInput) {
          dom.searchInput.value = "";
          dom.searchInput.focus();
        }
        renderCatalog();
      });
    }

    // Quick-Filter Header Bar
    if (dom.quickFilterBar) {
      dom.quickFilterBar.addEventListener("click", function (e) {
        var btn = e.target.closest(".quick-filter-link");
        if (!btn) return;
        state.typeFilter = btn.getAttribute("data-quick-type") || "All";
        state.categoryFilter = btn.getAttribute("data-quick-cat") || "All";
        renderCatalog();
        dom.catalogSection.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }

    // Hero CTA buttons
    dom.heroBrowseProjectsBtn.addEventListener("click", function () {
      state.typeFilter = "Mini Projects";
      state.categoryFilter = "All";
      renderCatalog();
      dom.catalogSection.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    dom.heroBrowseKitsBtn.addEventListener("click", function () {
      state.typeFilter = "DIY Kits";
      state.categoryFilter = "All";
      renderCatalog();
      dom.catalogSection.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // Type Tabs
    dom.typeTabs.addEventListener("click", function (e) {
      var tab = e.target.closest(".type-tab");
      if (!tab) return;
      state.typeFilter = tab.getAttribute("data-type") || "All";
      renderCatalog();
    });

    // Category Pills
    dom.categoryPills.addEventListener("click", function (e) {
      var pill = e.target.closest(".cat-pill");
      if (!pill) return;
      state.categoryFilter = pill.getAttribute("data-category") || "All";
      renderCatalog();
    });

    // Sort Select
    dom.sortSelect.addEventListener("change", function () {
      state.sortBy = dom.sortSelect.value;
      renderCatalog();
    });

    // Reset Filter Buttons
    dom.toolbarResetBtn.addEventListener("click", resetAllFilters);
    dom.inlineResetBtn.addEventListener("click", resetAllFilters);
    dom.emptyResetBtn.addEventListener("click", resetAllFilters);

    // Footer Quick Catalog Links
    doc.addEventListener("click", function (e) {
      var footerBtn = e.target.closest("[data-footer-type]");
      if (!footerBtn) return;
      state.typeFilter = footerBtn.getAttribute("data-footer-type") || "All";
      state.categoryFilter = "All";
      renderCatalog();
      dom.catalogSection.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // Product Grid Actions (Delegation)
    dom.productGrid.addEventListener("click", function (e) {
      var target = e.target.closest("[data-action]");
      if (!target) return;
      var action = target.getAttribute("data-action");
      var id = target.getAttribute("data-id");
      if (action === "view") {
        openProductModal(id);
      } else if (action === "enquiry") {
        var prod = PRODUCT_MAP[id];
        openEnquiryModal(prod ? prod.name : "");
      } else if (action === "add") {
        addToCart(id, 1);
      }
    });

    dom.productGrid.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var target = e.target.closest('.card-visual[data-action="view"]');
      if (!target) return;
      e.preventDefault();
      openProductModal(target.getAttribute("data-id"));
    });

    // Product Modal Actions
    dom.productModalBody.addEventListener("click", function (e) {
      var addBtn = e.target.closest("#modalAddToCartBtn");
      if (addBtn) {
        var pid = addBtn.getAttribute("data-id");
        if (addToCart(pid, 1)) {
          var updatedQty = getCartQty(pid);
          addBtn.textContent = "Add Another (" + updatedQty + " in cart)";
        }
        return;
      }
      var buyBtn = e.target.closest("#modalBuyNowBtn");
      if (buyBtn) {
        var buyId = buyBtn.getAttribute("data-id");
        if (!hasCompletedEnquiry()) {
          state.pendingCartAction = {
            id: buyId,
            qty: 1,
            openCheckout: true
          };
          var buyProd = PRODUCT_MAP[buyId];
          openEnquiryModal(buyProd ? buyProd.name : "", true);
          showToast("Please fill your enquiry details first.");
          return;
        }
        if (getCartQty(buyId) === 0) {
          addToCart(buyId, 1, true);
        }
        openCheckoutModal();
        return;
      }
      var enqBtn = e.target.closest("#modalEnquiryBtn");
      if (enqBtn) {
        openEnquiryModal(enqBtn.getAttribute("data-product-name") || "");
      }
    });

    // Send Enquiry Modal Controls
    if (dom.openEnquiryBtn) dom.openEnquiryBtn.addEventListener("click", function () { openEnquiryModal(""); });
    if (dom.heroEnquiryBtn) dom.heroEnquiryBtn.addEventListener("click", function () { openEnquiryModal(""); });
    dom.closeEnquiryModalBtn.addEventListener("click", function () { closeOverlays(false); });
    dom.enquiryDoneBtn.addEventListener("click", function () { closeOverlays(false); });
    dom.enquiryForm.addEventListener("submit", handleEnquirySubmit);

    // Cart Open / Close & Drawer Controls
    if (dom.openCartBtn) dom.openCartBtn.addEventListener("click", openCartDrawer);
    dom.closeCartBtn.addEventListener("click", function () { closeOverlays(false); });
    dom.closeProductModalBtn.addEventListener("click", function () { closeOverlays(false); });
    dom.closeCheckoutModalBtn.addEventListener("click", function () { closeOverlays(false); });
    dom.backdrop.addEventListener("click", function () { closeOverlays(false); });

    // Catalog Admin Manager Controls (opened via Ctrl+Shift+M only)
    if (dom.openAdminBtn) {
      dom.openAdminBtn.addEventListener("click", openAdminModal);
    }
    dom.closeAdminModalBtn.addEventListener("click", function () { closeOverlays(false); });
    dom.adminAddForm.addEventListener("submit", handleAdminAddSubmit);

    dom.admImageFile.addEventListener("change", function () {
      var file = dom.admImageFile.files && dom.admImageFile.files[0];
      if (!file) return;
      compressImageFile(file, function (compressed) {
        dom.admImageUrl.value = "";
        setAdminDraftImage(compressed);
      });
    });

    dom.admImageUrl.addEventListener("input", function () {
      var val = dom.admImageUrl.value.trim();
      setAdminDraftImage(val);
    });

    dom.admClearImageBtn.addEventListener("click", function () {
      dom.admImageFile.value = "";
      dom.admImageUrl.value = "";
      setAdminDraftImage("");
    });

    dom.adminFilterInput.addEventListener("input", renderAdminList);
    if (dom.adminCancelEditBtn) {
      dom.adminCancelEditBtn.addEventListener("click", exitAdminEditMode);
    }

    dom.adminItemsList.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-admin-action]");
      if (!btn) return;
      var action = btn.getAttribute("data-admin-action");
      var id = btn.getAttribute("data-id");

      if (action === "save-price") {
        var row = btn.closest(".admin-item-row");
        var targetProd = PRODUCT_MAP[id];
        if (!row || !targetProd) return;
        var priceInput = row.querySelector('[data-price-input="price"]');
        var mrpInput = row.querySelector('[data-price-input="mrp"]');
        var newPrice = Math.round(Number(priceInput && priceInput.value));
        var newMrp = Math.round(Number(mrpInput && mrpInput.value));
        if (!newPrice || newPrice < 1) {
          showToast("Enter a valid selling price in ₹.");
          return;
        }
        targetProd.price = newPrice;
        targetProd.mrp = newMrp >= newPrice ? newMrp : newPrice;
        saveProductsToStorage();
        refreshStoreUI();
        showToast('Updated price for "' + targetProd.name + '" to ' + formatINR(newPrice));
      } else if (action === "edit") {
        startAdminEdit(id);
      } else if (action === "upload") {
        state.adminRowUploadId = id;
        dom.adminRowFileInput.value = "";
        dom.adminRowFileInput.click();
      } else if (action === "clear-photo") {
        if (PRODUCT_MAP[id]) {
          PRODUCT_MAP[id].image = "";
          saveProductsToStorage();
          refreshStoreUI();
          showToast("Removed custom photo");
        }
      } else if (action === "delete") {
        var target = PRODUCT_MAP[id];
        if (!target) return;
        PRODUCTS = PRODUCTS.filter(function (p) { return p.id !== id; });
        if (state.editingProductId === id) exitAdminEditMode();
        saveProductsToStorage();
        refreshStoreUI();
        showToast('Deleted "' + target.name + '"');
      }
    });

    dom.adminRowFileInput.addEventListener("change", function () {
      var file = dom.adminRowFileInput.files && dom.adminRowFileInput.files[0];
      var targetId = state.adminRowUploadId;
      if (!file || !targetId || !PRODUCT_MAP[targetId]) return;
      compressImageFile(file, function (compressed) {
        PRODUCT_MAP[targetId].image = compressed;
        saveProductsToStorage();
        refreshStoreUI();
        showToast('Updated photo for "' + PRODUCT_MAP[targetId].name + '"');
      });
    });

    dom.adminResetDefaultsBtn.addEventListener("click", function () {
      PRODUCTS = cloneDefaultProducts();
      try {
        global.localStorage.removeItem(PRODUCTS_STORAGE_KEY);
      } catch (e) {}
      refreshStoreUI();
      showToast("Restored default 97 products");
    });

    dom.adminExportDataBtn.addEventListener("click", exportUpdatedDataJs);
    dom.adminLockBtn.addEventListener("click", function () {
      setOwnerUnlocked(false);
      closeOverlays(false);
      showToast("Catalog Manager locked and hidden");
    });

    dom.closeOwnerAuthBtn.addEventListener("click", function () { closeOverlays(false); });
    dom.ownerAuthForm.addEventListener("submit", handleOwnerAuthSubmit);

    // Graceful SVG fallback if a relative image path does not exist
    doc.addEventListener("error", function (e) {
      var img = e.target;
      if (!img || img.tagName !== "IMG" || !img.classList.contains("product-photo")) return;
      var iconType = img.getAttribute("data-fallback-icon") || "arduino";
      var parent = img.parentElement;
      if (parent && parent.classList.contains("card-visual")) {
        parent.classList.remove("has-photo");
      }
      var holder = doc.createElement("div");
      holder.className = "card-svg-art";
      holder.innerHTML = getProductSvg(iconType);
      img.replaceWith(holder);
    }, true);

    dom.cartItemsContainer.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-cart-action]");
      if (!btn) return;
      var action = btn.getAttribute("data-cart-action");
      var id = btn.getAttribute("data-id");
      if (action === "inc") updateCartItemQty(id, 1);
      else if (action === "dec") updateCartItemQty(id, -1);
      else if (action === "remove") removeFromCart(id);
      else if (action === "browse") closeOverlays(false);
    });

    dom.proceedCheckoutBtn.addEventListener("click", openCheckoutModal);

    // Checkout Form & Payment Selection
    dom.checkoutForm.addEventListener("change", function (e) {
      if (e.target && e.target.name === "paymentMethod") {
        syncPaymentOptionCards();
      }
    });
    dom.checkoutForm.addEventListener("submit", handleCheckoutSubmit);

    // Receipt Continue Shopping
    dom.checkoutReceipt.addEventListener("click", function (e) {
      if (e.target && e.target.id === "receiptContinueBtn") {
        closeOverlays(false);
      }
    });

    // Global Escape Key & Owner Shortcut (Ctrl+Shift+M)
    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeOverlays(false);
        return;
      }
      if (e.ctrlKey && e.shiftKey && e.key && e.key.toLowerCase() === "m") {
        e.preventDefault();
        requestOwnerManageAccess();
      }
    });
  }

  // =========================================================
  // Initialize
  // =========================================================
  function init() {
    syncAdminButtonVisibility();
    updateTabCounts();
    renderCatalog();
    renderCart();
    bindEvents();
  }

  init();
})(window, document);
