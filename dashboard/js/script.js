/* ==========================================================================
   WebGrowth AI — Dashboard Scripts
   --------------------------------------------------------------------------
   Architecture
     appState   — single source of truth for UI state (website, status, data)
     WGA_API    — the only boundary touched for data (js/api.js)
     WGA_DATA   — demo store (js/data.js). The UI never reads it directly.
     render*()  — one function per view/section; called after every change.

   Website states
     none       — no website connected (empty state shown)
     connected  — website set, no audit yet
     scanning   — audit in progress (overlay)
     completed  — audit available (dashboard + all views render)
     failed     — last audit failed (error state + banner)

   Sections
     1. Helpers & appState
     2. Toast + modal systems
     3. Website state machine
     4. Router
     5. Sidebar (collapse, mobile drawer)
     6. Header (site selector, search, notifications, user menu)
     7. Scan manager
     8. Dashboard renderers
     9. Issues (filters, sort, pagination) + detail
     10. Pages + detail
     11. AI Advisor
     12. Growth plan
     13. Reports + modal
     14. Settings & theme
     15. Init
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var LS_THEME = "wga_theme";
  var LS_PREFS = "wga_prefs";
  var LS_COLLAPSED = "wga_sidebar_collapsed";
  var API = window.WGA_API;
  var D = window.WGA_DATA;
  var ISSUES_PER_PAGE = 10;
  var PAGES_PER_PAGE = 6;

  /* ------------------------------------------------------------------------
     1. Helpers & appState
      ------------------------------------------------------------------------ */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var appState = {
    website: "",
    status: "none",               // none | connected | scanning | completed | failed
    audit: null,
    issues: [],
    pages: [],
    plan: [],
    reports: [],
    scores: [],
    notifications: [],
    notifRead: [],
    theme: localStorage.getItem(LS_THEME) || "dark",
    filters: { severity: "all", category: "all", status: "all", search: "" },
    sort: { issues: { key: "priorityScore", dir: "desc" }, pages: { key: "path", dir: "asc" } },
    page: { issues: 1, pages: 1 },
    range: "7d",
    pendingAsk: "",
    scanning: false
  };

  var SEV = {
    critical: { label: "Critical", badge: "badge-critical", text: "sev-critical", bar: "p-bar-critical" },
    high: { label: "High", badge: "badge-high", text: "sev-high", bar: "p-bar-high" },
    medium: { label: "Medium", badge: "badge-medium", text: "sev-medium", bar: "p-bar-medium" },
    low: { label: "Low", badge: "badge-low", text: "sev-low", bar: "p-bar-low" }
  };

  var STATUS = {
    "Open": { label: "Open", cls: "status-open" },
    "In Progress": { label: "In Progress", cls: "status-inprogress" },
    "Resolved": { label: "Resolved", cls: "status-resolved" },
    "Ignored": { label: "Ignored", cls: "status-ignored" }
  };

  var ICONS = {
    seo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
    technical: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4L14.5 12l-2.5-2.5 2.7-3.2z"/></svg>',
    performance: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8z"/></svg>',
    accessibility: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>',
    ai: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="9" width="16" height="11" rx="2"/><path d="M12 4v5M8 9V7a4 4 0 0 1 8 0v2"/></svg>',
    report: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>'
  };

  function statusOf(score) {
    if (score >= 90) return { text: "Excellent", cls: "excellent" };
    if (score >= 80) return { text: "Good", cls: "good" };
    if (score >= 70) return { text: "Needs Attention", cls: "attention" };
    return { text: "At Risk", cls: "poor" };
  }

  function issueById(id) {
    for (var i = 0; i < appState.issues.length; i++) {
      if (appState.issues[i].id === parseInt(id, 10)) return appState.issues[i];
    }
    return null;
  }

  function addActivity(title, time, icon) {
    D.activity.unshift({ icon: icon || "ok", title: title, time: time || "Just now" });
    if (D.activity.length > 8) D.activity.pop();
  }

  /* ------------------------------------------------------------------------
     2. Toast + modal systems
      ------------------------------------------------------------------------ */
  function toast(message, type) {
    var wrap = $("#toastWrap");
    var t = document.createElement("div");
    t.className = "toast " + (type || "info");
    t.setAttribute("role", "status");
    t.innerHTML = '<button class="toast-close" aria-label="Dismiss notification">✕</button>' +
      '<span class="toast-icon"></span><span class="toast-body">' + esc(message) + "</span>";
    t.querySelector(".toast-close").addEventListener("click", function () { dismissToast(t); });
    wrap.appendChild(t);
    setTimeout(function () { dismissToast(t); }, 3600);
  }

  function dismissToast(t) {
    if (!t || t.classList.contains("out")) return;
    t.classList.add("out");
    setTimeout(function () { t.remove(); }, 300);
  }

  var modalStack = [];
  var lastFocus = null;

  function openModal(id) {
    var backdrop = document.getElementById(id);
    if (!backdrop) return;
    backdrop.classList.add("open");
    backdrop.setAttribute("aria-hidden", "false");
    modalStack.push(backdrop);
    if (!lastFocus) lastFocus = document.activeElement;
    document.body.classList.add("no-scroll");
    var firstFocusable = backdrop.querySelector("button, input, select, a, [tabindex]");
    if (firstFocusable) firstFocusable.focus();
    if (backdrop.id === "connectModal" && $("#connectUrl")) $("#connectUrl").select();
  }

  function closeModal(backdrop) {
    if (!backdrop) return;
    backdrop.classList.remove("open");
    backdrop.setAttribute("aria-hidden", "true");
    modalStack = modalStack.filter(function (m) { return m !== backdrop; });
    if (modalStack.length === 0) {
      document.body.classList.remove("no-scroll");
      if (lastFocus && lastFocus.focus) lastFocus.focus();
      lastFocus = null;
    } else {
      modalStack[modalStack.length - 1].focus();
    }
  }

  function closeTopModal() {
    if (!modalStack.length) return;
    closeModal(modalStack[modalStack.length - 1]);
  }

  function confirmDialog(opts) {
    $("#confirmModalTitle").textContent = opts.title || "Are you sure?";
    $("#confirmModalText").textContent = opts.text || "";
    $("#confirmOk").textContent = opts.okLabel || "Confirm";
    $("#confirmOk").classList.toggle("btn-danger", !!opts.danger);
    $("#confirmOk").classList.toggle("btn-primary", !opts.danger);
    $("#confirmOk").onclick = function () {
      closeModal($("#confirmModal"));
      if (opts.onConfirm) opts.onConfirm();
    };
    openModal("confirmModal");
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (modalStack.length) closeTopModal();
      else closeAllDropdowns();
    }
    if (e.key === "Tab" && modalStack.length) {
      var modal = modalStack[modalStack.length - 1];
      var focusables = $$("button, input, select, a, [tabindex]", modal).filter(function (el) {
        return !el.disabled && el.tabIndex !== -1 && el.offsetParent !== null;
      });
      if (!focusables.length) { e.preventDefault(); return; }
      var first = focusables[0], lastF = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastF.focus(); }
      else if (!e.shiftKey && document.activeElement === lastF) { e.preventDefault(); first.focus(); }
    }
  });

  $$(".modal-backdrop").forEach(function (backdrop) {
    backdrop.addEventListener("mousedown", function (e) {
      if (e.target === backdrop) closeModal(backdrop);
    });
  });

  /* ------------------------------------------------------------------------
     3. Website state machine
      ------------------------------------------------------------------------ */
  function setWebsiteState(status, website, audit) {
    appState.status = status;
    if (website !== undefined) appState.website = website || "";
    if (audit !== undefined) appState.audit = audit;
    updateSiteLabels();
    updateDashboardStates();
  }

  function updateDashboardStates() {
    var st = appState.status;
    $("#dashContent").hidden = st !== "completed";
    $("#dashReady").hidden = st !== "connected";
    $("#dashFailed").hidden = st !== "failed";
    if (st === "connected") $("#dashReadySite").textContent = appState.website || "—";

    var banner = $("#stateBanner");
    if (st === "failed") {
      banner.hidden = false;
      banner.classList.remove("warn");
      banner.classList.add("error");
      $("#stateBannerTitle").textContent = "Audit failed";
      $("#stateBannerText").textContent = "We couldn't complete the analysis of " + appState.website + ". Check the address and try again.";
      var btn = $("#stateBannerBtn");
      btn.hidden = false;
      btn.textContent = "Try Again";
      btn.onclick = function () { startScan(); };
    } else {
      banner.hidden = true;
    }
  }

  function connectAndScan(url) {
    API.connectWebsite(url).then(function (site) {
      setWebsiteState("connected", site, null);
      startScan();
    }).catch(function (err) {
      toast(err.message || "Could not connect website", "error");
    });
  }

  function disconnectWebsite() {
    API.disconnectWebsite().then(function () {
      setWebsiteState("none", "", null);
      renderNotifications();
      toast("Website disconnected", "info");
      if (!location.hash || location.hash === "#/dashboard") history.replaceState(null, "", "#/");
      route();
    });
  }

  /* ------------------------------------------------------------------------
     4. Router
      ------------------------------------------------------------------------ */
  var VIEWS = [
    { id: "view-empty", title: "Website Overview" },
    { id: "view-dashboard", title: "Website Overview" },
    { id: "view-issues", title: "Issues" },
    { id: "view-issue-detail", title: "Issue Detail" },
    { id: "view-pages", title: "Pages" },
    { id: "view-page-detail", title: "Page Analysis" },
    { id: "view-advisor", title: "AI Advisor" },
    { id: "view-growth-plan", title: "Growth Plan" },
    { id: "view-reports", title: "Reports" },
    { id: "view-settings", title: "Settings" },
    { id: "view-help", title: "Help & Support" }
  ];

  function showView(id) {
    VIEWS.forEach(function (v) {
      var el = document.getElementById(v.id);
      if (el) el.classList.toggle("active", v.id === id);
    });
    var v = VIEWS.filter(function (x) { return x.id === id; })[0];
    if (v) $("#pageTitle").textContent = v.title;
  }

  function normalizeCategory(param) {
    if (!param || param === "all") return "all";
    var p = String(param).toLowerCase();
    if (p === "ai") return "AI Visibility";
    var found = ["SEO", "Technical", "Performance", "Accessibility", "AI Visibility"].filter(function (c) {
      return c.toLowerCase().indexOf(p) !== -1 || p.indexOf(c.toLowerCase()) !== -1;
    });
    return found.length ? found[0] : "all";
  }

  function setActiveNav(routeName) {
    $$(".nav-item[data-route]").forEach(function (item) {
      item.classList.toggle("active", item.getAttribute("data-route") === routeName);
    });
  }

  function currentViewName() {
    var parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    return parts[0] || "dashboard";
  }

  function route() {
    var parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    var view = parts[0] || "dashboard";

    if (appState.status === "none") {
      if (view === "advisor" || view === "help") {
        showView(view === "advisor" ? "view-advisor" : "view-help");
        setActiveNav(view);
        if (view === "advisor") renderAdvisor();
        else renderHelp();
        updateSiteLabels();
        closeMobileNav();
        return;
      }
      showView("view-empty");
      setActiveNav("");
      updateSiteLabels();
      closeMobileNav();
      return;
    }

    var normalized;
    switch (view) {
      case "issues":
        appState.filters.severity = "all";
        appState.filters.status = "all";
        normalized = normalizeCategory(parts[1]);
        appState.filters.category = normalized;
        $$("#categoryFilter .chip").forEach(function (c) {
          c.classList.toggle("active", c.getAttribute("data-cat") === normalized);
        });
        $$("#severityFilter .seg-btn").forEach(function (b) {
          b.classList.toggle("active", b.getAttribute("data-sev") === "all");
        });
        $$("#statusFilter .chip").forEach(function (c) {
          c.classList.toggle("active", c.getAttribute("data-status") === "all");
        });
        appState.page.issues = 1;
        showView("view-issues");
        renderIssues();
        break;
      case "issue":
        renderIssueDetail(parseInt(parts[1], 10));
        break;
      case "pages":
        appState.page.pages = 1;
        showView("view-pages");
        renderPages();
        break;
      case "page":
        try { renderPageDetail(decodeURIComponent(parts[1])); } catch (e) { location.hash = "#/pages"; }
        break;
      case "advisor":
        showView("view-advisor");
        renderAdvisor();
        break;
      case "growth-plan":
        showView("view-growth-plan");
        renderGrowthPlan();
        break;
      case "reports":
        showView("view-reports");
        renderReports();
        break;
      case "settings":
        showView("view-settings");
        renderSettings();
        break;
      case "help":
        showView("view-help");
        renderHelp();
        break;
      default:
        showView("view-dashboard");
        renderDashboard();
    }

    setActiveNav(view === "page" ? "pages" : view === "issue" ? "issues" : view);
    updateSiteLabels();
    closeMobileNav();
  }

  window.addEventListener("hashchange", route);

  /* ------------------------------------------------------------------------
     5. Sidebar (collapse + mobile drawer)
      ------------------------------------------------------------------------ */
  function closeMobileNav() {
    $("#sidebar").classList.remove("open");
    $("#sidebarOverlay").classList.remove("open");
    $("#menuBtn").classList.remove("open");
    $("#menuBtn").setAttribute("aria-expanded", "false");
    document.body.classList.remove("no-scroll");
  }

  $("#menuBtn").addEventListener("click", function () {
    var open = $("#sidebar").classList.toggle("open");
    $("#sidebarOverlay").classList.toggle("open", open);
    this.classList.toggle("open", open);
    this.setAttribute("aria-expanded", open ? "true" : "false");
    document.body.classList.toggle("no-scroll", open);
  });

  $("#sidebarOverlay").addEventListener("click", closeMobileNav);

  $$(".nav-item[data-route]").forEach(function (item) {
    item.addEventListener("click", function () { setTimeout(closeMobileNav, 60); });
    item.setAttribute("tabindex", "0");
  });

  function applySidebarCollapsed(collapsed) {
    $("#sidebar").classList.toggle("collapsed", collapsed);
    document.body.classList.toggle("wga-collapsed", collapsed);
    var btn = $("#collapseBtn");
    btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
    btn.title = collapsed ? "Expand sidebar" : "Collapse sidebar";
  }

  $("#collapseBtn").addEventListener("click", function () {
    var collapsed = !$("#sidebar").classList.contains("collapsed");
    applySidebarCollapsed(collapsed);
    localStorage.setItem(LS_COLLAPSED, collapsed ? "1" : "");
  });

  /* ------------------------------------------------------------------------
     6. Header: site selector, search, notifications, user menu
      ------------------------------------------------------------------------ */
  var openDropdowns = [];

  function closeAllDropdowns() {
    openDropdowns.forEach(function (pair) { closeDropdown(pair.trigger, pair.panel); });
  }

  function closeDropdown(trigger, panel) {
    panel.classList.remove("open");
    if (trigger && trigger.getAttribute) trigger.setAttribute("aria-expanded", "false");
    openDropdowns = openDropdowns.filter(function (p) { return p.panel !== panel; });
  }

  function bindDropdown(trigger, panel) {
    trigger.addEventListener("click", function (e) {
      e.stopPropagation();
      if (panel.contains(e.target)) return;
      var isOpen = panel.classList.contains("open");
      closeAllDropdowns();
      if (!isOpen) {
        panel.classList.add("open");
        trigger.setAttribute("aria-expanded", "true");
        openDropdowns.push({ trigger: trigger, panel: panel });
      }
    });
    trigger.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); trigger.click(); }
    });
  }

  var siteSelectorBtn = $("#siteSelector");
  var siteMenu = $("#siteMenu");
  bindDropdown(siteSelectorBtn, siteMenu);

  $("#connectSiteBtn").addEventListener("click", function () {
    closeAllDropdowns();
    openModal("connectModal");
  });

  $("#removeSiteBtn").addEventListener("click", function () {
    closeAllDropdowns();
    confirmDialog({
      title: "Remove website?",
      text: "This will disconnect " + appState.website + " and clear its dashboard data from this demo build.",
      okLabel: "Remove Website",
      danger: true,
      onConfirm: disconnectWebsite
    });
  });

  var notifBtn = $("#notifBtn");
  var notifDropdown = $("#notifDropdown");
  bindDropdown(notifBtn, notifDropdown);

  function renderNotifications() {
    var list = appState.notifications;
    var unread = list.length - appState.notifRead.length;
    $("#notifDot").hidden = unread === 0;
    notifBtn.setAttribute("aria-label", "Notifications" + (unread ? ", " + unread + " unread" : ""));
    $("#notifEmpty").hidden = list.length > 0;
    $("#notifList").innerHTML = list.map(function (n, idx) {
      var read = appState.notifRead.indexOf(idx) !== -1;
      var color = n.type === "critical" ? "var(--red)" : "var(--green)";
      return '<li class="notif-item' + (read ? " read" : "") + '" data-notif="' + idx + '" role="button" tabindex="0">' +
        '<span class="notif-item-icon" style="background:' + color + '"></span>' +
        "<div><p class=\"notif-item-title\">" + esc(n.title) + "</p><p class=\"notif-item-time\">" + esc(n.time) + "</p></div>" +
        "</li>";
    }).join("");
  }

  $("#notifList").addEventListener("click", function (e) {
    var item = e.target.closest("[data-notif]");
    if (item) markNotifRead(parseInt(item.getAttribute("data-notif"), 10));
  });
  $("#notifList").addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      var item = e.target.closest("[data-notif]");
      if (item) { e.preventDefault(); markNotifRead(parseInt(item.getAttribute("data-notif"), 10)); }
    }
  });

  function markNotifRead(idx) {
    var read = appState.notifRead;
    for (var i = 0; i < read.length; i++) {
      if (read[i] === idx) { renderNotifications(); return; }
    }
    read.push(idx);
    renderNotifications();
  }

  $("#notifReadAll").addEventListener("click", function () {
    appState.notifRead = appState.notifications.map(function (_, i) { return i; });
    renderNotifications();
    toast("All notifications marked as read", "success");
  });

  $("#notifClear").addEventListener("click", function () {
    appState.notifications = [];
    appState.notifRead = [];
    renderNotifications();
    toast("Notifications cleared", "info");
  });

  var userMenuBtn = $("#userMenuBtn");
  var userMenu = $("#userMenu");
  bindDropdown(userMenuBtn, userMenu);

  $("#userLogoutBtn").addEventListener("click", function () {
    closeAllDropdowns();
    confirmDialog({
      title: "Log out?",
      text: "You'll return to the WebGrowth AI landing page (demo session).",
      okLabel: "Log Out",
      danger: true,
      onConfirm: function () {
        toast("Logged out (demo)", "info");
        setTimeout(function () { window.location.href = "../index.html"; }, 700);
      }
    });
  });

  $("#logoutBtn").addEventListener("click", function (e) {
    e.preventDefault();
    confirmDialog({
      title: "Log out?",
      text: "You'll return to the WebGrowth AI landing page (demo session).",
      okLabel: "Log Out",
      danger: true,
      onConfirm: function () {
        toast("Logged out (demo)", "info");
        setTimeout(function () { window.location.href = "../index.html"; }, 700);
      }
    });
  });

  $("#helpLink").addEventListener("click", function () {
    closeMobileNav();
  });

  document.addEventListener("click", function (e) {
    openDropdowns.forEach(function (pair) {
      var t = pair.trigger, p = pair.panel;
      if (!p.contains(e.target) && t !== e.target && !t.contains(e.target)) closeDropdown(t, p);
    });
  });

  function updateSiteLabels() {
    var site = appState.website || "No website";
    $("#siteSelectorName").textContent = site;
    $("#siteMenuDomain").textContent = appState.website || "—";
    $("#controlWebsite").textContent = appState.website || "—";
    $("#controlLastScan").textContent = appState.audit ? appState.audit.lastScan : "Never";
    $("#ctxSite").textContent = appState.website || "—";
    $("#ctxScore").textContent = appState.audit ? appState.audit.score + "/100" : "—";
    $("#growthCaption").textContent = "Overall health of " + (appState.website || "your website") + " across all five categories.";

    var dot = $("#siteStatusDot");
    dot.className = "status-dot state-" + appState.status;
    if (appState.status === "scanning") dot.classList.add("pulse");
    else dot.classList.remove("pulse");
  }

  /* ---------------- Search panel ---------------- */
  var topSearch = $("#topSearch");
  var searchPanel = $("#searchPanel");

  function searchResults(query) {
    var q = query.trim().toLowerCase();
    if (!q) return { issues: [], pages: [] };
    var issues = appState.issues.filter(function (i) {
      return i.title.toLowerCase().indexOf(q) !== -1 || i.category.toLowerCase().indexOf(q) !== -1;
    }).slice(0, 5);
    var pages = appState.pages.filter(function (p) {
      return p.path.toLowerCase().indexOf(q) !== -1;
    }).slice(0, 5);
    return { issues: issues, pages: pages };
  }

  function renderSearchPanel() {
    var res = searchResults(topSearch.value);
    var parts = [];
    if (res.issues.length) {
      parts.push('<p class="search-panel-group">Issues</p>');
      res.issues.forEach(function (i) {
        parts.push('<a class="search-panel-item" href="#/issue/' + i.id + '"><span class="search-panel-label">' + esc(i.title) + '</span><span class="search-panel-meta ' + (SEV[i.severity] ? "sev-" + i.severity : "") + '">' + (SEV[i.severity] ? SEV[i.severity].label : "") + "</span></a>");
      });
    }
    if (res.pages.length) {
      parts.push('<p class="search-panel-group">Pages</p>');
      res.pages.forEach(function (p) {
        parts.push('<a class="search-panel-item" href="#/page/' + encodeURIComponent(p.path) + '"><span class="search-panel-label mono">' + esc(p.path) + '</span><span class="search-panel-meta">' + (p.status === 404 ? '404' : 'OK') + "</span></a>");
      });
    }
    if (!parts.length) {
      parts.push('<p class="search-panel-empty">No matching issues or pages.</p>');
    }
    parts.push('<p class="search-panel-foot"><kbd>↵</kbd> Open first result <span>·</span> <kbd>Esc</kbd> Close</p>');
    searchPanel.innerHTML = parts.join("");
  }

  function openSearchPanel() {
    renderSearchPanel();
    searchPanel.hidden = false;
    topSearch.setAttribute("aria-expanded", "true");
  }

  function closeSearchPanel() {
    searchPanel.hidden = true;
    topSearch.setAttribute("aria-expanded", "false");
  }

  topSearch.addEventListener("focus", openSearchPanel);
  topSearch.addEventListener("click", openSearchPanel);
  topSearch.addEventListener("input", function () {
    appState.filters.search = topSearch.value.trim().toLowerCase();
    openSearchPanel();
    if ($("#view-issues").classList.contains("active")) renderIssues();
    else if ($("#view-pages").classList.contains("active")) renderPages();
  });
  topSearch.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      var res = searchResults(topSearch.value);
      var first = res.issues[0] || res.pages[0];
      if (first) {
        if (first.path !== undefined) location.hash = "#/page/" + encodeURIComponent(first.path);
        else location.hash = "#/issue/" + first.id;
        closeSearchPanel();
        topSearch.blur();
      } else if (!$("#view-issues").classList.contains("active")) {
        location.hash = "#/issues";
        closeSearchPanel();
      }
    } else if (e.key === "Escape") {
      closeSearchPanel();
    }
  });

  document.addEventListener("click", function (e) {
    if (!searchPanel.contains(e.target) && !topSearch.contains(e.target)) closeSearchPanel();
  });

  /* ------------------------------------------------------------------------
     7. Scan manager
      ------------------------------------------------------------------------ */
  var scanOverlay = $("#scanOverlay");
  var scanStepsEl = $("#scanSteps");
  var scanProgressFill = $("#scanProgressFill");
  var scanProgressLabel = $("#scanProgressLabel");
  var scanTitle = $("#scanTitle");
  var scanning = false;

  function setScanButtons(scanningState) {
    var btns = $$("[data-scan-btn]");
    btns.forEach(function (b) {
      b.disabled = scanningState;
      b.classList.toggle("is-scanning", !!scanningState);
    });
  }

  function startScan() {
    if (scanning) return;
    scanning = true;
    appState.scanning = true;
    setWebsiteState("scanning");

    scanTitle.textContent = "Website Audit In Progress";
    scanStepsEl.innerHTML = D.scanSteps.map(function (s) {
      return '<li class="scan-step"><span class="step-icon"></span><span>' + esc(s) + "</span></li>";
    }).join("");
    scanProgressFill.style.width = "0%";
    scanProgressLabel.textContent = "0%";
    scanOverlay.classList.add("open");
    scanOverlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");

    var scanBtn = $("#scanBtn");
    if (scanBtn) {
      scanBtn.disabled = true;
      scanBtn.classList.add("is-scanning");
      scanBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6"/></svg>Scanning Website...';
    }

    var len = D.scanSteps.length;
    var stepMs = reduceMotion ? 120 : 700;
    var i = 0;
    var finished = false;

    function restoreScanBtn() {
      if (scanBtn) {
        scanBtn.disabled = false;
        scanBtn.classList.remove("is-scanning");
        scanBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6"/></svg>Scan Website';
      }
    }

    function finish(success) {
      if (finished) return;
      finished = true;
      scanning = false;
      appState.scanning = false;
      scanOverlay.classList.remove("open");
      scanOverlay.setAttribute("aria-hidden", "true");
      document.body.classList.remove("no-scroll");
      restoreScanBtn();
      setScanButtons(false);

      if (success) {
        API.getAudit().then(function (audit) {
          setWebsiteState("completed", appState.website, audit);
          addActivity("Audit completed", "Just now", "ok");
          toast("Audit completed — your website has been scored", "success");
          renderCurrentView();
        });
      } else {
        setWebsiteState("failed");
        toast("Audit failed — please check the website address", "error");
        renderCurrentView();
      }
    }

    function paint() {
      var stepEls = scanStepsEl.children;
      for (var s = 0; s < len; s++) {
        stepEls[s].className = s < i ? "scan-step done" : s === i ? "scan-step active" : "scan-step";
        stepEls[s].querySelector(".step-icon").textContent = s < i ? "✓" : s === i ? "●" : "○";
      }
      var pct = Math.round((i / len) * 100);
      scanProgressFill.style.width = pct + "%";
      scanProgressLabel.textContent = pct + "%";
      if (scanBtn && scanBtn.disabled) {
        scanBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6"/></svg>Scanning Website... ' + pct + "%";
      }
    }

    function tick() {
      paint();
      if (i >= len) {
        API.runAudit(appState.website).then(function () { finish(true); }).catch(function () { finish(false); });
      } else {
        i += 1;
        setTimeout(tick, stepMs);
      }
    }

    tick();
  }

  function renderCurrentView() {
    var parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    var view = parts[0] || "dashboard";
    if (appState.status === "none") { route(); return; }
    switch (view) {
      case "issues": renderIssues(); break;
      case "issue": renderIssueDetail(parseInt(parts[1], 10)); break;
      case "pages": renderPages(); break;
      case "page": try { renderPageDetail(decodeURIComponent(parts[1])); } catch (e) { route(); } break;
      case "advisor": renderAdvisor(); break;
      case "growth-plan": renderGrowthPlan(); break;
      case "reports": renderReports(); break;
      case "settings": renderSettings(); break;
      default: renderDashboard();
    }
    updateSiteLabels();
  }

  $("#emptyForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var value = $("#emptyUrl").value.trim();
    if (!/^https?:\/\//.test(value)) {
      $("#emptyUrl").classList.add("error");
      $("#emptyUrl").focus();
      return;
    }
    $("#emptyUrl").classList.remove("error");
    connectAndScan(value);
  });

  $("#emptyUrl").addEventListener("input", function () { this.classList.remove("error"); });

  $("#connectForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var value = $("#connectUrl").value.trim();
    if (!/^https?:\/\//.test(value)) {
      $("#connectUrl").classList.add("error");
      $("#connectUrl").focus();
      return;
    }
    $("#connectUrl").classList.remove("error");
    closeModal($("#connectModal"));
    connectAndScan(value);
  });

  $("#connectUrl").addEventListener("input", function () { this.classList.remove("error"); });

  $("#connectModalClose").addEventListener("click", function () { closeModal($("#connectModal")); });
  $("#confirmModalClose").addEventListener("click", function () { closeModal($("#confirmModal")); });
  $("#confirmCancel").addEventListener("click", function () { closeModal($("#confirmModal")); });

  $("#scanBtn").addEventListener("click", startScan);
  $("#dashAnalyzeBtn").addEventListener("click", startScan);
  $("#dashRetryBtn").addEventListener("click", startScan);
  $("#planRescanBtn").addEventListener("click", startScan);

  $("#exportBtn").addEventListener("click", function () {
    API.getLatestReport().then(function (report) {
      if (report) {
        openReport(report.id);
        toast("Report opened — ready to export", "success");
      } else {
        toast("No reports yet — run an audit first", "info");
      }
    });
  });

  /* ------------------------------------------------------------------------
     8. Dashboard renderers
      ------------------------------------------------------------------------ */
  function animateScore(el, target, duration, suffix) {
    suffix = suffix || "";
    var start = null;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / duration, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (p < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }

  function animateRing(el, score, duration) {
    var length = 2 * Math.PI * parseFloat(el.getAttribute("r"));
    var target = length * (1 - score / 100);
    if (reduceMotion) { el.style.strokeDashoffset = target; return; }
    var start = null;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / duration, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.style.strokeDashoffset = length - (length - target) * eased;
      if (p < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }

  function renderCategories() {
    $("#categoryCards").innerHTML = appState.scores.map(function (c) {
      var st = statusOf(c.score);
      return '<div class="cat-card">' +
        '<div class="cat-card-head"><span class="cat-icon">' + ICONS[c.key] + '</span><span class="cat-score">' + c.score + '<small>/100</small></span></div>' +
        '<span class="cat-name">' + esc(c.label) + "</span>" +
        '<span class="cat-status ' + st.cls + '">' + st.text + "</span>" +
        '<span class="cat-bar"><span data-w="' + c.score + '"></span></span>' +
        '<a class="cat-detail" href="#/issues/' + esc(c.key) + '">View Details</a>' +
        "</div>";
    }).join("");
    $$("#categoryCards .cat-bar span").forEach(function (bar) {
      setTimeout(function () { bar.style.width = bar.getAttribute("data-w") + "%"; }, 120);
    });
  }

  function renderAiSummary() {
    var s = D.ai.summary;
    $("#aiSummaryHeadline").textContent = s.headline;
    $("#aiKeyInsight").textContent = s.keyInsight;
    $("#aiWhyMatters").textContent = s.whyItMatters;
    $("#aiNextStep").textContent = s.recommendedNextStep;
  }

  var INSIGHT_TONES = {
    positive: { cls: "tone-positive", label: "Positive", mark: "✓" },
    opportunity: { cls: "tone-opportunity", label: "Opportunity", mark: "→" },
    warning: { cls: "tone-warning", label: "Warning", mark: "!" },
    critical: { cls: "tone-critical", label: "Critical", mark: "✕" }
  };

  function renderAiInsights() {
    $("#aiInsightCards").innerHTML = D.ai.insights.map(function (ins) {
      var tone = INSIGHT_TONES[ins.type] || INSIGHT_TONES.opportunity;
      return '<article class="ai-insight-card ' + tone.cls + '">' +
        '<div class="ai-insight-card-head">' +
          '<span class="ai-insight-mark" aria-hidden="true">' + tone.mark + "</span>" +
          '<span class="ai-insight-type">' + tone.label + "</span>" +
          (ins.score !== undefined && ins.score !== null ? '<span class="ai-insight-score">' + ins.score + "<small>/100</small></span>" : "") +
        "</div>" +
        '<h4 class="ai-insight-card-title">' + esc(ins.label) + "</h4>" +
        '<p class="ai-insight-card-text">' + esc(ins.text) + "</p>" +
        "</article>";
    }).join("");
  }

  var PRIO_TONES = {
    critical: "tone-critical",
    high: "tone-high",
    medium: "tone-medium",
    low: "tone-low"
  };

  function prioRingHTML(issue) {
    return '<div class="prio-ring-wrap">' +
      '<svg viewBox="0 0 48 48" class="prio-ring ' + (PRIO_TONES[issue.severity] || "tone-medium") + '" data-score="' + issue.priorityScore + '">' +
        '<circle class="prio-ring-track" cx="24" cy="24" r="20"/>' +
        '<circle class="prio-ring-fill" cx="24" cy="24" r="20"/>' +
      "</svg>" +
      '<span class="prio-ring-val">0</span>' +
      '<span class="prio-ring-cap">Priority</span>' +
    "</div>";
  }

  function renderPriorities() {
    $("#priorityList").innerHTML = D.priorities.map(function (id, idx) {
      var iss = issueById(id);
      if (!iss) return "";
      var sev = SEV[iss.severity];
      return '<article class="priority-card ai-prio-card">' +
        '<div class="ai-prio-rank">' +
          '<span class="priority-rank-num">AI Recommendation · Priority #' + (idx + 1) + "</span>" +
          '<span class="badge ' + sev.badge + '">' + sev.label + "</span>" +
          prioRingHTML(iss) +
        "</div>" +
        '<div class="ai-prio-main">' +
          "<h3>" + esc(iss.title) + "</h3>" +
          '<div class="priority-meta">' +
            '<span class="p-meta-chip">Category: <strong>' + esc(iss.category) + "</strong></span>" +
            '<span class="p-meta-chip">Impact: <strong>' + esc(iss.impact) + "</strong></span>" +
            '<span class="p-meta-chip">Affected Pages: <strong>' + iss.affectedPages + "</strong></span>" +
            '<span class="p-meta-chip">Difficulty: <strong>' + esc(iss.difficulty) + "</strong></span>" +
          "</div>" +
          '<div class="ai-prio-why' + (idx === 0 ? " open" : "") + '">' +
            '<button class="ai-prio-toggle" aria-expanded="' + (idx === 0 ? "true" : "false") + '">Why this matters <span class="ai-prio-caret">▾</span></button>' +
            '<div class="ai-prio-why-body"><strong>Why This Matters</strong><p>' + esc(iss.why) + "</p></div>" +
          "</div>" +
          '<div class="priority-action ai-action-box">' +
            '<span>AI Recommendation</span>' +
            "<p>" + esc(iss.action) + "</p>" +
          "</div>" +
          '<div class="ai-actions">' +
            '<a class="btn btn-primary btn-sm" href="#/issue/' + iss.id + '">View Issue</a>' +
            '<button class="btn btn-ghost btn-sm" data-ask-issue="' + iss.id + '">Ask AI</button>' +
          "</div>" +
        "</div>" +
      "</article>";
    }).join("");
    $$("#priorityList .prio-ring").forEach(function (ring) {
      var score = parseInt(ring.getAttribute("data-score"), 10);
      var circ = 2 * Math.PI * 20;
      ring.style.strokeDasharray = circ;
      ring.style.strokeDashoffset = circ * (1 - score / 100);
      animateScore(ring.parentNode.querySelector(".prio-ring-val"), score, 900);
    });
  }

  $("#priorityList").addEventListener("click", function (e) {
    var toggle = e.target.closest(".ai-prio-toggle");
    if (toggle) {
      var box = toggle.closest(".ai-prio-why");
      var open = box.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      return;
    }
    var askBtn = e.target.closest("[data-ask-issue]");
    if (askBtn) {
      var iss = issueById(parseInt(askBtn.getAttribute("data-ask-issue"), 10));
      appState.pendingAsk = "Tell me more about: " + iss.title;
      location.hash = "#/advisor";
    }
  });

  function renderIssueCounts() {
    var bySev = { critical: 0, high: 0, medium: 0, low: 0 };
    var byCat = {};
    appState.issues.forEach(function (i) {
      bySev[i.severity] += 1;
      byCat[i.category] = (byCat[i.category] || 0) + 1;
    });
    var sevRows = [["Critical", bySev.critical, "critical"], ["High", bySev.high, "high"], ["Medium", bySev.medium, "medium"], ["Low", bySev.low, "low"]];
    var catOrder = ["SEO", "Technical", "Performance", "Accessibility", "AI Visibility"];
    $("#severityCounts").innerHTML = sevRows.map(function (r) {
      return '<div class="count-row"><span class="count-name">' + r[0] + '</span><span class="count-val ' + r[2] + '">' + r[1] + "</span></div>";
    }).join("");
    $("#categoryCounts").innerHTML = catOrder.map(function (c) {
      return '<div class="count-row"><span class="count-name">' + c + '</span><span class="count-val">' + (byCat[c] || 0) + "</span></div>";
    }).join("");
  }

  function renderTopPages() {
    var rows = appState.pages.filter(function (p) { return p.priority !== "low"; });
    $("#topPages").innerHTML = rows.map(function (p) {
      var sev = SEV[p.priority] || SEV.medium;
      return '<tr class="clickable" data-page="' + esc(p.path) + '">' +
        '<td data-label="Page"><span class="mono-link">' + esc(p.path) + "</span></td>" +
        '<td data-label="Status"><span class="status-code status-' + p.status + '">' + p.status + "</span></td>" +
        '<td data-label="SEO">' + (p.seo === null ? "—" : p.seo) + "</td>" +
        '<td data-label="Performance">' + (p.perf === null ? "—" : p.perf) + "</td>" +
        '<td data-label="Issues">' + (D.pageIssues[p.path] || []).length + "</td>" +
        '<td data-label="Priority"><span class="badge ' + sev.badge + '">' + sev.label + "</span></td>" +
        "</tr>";
    }).join("");
  }

  function renderAiVisibility() {
    $("#aiVisScore").textContent = D.aiVisibility.score;
    var ring = $("#aiVisRing");
    ring.style.background = "conic-gradient(var(--green) 0% " + D.aiVisibility.score + "%, var(--surface-hover) " + D.aiVisibility.score + "% 100%)";
    $("#aiVisStrengths").innerHTML = D.aiVisibility.strengths.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("");
    $("#aiVisOpps").innerHTML = D.aiVisibility.opps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("");
  }

  function planProgress() {
    var done = appState.plan.filter(function (t) { return t.status === "done"; }).length;
    var pct = appState.plan.length ? Math.round((done / appState.plan.length) * 100) : 0;
    return { done: done, total: appState.plan.length, pct: pct };
  }

  function renderPlanOverview() {
    var p = planProgress();
    $("#planMeta").textContent = p.done + " / " + p.total + " actions completed";
    $("#planProgressLabel").textContent = p.pct + "% Complete";
    $("#planPct").textContent = p.pct + "%";
    $("#planProgressFill").style.width = p.pct + "%";
    $("#planRescanNote").textContent = D.ai.growthPlan.measureHint;
    $("#planTasks").innerHTML = appState.plan.map(function (t) {
      var cls = t.status === "done" ? "done" : "pending";
      return '<li class="plan-task-item ' + cls + '" data-day="' + t.day + '" title="' + (t.status === "done" ? "Mark as not started" : "Mark as completed") + '">' +
        '<span class="plan-task-check ' + cls + '">' + (t.status === "done" ? "✓" : "") + "</span>" +
        '<span class="plan-task-name">' + esc(t.title) + "</span></li>";
    }).join("");
  }

  $("#planTasks").addEventListener("click", function (e) {
    var item = e.target.closest(".plan-task-item");
    if (!item) return;
    var day = parseInt(item.getAttribute("data-day"), 10);
    API.togglePlanTask(day).then(function () {
      renderPlanOverview();
      if ($("#view-growth-plan").classList.contains("active")) renderGrowthPlan();
      toast("Growth plan updated", "success");
    });
  });

  function renderActivity() {
    $("#activityTimeline").innerHTML = D.activity.map(function (a) {
      return '<li class="timeline-item' + (a.icon === "warn" ? " warn" : "") + '">' +
        '<p class="timeline-item-title">' + esc(a.title) + "</p>" +
        '<p class="timeline-item-time">' + esc(a.time) + "</p></li>";
    }).join("");
  }

  function buildTrendSVG(data) {
    var w = 640, h = 250, padL = 38, padR = 18, padT = 18, padB = 34;
    var minY = 55, maxY = 95;
    var iw = w - padL - padR, ih = h - padT - padB;
    var pts = data.points, n = pts.length;
    var x = function (i) { return padL + (i / (n - 1)) * iw; };
    var y = function (v) { return padT + ((maxY - v) / (maxY - minY)) * ih; };

    var grid = "";
    [60, 70, 80, 90].forEach(function (gv) {
      grid += '<line class="chart-grid-line" x1="' + padL + '" y1="' + y(gv) + '" x2="' + (w - padR) + '" y2="' + y(gv) + '"/>';
      grid += '<text class="chart-y-label" x="' + (padL - 8) + '" y="' + (y(gv) + 3) + '" text-anchor="end">' + gv + "</text>";
    });

    var line = pts.map(function (v, i) { return x(i) + "," + y(v); }).join(" ");
    var area = padL + "," + (padT + ih) + " " + line + " " + x(n - 1) + "," + (padT + ih);
    var dots = pts.map(function (v, i) {
      var cls = i === n - 1 ? "chart-dot chart-dot-end" : "chart-dot";
      return '<circle class="' + cls + '" cx="' + x(i) + '" cy="' + y(v) + '" r="' + (i === n - 1 ? 4.5 : 3) + '"/>';
    }).join("");

    var idx = [0, Math.floor((n - 1) / 2), n - 1];
    var labels = idx.map(function (i) {
      return '<text class="chart-x-label" x="' + x(i) + '" y="' + (h - 12) + '" text-anchor="middle">' + esc(data.labels[i] || "") + "</text>";
    }).join("");

    return '<svg viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="Growth score trend">' +
      '<defs><linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop class="chart-grad-start" offset="0%"/><stop class="chart-grad-end" offset="100%"/>' +
      "</linearGradient></defs>" + grid +
      '<polygon class="chart-area" points="' + area + '"/>' +
      '<polyline class="chart-line" points="' + line + '"/>' + dots + labels + "</svg>";
  }

  function renderTrend() {
    var data = D.trend[appState.range];
    if (!data) return;
    $("#trendChart").innerHTML = buildTrendSVG(data);
    var first = data.points[0], last = data.points[data.points.length - 1];
    $("#trendCurrent").textContent = last;
    $("#trendPrevious").textContent = first;
    $("#trendImprovement").textContent = "+" + (last - first);
    $("#trendEmpty").style.display = "none";
  }

  function renderDashboard() {
    updateSiteLabels();
    updateDashboardStates();
    if (appState.status !== "completed") return;

    var audit = appState.audit || D.audit;
    renderCategories();
    renderAiSummary();
    renderAiInsights();
    renderPriorities();
    renderIssueCounts();
    renderTopPages();
    renderAiVisibility();
    renderPlanOverview();
    renderActivity();
    renderTrend();

    animateRing($("#mainRing"), audit.score, 1400);
    animateScore($("#mainScore"), audit.score, 1400);
    $("#mainScoreStatus").textContent = statusOf(audit.score).text;
    $("#mainScoreStatus").className = "badge " + (audit.score >= 90 ? "badge-good" : audit.score >= 80 ? "badge-good" : audit.score >= 70 ? "badge-warn" : "badge-bad");
    var diff = audit.score - audit.previous;
    $("#mainScoreChange").textContent = (diff >= 0 ? "↑ +" : "↓ ") + Math.abs(diff) + " since previous audit";
    $("#mainScoreChange").classList.toggle("up", diff >= 0);
  }

  $$("#trendTabs .seg-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      $$("#trendTabs .seg-btn").forEach(function (b) { b.classList.remove("active"); });
      btn.classList.add("active");
      appState.range = btn.getAttribute("data-range");
      renderTrend();
    });
  });

  $$(".quick-actions .btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var action = btn.getAttribute("data-action");
      var goto = btn.getAttribute("data-goto");
      if (action === "scan") startScan();
      else if (action === "report") {
        API.addReport().then(function () {
          toast("Report generated (demo)", "success");
        });
      }
      else if (goto) location.hash = goto;
    });
  });

  /* ------------------------------------------------------------------------
     9. Issues (filters, sort, pagination) + detail
      ------------------------------------------------------------------------ */
  function filteredIssues() {
    var f = appState.filters;
    return appState.issues.filter(function (i) {
      var okSev = f.severity === "all" || i.severity === f.severity;
      var okCat = f.category === "all" || i.category === f.category;
      var okStatus = f.status === "all" || i.status === f.status;
      var okSearch = !f.search || i.title.toLowerCase().indexOf(f.search) !== -1 || i.category.toLowerCase().indexOf(f.search) !== -1;
      return okSev && okCat && okStatus && okSearch;
    });
  }

  var ISS_SORTERS = {
    title: function (a, b) { return a.title.localeCompare(b.title); },
    category: function (a, b) { return a.category.localeCompare(b.category); },
    severity: function (a, b) { return SEV_ORDER[a.severity] - SEV_ORDER[b.severity]; },
    affectedPages: function (a, b) { return a.affectedPages - b.affectedPages; },
    priorityScore: function (a, b) { return a.priorityScore - b.priorityScore; },
    status: function (a, b) { return a.status.localeCompare(b.status); }
  };
  var SEV_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };

  function renderSortIndicators(table, sort) {
    $$("th[data-sort]", table).forEach(function (th) {
      th.classList.remove("sort-asc", "sort-desc");
      th.setAttribute("aria-sort", "none");
      if (th.getAttribute("data-sort") === sort.key) {
        th.classList.add(sort.dir === "asc" ? "sort-asc" : "sort-desc");
        th.setAttribute("aria-sort", sort.dir === "asc" ? "ascending" : "descending");
      }
    });
  }

  function bindSortableTable(tableEl, sortKey) {
    $$("th[data-sort]", tableEl).forEach(function (th) {
      th.addEventListener("click", function () {
        var key = th.getAttribute("data-sort");
        var sort = appState.sort[sortKey];
        if (sort.key === key) sort.dir = sort.dir === "asc" ? "desc" : "asc";
        else { sort.key = key; sort.dir = (key === "title" || key === "path" || key === "category" || key === "status" || key === "indexable") ? "asc" : "desc"; }
        appState.page[sortKey === "issues" ? "issues" : "pages"] = 1;
        if (sortKey === "issues") renderIssues(); else renderPages();
      });
    });
  }

  bindSortableTable($("#view-issues"), "issues");
  bindSortableTable($("#view-pages"), "pages");

  function renderIssues() {
    var list = filteredIssues();
    var sort = appState.sort.issues;
    var sorted = list.slice().sort(function (a, b) {
      var r = ISS_SORTERS[sort.key](a, b);
      return sort.dir === "asc" ? r : -r;
    });

    var total = sorted.length;
    var pages = Math.max(1, Math.ceil(total / ISSUES_PER_PAGE));
    if (appState.page.issues > pages) appState.page.issues = pages;
    var start = (appState.page.issues - 1) * ISSUES_PER_PAGE;
    var pageItems = sorted.slice(start, start + ISSUES_PER_PAGE);

    $("#issuesCountLabel").textContent = appState.issues.length + " issues · " + list.length + " shown";
    $("#issuesEmpty").hidden = total > 0;
    $("#issuesList").innerHTML = pageItems.map(function (i) {
      var sev = SEV[i.severity];
      var st = STATUS[i.status];
      return '<tr class="clickable" data-issue="' + i.id + '">' +
        '<td data-label="Issue">' + esc(i.title) + "</td>" +
        '<td data-label="Category"><span class="chip static">' + esc(i.category) + "</span></td>" +
        '<td data-label="Severity"><span class="badge ' + sev.badge + '">' + sev.label + "</span></td>" +
        '<td data-label="Affected Pages">' + i.affectedPages + "</td>" +
        '<td data-label="Priority"><span class="priority-bar ' + sev.bar + '"><span style="width:' + i.priorityScore + '%"></span></span> ' + i.priorityScore + "</td>" +
        '<td data-label="Status"><span class="status-badge ' + st.cls + '">' + st.label + "</span></td>" +
        '<td data-label="Action"><a class="text-link" href="#/issue/' + i.id + '">View →</a></td>' +
        "</tr>";
    }).join("");

    renderSortIndicators($("#view-issues"), sort);
    renderPagination("issues", total, pages);
  }

  function renderPagination(kind, total, pages) {
    var wrap = $("#" + kind + "Pagination");
    var prev = $("#" + kind + "Prev");
    var next = $("#" + kind + "Next");
    var info = $("#" + kind + "PageInfo");
    wrap.hidden = pages <= 1;
    if (pages <= 1) return;
    var cur = appState.page[kind];
    prev.disabled = cur <= 1;
    next.disabled = cur >= pages;
    info.textContent = "Page " + cur + " of " + pages + " · " + total + " results";
  }

  $("#issuesPrev").addEventListener("click", function () {
    if (appState.page.issues > 1) { appState.page.issues -= 1; renderIssues(); }
  });
  $("#issuesNext").addEventListener("click", function () {
    var pages = Math.max(1, Math.ceil(filteredIssues().length / ISSUES_PER_PAGE));
    if (appState.page.issues < pages) { appState.page.issues += 1; renderIssues(); }
  });
  $("#pagesPrev").addEventListener("click", function () {
    if (appState.page.pages > 1) { appState.page.pages -= 1; renderPages(); }
  });
  $("#pagesNext").addEventListener("click", function () {
    var pages = Math.max(1, Math.ceil(currentPages().length / PAGES_PER_PAGE));
    if (appState.page.pages < pages) { appState.page.pages += 1; renderPages(); }
  });

  $$("#severityFilter .seg-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      $$("#severityFilter .seg-btn").forEach(function (b) { b.classList.remove("active"); });
      btn.classList.add("active");
      appState.filters.severity = btn.getAttribute("data-sev");
      appState.page.issues = 1;
      renderIssues();
    });
  });

  $$("#categoryFilter .chip").forEach(function (btn) {
    btn.addEventListener("click", function () {
      $$("#categoryFilter .chip").forEach(function (b) { b.classList.remove("active"); });
      btn.classList.add("active");
      appState.filters.category = btn.getAttribute("data-cat");
      appState.page.issues = 1;
      renderIssues();
    });
  });

  $$("#statusFilter .chip").forEach(function (btn) {
    btn.addEventListener("click", function () {
      $$("#statusFilter .chip").forEach(function (b) { b.classList.remove("active"); });
      btn.classList.add("active");
      appState.filters.status = btn.getAttribute("data-status");
      appState.page.issues = 1;
      renderIssues();
    });
  });

  $("#issuesList").addEventListener("click", function (e) {
    var row = e.target.closest("tr[data-issue]");
    if (row) location.hash = "#/issue/" + row.getAttribute("data-issue");
  });

  function renderIssueDetail(id) {
    var iss = issueById(id);
    if (!iss) { location.hash = "#/issues"; return; }
    var sev = SEV[iss.severity];
    var st = STATUS[iss.status];
    showView("view-issue-detail");
    $("#pageTitle").textContent = "Issue Detail";

    var statusBtns =
      '<div class="issue-detail-actions">' +
        (iss.status === "Resolved"
          ? '<button class="btn btn-primary" data-set-status="Open">Reopen Issue</button>'
          : '<button class="btn btn-primary" data-set-status="Resolved">Mark Resolved</button>') +
        (iss.status === "In Progress"
          ? '<button class="btn btn-ghost" data-set-status="Open">Undo Progress</button>'
          : '<button class="btn btn-ghost" data-set-status="In Progress">Start Progress</button>') +
        (iss.status === "Ignored"
          ? '<button class="btn btn-ghost" data-set-status="Open">Un-ignore</button>'
          : '<button class="btn btn-ghost" data-set-status="Ignored">Ignore</button>') +
        '<button class="btn btn-ghost" data-set-status="ask">Ask AI About This Issue</button>' +
      "</div>";

    $("#issueDetailRoot").innerHTML =
      '<a class="back-link" href="#/issues">← Back to Issues</a>' +
      '<div class="card">' +
        '<div class="issue-detail-head">' +
          "<div>" +
            '<h2 class="issue-detail-title">' + esc(iss.title) + "</h2>" +
            '<div class="issue-detail-cats">' +
              '<span class="chip static">' + esc(iss.category) + "</span>" +
              '<span class="badge ' + sev.badge + '">' + sev.label + " Priority</span>" +
              '<span class="status-badge ' + st.cls + '">' + st.label + "</span>" +
            "</div>" +
          "</div>" +
          '<span class="priority-score-val">' + iss.priorityScore + "<small> /100 Priority Score</small></span>" +
        "</div>" +
        '<div class="ai-explain-panel">' +
          '<div class="ai-explain-head">' +
            '<span class="ai-orb ai-orb-sm" aria-hidden="true"></span>' +
            "<div>" +
              '<span class="ai-explain-eyebrow">AI Explanation</span>' +
              '<h3 class="ai-explain-title">' + esc(iss.title) + "</h3>" +
              '<div class="priority-meta">' +
                '<span class="p-meta-chip">Category: <strong>' + esc(iss.category) + "</strong></span>" +
                '<span class="p-meta-chip">Impact: <strong>' + esc(iss.impact) + "</strong></span>" +
                '<span class="p-meta-chip">Affected Pages: <strong>' + iss.affectedPages + "</strong></span>" +
                '<span class="p-meta-chip">Difficulty: <strong>' + esc(iss.difficulty) + "</strong></span>" +
              "</div>" +
            "</div>" +
          "</div>" +
          '<div class="ai-explain-block">' +
            '<span class="ai-explain-label">Why This Matters</span>' +
            "<p>" + esc(iss.why) + "</p>" +
          "</div>" +
          '<div class="ai-explain-block ai-explain-rec">' +
            '<span class="ai-explain-label">Recommended Action</span>' +
            "<p>" + esc(iss.action) + "</p>" +
          "</div>" +
          (iss.urls && iss.urls.length
            ? '<div class="ai-explain-block"><span class="ai-explain-label">Affected URLs</span><ul class="ai-rec-list">' +
              iss.urls.map(function (u) { return "<li class='mono'>" + esc(u) + "</li>"; }).join("") + "</ul></div>"
            : "") +
          statusBtns +
        "</div>" +
      "</div>";

    var root = $("#issueDetailRoot");
    root.querySelectorAll("[data-set-status]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = btn.getAttribute("data-set-status");
        if (target === "ask") {
          appState.pendingAsk = "Tell me more about: " + iss.title;
          location.hash = "#/advisor";
          return;
        }
        API.updateIssueStatus(iss.id, target).then(function () {
          toast("Issue marked as " + target.toLowerCase(), target === "Resolved" ? "success" : "info");
          renderIssueDetail(iss.id);
          addActivity("Issue " + target.toLowerCase() + ": " + iss.title, "Just now", target === "Resolved" ? "ok" : "warn");
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     10. Pages + detail
      ------------------------------------------------------------------------ */
  function currentPages() {
    var list = appState.pages;
    if (appState.filters.search) {
      list = list.filter(function (p) { return p.path.toLowerCase().indexOf(appState.filters.search) !== -1; });
    }
    return list;
  }

  var PAGE_SORTERS = {
    path: function (a, b) { return a.path.localeCompare(b.path); },
    status: function (a, b) { return a.status - b.status; },
    seo: function (a, b) { return (a.seo === null ? -1 : a.seo) - (b.seo === null ? -1 : b.seo); },
    perf: function (a, b) { return (a.perf === null ? -1 : a.perf) - (b.perf === null ? -1 : b.perf); },
    issuesCount: function (a, b) { return (D.pageIssues[a.path] || []).length - (D.pageIssues[b.path] || []).length; },
    indexable: function (a, b) { return a.indexable.localeCompare(b.indexable); }
  };

  function renderPages() {
    var list = currentPages();
    var sort = appState.sort.pages;
    var sorted = list.slice().sort(function (a, b) {
      var r = PAGE_SORTERS[sort.key](a, b);
      return sort.dir === "asc" ? r : -r;
    });

    var total = sorted.length;
    var pages = Math.max(1, Math.ceil(total / PAGES_PER_PAGE));
    if (appState.page.pages > pages) appState.page.pages = pages;
    var start = (appState.page.pages - 1) * PAGES_PER_PAGE;
    var pageItems = sorted.slice(start, start + PAGES_PER_PAGE);

    $("#pagesCountLabel").textContent = appState.pages.length + " pages crawled";
    $("#pagesEmpty").hidden = total > 0;
    $("#pagesList").innerHTML = pageItems.map(function (p) {
      return '<tr class="clickable" data-page="' + esc(p.path) + '">' +
        '<td data-label="URL"><span class="mono-link">' + esc(p.path) + "</span></td>" +
        '<td data-label="HTTP Status"><span class="status-code status-' + p.status + '">' + p.status + "</span></td>" +
        '<td data-label="SEO Score">' + (p.seo === null ? "—" : p.seo) + "</td>" +
        '<td data-label="Performance">' + (p.perf === null ? "—" : p.perf) + "</td>" +
        '<td data-label="Issues">' + (D.pageIssues[p.path] || []).length + "</td>" +
        '<td data-label="Indexability">' + esc(p.indexable) + "</td>" +
        "</tr>";
    }).join("");

    renderSortIndicators($("#view-pages"), sort);
    renderPagination("pages", total, pages);
  }

  function pageRowHandler(e) {
    var row = e.target.closest("tr[data-page]");
    if (row) location.hash = "#/page/" + encodeURIComponent(row.getAttribute("data-page"));
  }
  $("#pagesList").addEventListener("click", pageRowHandler);
  $("#topPages").addEventListener("click", pageRowHandler);

  function renderPageDetail(path) {
    var page = appState.pages.filter(function (p) { return p.path === path; })[0];
    if (!page) { location.hash = "#/pages"; return; }
    var d = D.pageDetail[path] || {};
    var pageIssues = D.pageIssues[path] || [];
    showView("view-page-detail");
    $("#pageTitle").textContent = "Page Analysis";

    var codes = [
      { label: "HTTP Status", value: String(page.status), muted: page.status === 404 },
      { label: "SEO Score", value: page.seo === null ? "—" : page.seo, muted: page.seo === null },
      { label: "Performance", value: page.perf === null ? "—" : page.perf, muted: page.perf === null },
      { label: "Indexability", value: page.indexable, muted: page.indexable === "Not Available" }
    ];

    var pa = D.ai.pageAnalysis[path] || { score: null, insight: "", recommendation: "" };

    $("#pageDetailRoot").innerHTML =
      '<a class="back-link" href="#/pages">← Back to Pages</a>' +
      '<div class="card">' +
        '<div class="page-detail-head">' +
          "<div>" +
            '<h2 class="page-url">' + esc(path) + "</h2>" +
            '<p class="view-sub">' + esc(appState.website) + esc(path) + "</p>" +
          "</div>" +
          '<span class="badge ' + (page.status === 404 ? "badge-bad" : "badge-good") + '">' + page.indexable + "</span>" +
        "</div>" +
        '<div class="page-status-codes">' +
          codes.map(function (s) {
            return '<div class="page-metric"><span class="page-metric-label">' + s.label + '</span><span class="page-metric-value' + (s.muted ? " muted-val" : "") + '">' + s.value + "</span></div>";
          }).join("") +
        "</div>" +
      "</div>" +
      '<div class="card ai-explain-panel ai-page-panel">' +
        '<div class="ai-explain-head">' +
          '<span class="ai-orb ai-orb-sm" aria-hidden="true"></span>' +
          "<div>" +
            '<span class="ai-explain-eyebrow">AI Page Analysis</span>' +
            '<h3 class="ai-explain-title">' + esc((d.title || path).split("—")[0].trim() + " Page") + "</h3>" +
          "</div>" +
          (pa.score ? '<span class="ai-page-score"><strong>' + pa.score + "</strong><small>/100</small></span>" : '<span class="ai-page-score muted-val">—</span>') +
        "</div>" +
        '<div class="ai-explain-block">' +
          '<span class="ai-explain-label">AI Insight</span>' +
          "<p>" + esc(pa.insight || "No analysis available for this page yet.") + "</p>" +
        "</div>" +
        '<div class="ai-explain-block ai-explain-rec">' +
          '<span class="ai-explain-label">Top Recommendation</span>' +
          "<p>" + esc(pa.recommendation || "Analyze this page after the next audit.") + "</p>" +
        "</div>" +
        '<div class="ai-actions">' +
          '<button class="btn btn-primary btn-sm" id="askPageBtn">Ask AI About This Page</button>' +
        "</div>" +
      "</div>" +
      '<div class="detail-grid">' +
        '<div class="detail-card">' +
          '<h3 class="card-sub">SEO</h3>' +
          '<div class="kv-row"><span class="kv-key">Title</span><span class="kv-value">' + esc(d.title || "—") + "</span></div>" +
          '<div class="kv-row"><span class="kv-key">Meta Description</span><span class="kv-value">' + esc(d.metaDesc || "—") + "</span></div>" +
          '<div class="kv-row"><span class="kv-key">H1</span><span class="kv-value">' + esc(d.h1 || "—") + "</span></div>" +
          '<div class="kv-row"><span class="kv-key">Headings</span><span class="kv-value">' + esc(d.headings || "—") + "</span></div>" +
          '<div class="kv-row"><span class="kv-key">Canonical</span><span class="kv-value mono">' + esc(d.canonical || "—") + "</span></div>" +
          '<div class="kv-row"><span class="kv-key">Internal Links</span><span class="kv-value">' + (d.internalLinks || "—") + "</span></div>" +
        "</div>" +
        '<div class="detail-card">' +
          '<h3 class="card-sub">Performance</h3>' +
          '<div class="kv-row"><span class="kv-key">LCP</span><span class="kv-value perf-score">' + esc(d.lcp || "—") + "</span></div>" +
          '<div class="kv-row"><span class="kv-key">CLS</span><span class="kv-value perf-score">' + esc(d.cls || "—") + "</span></div>" +
          '<div class="kv-row"><span class="kv-key">INP</span><span class="kv-value perf-score">' + esc(d.inp || "—") + "</span></div>" +
          '<div class="kv-row"><span class="kv-key">FCP</span><span class="kv-value perf-score">' + esc(d.fcp || "—") + "</span></div>" +
          '<div class="kv-row"><span class="kv-key">Resources</span><span class="kv-value">' + esc(d.resources || "—") + "</span></div>" +
        "</div>" +
      "</div>" +
      '<div class="detail-grid">' +
        '<div class="detail-card">' +
          '<h3 class="card-sub">Issues (' + pageIssues.length + ")</h3>" +
          '<div class="page-issues-list">' +
            pageIssues.map(function (pi) {
              var sev = SEV[pi.severity];
              var match = appState.issues.filter(function (x) { return x.title.toLowerCase() === pi.title.toLowerCase(); })[0];
              var link = match ? "#/issue/" + match.id : "#/issues";
              return '<div class="page-issue-item" data-href="' + link + '"><span>' + esc(pi.title) + '</span><span class="badge ' + sev.badge + '">' + sev.label + "</span></div>";
            }).join("") +
          "</div>" +
        "</div>" +
        '<div class="detail-card">' +
          '<h3 class="card-sub">AI Recommendations</h3>' +
          '<ul class="ai-rec-list">' + (d.ai || []).map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ul>" +
        "</div>" +
      "</div>";

    $$(".page-issue-item").forEach(function (item) {
      item.addEventListener("click", function () { location.hash = item.getAttribute("data-href"); });
    });

    var askPageBtn = $("#askPageBtn");
    if (askPageBtn) askPageBtn.addEventListener("click", function () {
      appState.pendingAsk = "Tell me about the page: " + path;
      location.hash = "#/advisor";
    });
  }

  /* ------------------------------------------------------------------------
     11. AI Advisor
      ------------------------------------------------------------------------ */
  var chatSeeded = false;
  var advisorBusy = false;

  function renderAdvisor() {
    var emptyEl = $("#advisorEmpty");
    var errorEl = $("#advisorError");
    var liveEl = $("#advisorLive");

    if (appState.status === "none") {
      var es = D.ai.emptyState;
      emptyEl.querySelector(".advisor-empty-title").textContent = es.title;
      emptyEl.querySelector(".advisor-empty-text").textContent = es.text;
      emptyEl.querySelector("#advisorAnalyzeBtn").lastChild.textContent = " " + es.cta;
      emptyEl.hidden = false;
      errorEl.hidden = true;
      liveEl.hidden = true;
      return;
    }

    emptyEl.hidden = true;
    errorEl.hidden = true;
    liveEl.hidden = false;

    renderAdvisorContext();
    renderSuggestions();
    $("#chatMetadata").textContent = D.ai.identity.name + " — " + D.ai.identity.role + " · " + D.ai.chat.metadata;
    if (!chatSeeded) {
      chatSeeded = true;
      var welcome = D.ai.chat.welcome;
      var msg = addChatMessage("ai", "");
      appendAIReply(msg, { intro: welcome.intro.replace("{site}", appState.website), metrics: welcome.metrics, note: welcome.note, actions: welcome.actions }, true);
    }
    if (appState.pendingAsk) {
      $("#advisorInput").value = appState.pendingAsk;
      appState.pendingAsk = "";
      askAdvisor();
    }
  }

  function renderAdvisorContext() {
    var label = $("#advisorContext").querySelector(".advisor-context-label");
    if (label) label.textContent = D.ai.chat.contextLabel;
    updateSiteLabels();
  }

  function renderSuggestions() {
    $("#advisorChips").innerHTML = D.ai.chat.suggestions.map(function (s) {
      return '<button class="advisor-chip" data-q="' + esc(s) + '">' + esc(s) + "</button>";
    }).join("");
  }

  function addChatMessage(role, html) {
    var win = $("#advisorMessages");
    var msg = document.createElement("div");
    msg.className = "chat-msg " + role;
    var avatar = document.createElement("span");
    avatar.className = "chat-avatar" + (role === "ai" ? " ai-avatar" : "");
    if (role === "user") avatar.textContent = "JD";
    avatar.setAttribute("aria-hidden", "true");
    var bubble = document.createElement("div");
    bubble.className = "chat-bubble";
    if (html) bubble.innerHTML = html;
    else bubble.textContent = "";
    msg.appendChild(avatar);
    msg.appendChild(bubble);
    win.appendChild(msg);
    win.scrollTop = win.scrollHeight;
    return bubble;
  }

  function addThinkingIndicator() {
    var win = $("#advisorMessages");
    var msg = document.createElement("div");
    msg.className = "chat-msg ai";
    var avatar = document.createElement("span");
    avatar.className = "chat-avatar ai-avatar";
    avatar.setAttribute("aria-hidden", "true");
    var bubble = document.createElement("div");
    bubble.className = "chat-bubble chat-thinking";
    bubble.innerHTML = '<span class="think-orb" aria-hidden="true"></span><span class="think-label">' + esc(D.ai.chat.thinking[0]) + "</span>";
    msg.appendChild(avatar);
    msg.appendChild(bubble);
    win.appendChild(msg);
    win.scrollTop = win.scrollHeight;

    var steps = D.ai.chat.thinking;
    var i = 0;
    var timer = null;
    if (!reduceMotion) {
      timer = setInterval(function () {
        i = (i + 1) % steps.length;
        bubble.querySelector(".think-label").textContent = steps[i];
      }, 800);
    }
    return {
      el: msg,
      stop: function () { if (timer) clearInterval(timer); }
    };
  }

  function typeText(el, text, done) {
    if (reduceMotion) { el.textContent = text; if (done) done(); return; }
    var i = 0;
    var win = $("#advisorMessages");
    (function tick() {
      if (i <= text.length) {
        el.textContent = text.slice(0, i) + (i < text.length ? "▍" : "");
        i += 1;
        win.scrollTop = win.scrollHeight;
        setTimeout(tick, 14);
      } else if (done) done();
    })();
  }

  function replyBlock(html, delay) {
    return '<div class="reply-block" style="animation-delay:' + delay + 'ms">' + html + "</div>";
  }

  function metricHTML(metric) {
    var tone = metric.tone || "neutral";
    return '<span class="reply-metric tone-' + tone + '"><span class="reply-metric-label">' + esc(metric.label) + '</span><strong>' + esc(metric.value) + "</strong></span>";
  }

  function actionsHTML(actions) {
    return actions.map(function (a) {
      var style = a.style === "primary" ? "btn-primary" : a.style === "link" ? "btn-link" : "btn-ghost";
      return '<a class="btn btn-sm ' + style + '" href="' + esc(a.href) + '">' + esc(a.label) + "</a>";
    }).join("");
  }

  function appendAIReply(bubble, reply, instant) {
    if (reply.intro) {
      bubble.innerHTML += replyBlock('<p class="reply-intro">' + esc(reply.intro) + "</p>", instant ? 0 : 0);
    }
    if (reply.metrics) {
      bubble.innerHTML += replyBlock('<div class="reply-metrics">' + reply.metrics.map(metricHTML).join("") + "</div>", instant ? 0 : 40);
    }
    if (reply.steps) {
      bubble.innerHTML += replyBlock('<ol class="reply-steps">' + reply.steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>", instant ? 0 : 100);
    }
    if (reply.note) {
      bubble.innerHTML += replyBlock('<p class="reply-note">' + esc(reply.note) + "</p>", instant ? 0 : 160);
    }
    if (reply.actions) {
      bubble.innerHTML += replyBlock('<div class="reply-actions">' + actionsHTML(reply.actions) + "</div>", instant ? 0 : 220);
    }
    bubble.innerHTML += '<p class="ai-reply-meta">' + esc(D.ai.chat.metadata) + "</p>";
    $("#advisorMessages").scrollTop = $("#advisorMessages").scrollHeight;
  }

  function showAdvisorError() {
    var emptyEl = $("#advisorEmpty");
    var errorEl = $("#advisorError");
    var liveEl = $("#advisorLive");
    var es = D.ai.errorState;
    errorEl.querySelector(".advisor-error-title").textContent = es.title;
    errorEl.querySelector(".advisor-error-text").textContent = es.text;
    errorEl.querySelector("#advisorRetryBtn").textContent = es.cta;
    liveEl.hidden = true;
    emptyEl.hidden = true;
    errorEl.hidden = false;
  }

  function retryAdvisor() {
    var errorEl = $("#advisorError");
    var liveEl = $("#advisorLive");
    errorEl.hidden = true;
    if (appState.status === "none") {
      $("#advisorEmpty").hidden = false;
      return;
    }
    liveEl.hidden = false;
    toast("AI Advisor reconnected (demo)", "success");
    $("#advisorInput").focus();
  }

  function askAdvisor() {
    var input = $("#advisorInput");
    var question = input.value.trim();
    if (!question || advisorBusy) return;
    advisorBusy = true;
    input.disabled = true;
    $("#advisorSend").disabled = true;

    addChatMessage("user", null).textContent = question;
    input.value = "";
    var thinking = addThinkingIndicator();

    API.sendAIMessage(question).then(function (reply) {
      thinking.stop();
      thinking.el.remove();
      if (reply.error) {
        advisorBusy = false;
        input.disabled = false;
        $("#advisorSend").disabled = false;
        showAdvisorError();
        return;
      }
      var bubble = addChatMessage("ai", null);

      function finish() {
        advisorBusy = false;
        input.disabled = false;
        $("#advisorSend").disabled = false;
        input.focus();
      }

      if (reply.intro) {
        var introEl = document.createElement("p");
        introEl.className = "reply-intro";
        bubble.appendChild(introEl);
        typeText(introEl, reply.intro, function () {
          appendAIReply(bubble, { metrics: reply.metrics, steps: reply.steps, note: reply.note, actions: reply.actions }, false);
          finish();
        });
      } else {
        appendAIReply(bubble, reply, true);
        finish();
      }
    });
  }

  $("#advisorSend").addEventListener("click", askAdvisor);
  $("#advisorInput").addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); askAdvisor(); }
  });
  $("#advisorChips").addEventListener("click", function (e) {
    var chip = e.target.closest(".advisor-chip");
    if (chip) { $("#advisorInput").value = chip.getAttribute("data-q"); askAdvisor(); }
  });
  $("#advisorAnalyzeBtn").addEventListener("click", function () {
    location.hash = "#/dashboard";
    if (appState.status === "none") {
      $("#emptyUrl").focus();
    }
  });
  $("#advisorRetryBtn").addEventListener("click", retryAdvisor);

  /* ------------------------------------------------------------------------
     12. Growth plan
      ------------------------------------------------------------------------ */
  function renderGrowthPlan() {
    var p = planProgress();
    $("#planTotalBadge").textContent = p.done + " / " + p.total + " actions completed";
    $("#planTotalFill").style.width = p.pct + "%";
    $("#planViewSub").textContent = D.ai.growthPlan.subheading;
    animateScore($("#planTotalPct"), p.pct, 900, "% Complete");

    $("#planDetailList").innerHTML = appState.plan.map(function (t) {
      var isDone = t.status === "done";
      return '<article class="plan-day-card ' + t.status + '">' +
        '<div><span class="plan-day-label">Day ' + t.day + "</span></div>" +
        "<div>" +
          '<h3 class="plan-day-title">' + esc(t.title) + "</h3>" +
          '<p class="plan-day-reason">' + esc(t.reason) + "</p>" +
          '<div class="plan-day-tags">' +
            '<span class="plan-day-tag">Impact: <strong>' + esc(t.impact) + "</strong></span>" +
            '<span class="plan-day-tag">Difficulty: <strong>' + esc(t.difficulty) + "</strong></span>" +
          "</div>" +
          '<p class="plan-day-reason" style="margin-top:8px"><strong>Recommended action:</strong> ' + esc(t.action) + "</p>" +
        "</div>" +
        '<div class="plan-day-side">' +
          '<span class="status-badge ' + (isDone ? "status-resolved" : "status-open") + '">' + (isDone ? "Completed" : "Pending") + "</span>" +
          '<button class="btn btn-ghost btn-sm" data-toggle-plan="' + t.day + '">' + (isDone ? "Undo" : "Mark Complete") + "</button>" +
        "</div>" +
      "</article>";
    }).join("");
  }

  $("#planDetailList").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-toggle-plan]");
    if (!btn) return;
    var day = parseInt(btn.getAttribute("data-toggle-plan"), 10);
    API.togglePlanTask(day).then(function () {
      renderGrowthPlan();
      addActivity("Growth plan progress updated", "Just now", "ok");
      toast("Growth plan updated", "success");
    });
  });

  /* ------------------------------------------------------------------------
     13. Reports + modal
      ------------------------------------------------------------------------ */
  function reportContent(report) {
    var critical = appState.issues.filter(function (i) { return i.severity === "critical" && i.status !== "Resolved"; });
    var priorities = D.priorities.slice(0, 3).map(issueById).filter(Boolean);
    var p = planProgress();
    return '<div class="report-scores">' +
      '<div class="report-score-box"><strong>' + report.score + "</strong><span>Growth Score</span></div>" +
      '<div class="report-score-box"><strong>74</strong><span>Performance</span></div>' +
      '<div class="report-score-box"><strong>86</strong><span>SEO</span></div></div>' +
      '<p class="report-section-title">Critical Issues</p>' +
      (critical.length ? critical.map(function (i) {
        return '<div class="report-line"><span>' + esc(i.title) + '</span><span class="sev-critical">' + i.affectedPages + " pages</span></div>";
      }).join("") : '<div class="report-line"><span>No open critical issues</span><span class="sev-good">All clear</span></div>') +
      '<p class="report-section-title">Priority Actions</p>' +
      (priorities.length ? priorities.map(function (i) {
        return '<div class="report-line"><span>' + esc(i.title) + '</span><span class="sev-high">' + i.priorityScore + "/100</span></div>";
      }).join("") : '<div class="report-line"><span>No priority actions</span><span>—</span></div>') +
      '<p class="report-section-title">Growth Plan</p>' +
      '<div class="report-line"><span>Progress</span><span>' + p.done + " of " + p.total + " actions completed (" + p.pct + "%)</span></div>" +
      '<div class="report-line"><span>Next Step</span><span>' + esc(appState.plan[p.done] ? appState.plan[p.done].title : "All steps complete") + "</span></div>" +
      '<div class="report-line"><span>Generated</span><span>' + report.date + "</span></div>";
  }

  function openReport(id) {
    var report = appState.reports.filter(function (r) { return r.id === id; })[0];
    if (!report) return;
    $("#reportModalTitle").textContent = report.title + " — " + report.date;
    $("#reportModalContent").innerHTML = reportContent(report);
    openModal("reportModal");
  }

  function renderReports() {
    $("#reportsList").innerHTML = appState.reports.map(function (r) {
      return '<article class="report-card">' +
        '<div class="report-card-head">' +
          '<span class="report-icon">' + ICONS.report + "</span>" +
          "<div>" +
            '<p class="report-title">' + esc(r.title) + "</p>" +
            '<p class="report-date">' + esc(r.date) + " · Score: " + r.score + "</p>" +
          "</div>" +
        "</div>" +
        '<div class="report-actions">' +
          '<button class="btn btn-ghost btn-sm" data-view="' + r.id + '">View Report</button>' +
          '<button class="btn btn-primary btn-sm" data-pdf="' + r.id + '">Generate PDF</button>' +
        "</div></article>";
    }).join("");
    if (!appState.reports.length) {
      $("#reportsList").innerHTML = '<p class="list-empty">No reports yet. Run an audit to generate your first report.</p>';
    }
  }

  $("#reportsList").addEventListener("click", function (e) {
    var viewBtn = e.target.closest("[data-view]");
    var pdfBtn = e.target.closest("[data-pdf]");
    if (viewBtn) openReport(parseInt(viewBtn.getAttribute("data-view"), 10));
    if (pdfBtn) toast("PDF report generated (demo)", "success");
  });

  $("#reportModalClose").addEventListener("click", function () { closeModal($("#reportModal")); });
  $("#reportModalPdf").addEventListener("click", function () {
    toast("PDF downloaded (demo)", "success");
    closeModal($("#reportModal"));
  });

  $("#newReportBtn").addEventListener("click", function () {
    API.addReport().then(function (report) {
      appState.reports.unshift(report);
      renderReports();
      toast("New report generated", "success");
    });
  });

  /* ------------------------------------------------------------------------
     14. Settings & theme
      ------------------------------------------------------------------------ */
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    appState.theme = theme;
    $$("[data-theme-btn]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-theme-btn") === theme);
    });
  }

  function loadPrefs() {
    var prefs = {};
    try { prefs = JSON.parse(localStorage.getItem(LS_PREFS) || "{}"); } catch (e) { prefs = {}; }
    return prefs;
  }

  function setInputsFromPrefs() {
    var prefs = loadPrefs();
    $$("[data-pref]").forEach(function (el) {
      var key = el.getAttribute("data-pref");
      if (key in prefs) {
        if (el.type === "checkbox") el.checked = !!prefs[key];
        else el.value = prefs[key];
      }
    });
  }

  function savePrefs(group) {
    var prefs = loadPrefs();
    $$("[data-pref]").forEach(function (el) {
      var key = el.getAttribute("data-pref");
      if (el.type === "checkbox") prefs[key] = el.checked;
      else prefs[key] = el.value;
    });
    localStorage.setItem(LS_PREFS, JSON.stringify(prefs));

    if (group === "website") {
      var url = $("#setUrl").value.trim();
      if (/^https?:\/\//i.test(url)) {
        API.connectWebsite(url).then(function (site) {
          appState.website = site;
          updateSiteLabels();
        });
      }
    }
    toast("Settings saved", "success");
  }

  function renderSettings() {
    applyTheme(appState.theme);
    setInputsFromPrefs();
  }

  document.addEventListener("click", function (e) {
    var themeBtn = e.target.closest("[data-theme-btn]");
    if (themeBtn) {
      applyTheme(themeBtn.getAttribute("data-theme-btn"));
      return;
    }
    var saveBtn = e.target.closest("[data-save]");
    if (saveBtn) {
      var group = saveBtn.getAttribute("data-save");
      if (group === "appearance") {
        localStorage.setItem(LS_THEME, appState.theme);
        toast("Appearance saved", "success");
      } else {
        savePrefs(group);
      }
    }
  });

  /* ------------------------------------------------------------------------
     14b. Help & Support
      ------------------------------------------------------------------------ */
  var helpData = { guides: [], faqs: [], troubleshooting: [] };

  function openHelpArticle(article, kind) {
    $("#helpModalTitle").textContent = article.title || article.q || "Help Article";
    var html = "";
    if (article.summary) {
      html += '<p class="help-article-summary">' + esc(article.summary) + "</p>";
    }
    if (article.q) {
      html += '<p class="help-article-summary">' + esc(article.q) + "</p>";
    }
    if (article.steps && article.steps.length) {
      html += '<ol class="help-article-steps">';
      for (var i = 0; i < article.steps.length; i++) {
        html += "<li>" + esc(article.steps[i]) + "</li>";
      }
      html += "</ol>";
    }
    if (article.tips) {
      html += '<p class="help-article-tips">' + esc(article.tips) + "</p>";
    }
    if (article.a) {
      html += '<p class="help-article-answer">' + esc(article.a) + "</p>";
    }
    $("#helpModalBody").innerHTML = html;
    openModal("helpModal");
  }

  function helpSearchIndex() {
    var items = document.querySelectorAll('[data-help-title]');
    for (var i = 0; i < items.length; i++) {
      items[i].setAttribute(
        "data-help-search",
        (items[i].getAttribute("data-help-title") || "") + " " +
        (items[i].getAttribute("data-help-summary") || "") + " " +
        (items[i].textContent || "")
      );
    }
  }

  function applyHelpFilter(query) {
    var q = query.toLowerCase();
    var items = document.querySelectorAll('[data-help-search]');
    var visible = 0;
    for (var i = 0; i < items.length; i++) {
      var match = !q || (items[i].getAttribute("data-help-search") || "").toLowerCase().indexOf(q) !== -1;
      items[i].hidden = !match;
      if (match) visible++;
    }
    $("#helpNoResults").hidden = visible !== 0;
  }

  function renderHelp() {
    API.getHelpData().then(function (data) {
      helpData = data;

      var guidesHtml = "";
      for (var i = 0; i < data.guides.length; i++) {
        var g = data.guides[i];
        guidesHtml +=
          '<button type="button" class="help-guide-card" data-guide="' + esc(g.id) + '" data-help-title="' + esc(g.title) + '" data-help-summary="' + esc(g.summary) + '">' +
            '<h3 class="help-guide-title">' + esc(g.title) + "</h3>" +
            '<p class="help-guide-summary">' + esc(g.summary) + "</p>" +
            '<span class="help-guide-meta"><span class="help-guide-min">' + esc(g.min) + "</span> Read guide</span>" +
          "</button>";
      }
      $("#helpGuides").innerHTML = guidesHtml;

      var faqHtml = "";
      for (var j = 0; j < data.faqs.length; j++) {
        var f = data.faqs[j];
        faqHtml +=
          '<div class="help-faq-item" data-help-title="' + esc(f.q) + '" data-help-summary="' + esc(f.a) + '">' +
            '<button type="button" class="help-faq-btn" aria-expanded="false" aria-controls="helpFaqPanel' + j + '" data-faq="' + esc(f.id) + '">' +
              '<span class="help-faq-q">' + esc(f.q) + "</span>" +
              '<svg class="help-faq-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>' +
            "</button>" +
            '<div class="help-faq-panel" id="helpFaqPanel' + j + '" hidden><p class="help-faq-a">' + esc(f.a) + "</p></div>" +
          "</div>";
      }
      $("#helpFaq").innerHTML = faqHtml;

      var troubleHtml = "";
      for (var k = 0; k < data.troubleshooting.length; k++) {
        var t = data.troubleshooting[k];
        troubleHtml +=
          '<div class="help-trouble-item" data-help-title="' + esc(t.title) + '" data-help-summary="' + esc(t.summary) + '">' +
            '<button type="button" class="help-trouble-btn" aria-expanded="false" aria-controls="helpTroublePanel' + k + '" data-trouble="' + esc(t.id) + '">' +
              '<span class="help-trouble-q"><strong>' + esc(t.title) + "</strong><small>" + esc(t.summary) + "</small></span>" +
              '<svg class="help-trouble-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>' +
            "</button>" +
            '<div class="help-trouble-panel" id="helpTroublePanel' + k + '" hidden>' +
              '<ol class="help-article-steps">' +
              t.steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") +
              "</ol>" +
            "</div>" +
          "</div>";
      }
      $("#helpTrouble").innerHTML = troubleHtml;

      helpSearchIndex();
      var input = $("#helpSearchInput");
      if (input && input.value) applyHelpFilter(input.value);
    });
  }

  function askHelpQuestion(question) {
    var q = (question || "").trim();
    if (!q) return;
    var answer = $("#helpAskAnswer");
    answer.hidden = false;
    answer.innerHTML = '<div class="help-answer-think"><span class="help-answer-spinner" aria-hidden="true"></span><span>WebGrowth AI is thinking…</span></div>';
    API.askHelp(q).then(function (text) {
      answer.innerHTML =
        '<div class="help-answer-q">' + esc(q) + "</div>" +
        '<div class="help-answer-text">' + esc(text) + "</div>";
    });
  }

  document.addEventListener("click", function (e) {
    var suggestion = e.target.closest("[data-suggestion]");
    if (suggestion) {
      var q = suggestion.getAttribute("data-suggestion");
      $("#helpAskInput").value = q;
      askHelpQuestion(q);
      return;
    }
    var guide = e.target.closest("[data-guide]");
    if (guide) {
      var g = helpData.guides.filter(function (x) { return x.id === guide.getAttribute("data-guide"); })[0];
      if (g) openHelpArticle(g, "guide");
      return;
    }
    var faqBtn = e.target.closest("[data-faq]");
    if (faqBtn) {
      var panel = document.getElementById(faqBtn.getAttribute("aria-controls"));
      if (!panel) return;
      var open = !panel.hidden;
      panel.hidden = open;
      faqBtn.setAttribute("aria-expanded", String(!open));
      return;
    }
    var troubleBtn = e.target.closest("[data-trouble]");
    if (troubleBtn) {
      var tPanel = document.getElementById(troubleBtn.getAttribute("aria-controls"));
      if (!tPanel) return;
      var tOpen = !tPanel.hidden;
      tPanel.hidden = tOpen;
      troubleBtn.setAttribute("aria-expanded", String(!tOpen));
    }
  });

  $("#helpAskBtn").addEventListener("click", function () {
    askHelpQuestion($("#helpAskInput").value);
  });

  $("#helpAskInput").addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      askHelpQuestion(this.value);
    }
  });

  $("#helpSearchInput").addEventListener("input", function () {
    applyHelpFilter(this.value);
  });

  $("#helpModalClose").addEventListener("click", function () {
    closeModal($("#helpModal"));
  });

  $("#helpContactBtn").addEventListener("click", function () {
    toast("Support contact information will be available soon.", "info");
  });

  $("#helpDocsBtn").addEventListener("click", function () {
    toast("Documentation is coming soon. Use the quick help guides above.", "info");
  });

  /* ------------------------------------------------------------------------
     15. Init
      ------------------------------------------------------------------------ */
  function init() {
    applyTheme(appState.theme);
    applySidebarCollapsed(localStorage.getItem(LS_COLLAPSED) === "1");

    API.getWebsite().then(function (site) {
      if (site) {
        return API.getAudit().then(function (audit) {
          appState.website = site;
          appState.audit = audit;
          appState.status = audit ? "completed" : "connected";
          return Promise.all([
            API.getIssues(),
            API.getPages(),
            API.getGrowthPlan(),
            API.getReports(),
            API.getNotifications(),
            API.getScores()
          ]).then(function (results) {
            appState.issues = results[0];
            appState.pages = results[1];
            appState.plan = results[2];
            appState.reports = results[3];
            appState.notifications = results[4];
            appState.scores = results[5];
          });
        });
      }
      return null;
    }).then(function () {
      renderNotifications();
      updateSiteLabels();
      updateDashboardStates();
      if (!location.hash) location.hash = "#/dashboard";
      route();
    });
  }

  init();
})();