/* ==========================================================================
   WebGrowth AI — Dashboard Scripts
   Modules:
   1. State, helpers & dataset access
   2. Router & view switching
   3. Sidebar, mobile menu, topbar, notifications
   4. Search
   5. Empty state + scan simulation
   6. Dashboard renderers (categories, AI summary, AI insights, priorities)
   7. Trend chart
   8. Issues + filters + issue detail
   9. Pages + page detail
   10. AI Advisor (mock AI — data in D.ai.chat)
   11. Growth plan
   12. Reports + modal
   13. Settings & theme
   14. Init
   ========================================================================== */
(function () {
  "use strict";

var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var LS_WEBSITE = "wga_website";
  var LS_THEME = "wga_theme";
  var DEFAULT_WEBSITE = "mybusiness.com";
  var D = window.WGA_DATA;

  /* ------------------------------------------------------------------------
     1. State, helpers & dataset access
      ------------------------------------------------------------------------ */
  if (!localStorage.getItem(LS_WEBSITE)) localStorage.setItem(LS_WEBSITE, DEFAULT_WEBSITE);

  var state = {
    website: localStorage.getItem(LS_WEBSITE) || DEFAULT_WEBSITE,
    lastScan: "Today, 7:42 PM",
    theme: localStorage.getItem(LS_THEME) || "dark",
    filters: { severity: "all", category: "all", search: "" },
    range: "7d",
    pendingAsk: ""
  };

  function $(sel, root) { return (root || document).querySelector(sel); }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function toast(message, type) {
    var wrap = $("#toastWrap");
    var t = document.createElement("div");
    t.className = "toast " + (type || "info");
    t.innerHTML = '<span class="toast-icon"></span><span>' + esc(message) + "</span>";
    wrap.appendChild(t);
    setTimeout(function () {
      t.classList.add("out");
      setTimeout(function () { t.remove(); }, 300);
    }, 3200);
  }

  function deriveDomain(url) {
    return url.replace(/^https?:\/\//i, "").replace(/\/.*$/, "").replace(/^www\./i, "");
  }

  function statusOf(score) {
    if (score >= 90) return { text: "Excellent", cls: "excellent" };
    if (score >= 80) return { text: "Good", cls: "good" };
    if (score >= 70) return { text: "Needs Attention", cls: "attention" };
    return { text: "At Risk", cls: "poor" };
  }

  function issueById(id) {
    return D.issues.filter(function (x) { return x.id === id; })[0];
  }

  var ICONS = {
    seo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
    technical: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4L14.5 12l-2.5-2.5 2.7-3.2z"/></svg>',
    performance: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8z"/></svg>',
    accessibility: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>',
    ai: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="9" width="16" height="11" rx="2"/><path d="M12 4v5M8 9V7a4 4 0 0 1 8 0v2"/></svg>',
    report: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>'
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

  /* ------------------------------------------------------------------------
     2. Router & view switching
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
    { id: "view-settings", title: "Settings" }
  ];

  function showView(id) {
    VIEWS.forEach(function (v) {
      var el = document.getElementById(v.id);
      if (el) el.classList.toggle("active", v.id === id);
    });
    $("#pageTitle").textContent = VIEWS.filter(function (v) { return v.id === id; })[0].title;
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
    document.querySelectorAll(".nav-item[data-route]").forEach(function (item) {
      item.classList.toggle("active", item.getAttribute("data-route") === routeName);
    });
  }

  function route() {
    var parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    var view = parts[0] || "dashboard";

    if (!state.website) {
      if (view === "advisor") {
        showView("view-advisor");
        setActiveNav("advisor");
        renderAdvisor();
        updateSiteLabels();
        closeMobileNav();
        return;
      }
      showView("view-empty");
      setActiveNav("");
      updateSiteLabels();
      return;
    }

    var normalized;
    switch (view) {
      case "issues":
        state.filters.severity = "all";
        normalized = normalizeCategory(parts[1]);
        state.filters.category = normalized;
        document.querySelectorAll("#categoryFilter .chip").forEach(function (c) {
          c.classList.toggle("active", c.getAttribute("data-cat") === normalized);
        });
        document.querySelectorAll("#severityFilter .seg-btn").forEach(function (b) {
          b.classList.toggle("active", b.getAttribute("data-sev") === "all");
        });
        showView("view-issues");
        renderIssues();
        break;
      case "issue":
        renderIssueDetail(parseInt(parts[1], 10));
        break;
      case "pages":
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
     3. Sidebar, mobile menu, topbar, notifications
     ------------------------------------------------------------------------ */
  function closeMobileNav() {
    $("#sidebar").classList.remove("open");
    $("#sidebarOverlay").classList.remove("open");
    $("#menuBtn").classList.remove("open");
    document.body.classList.remove("no-scroll");
  }

  $("#menuBtn").addEventListener("click", function () {
    var open = $("#sidebar").classList.toggle("open");
    $("#sidebarOverlay").classList.toggle("open", open);
    this.classList.toggle("open", open);
    document.body.classList.toggle("no-scroll", open);
  });

  $("#sidebarOverlay").addEventListener("click", closeMobileNav);

  document.querySelectorAll(".nav-item[data-route]").forEach(function (item) {
    item.addEventListener("click", function () { setTimeout(closeMobileNav, 60); });
  });

  $("#logoutBtn").addEventListener("click", function (e) {
    e.preventDefault();
    toast("Logged out (demo)", "info");
    setTimeout(function () { window.location.href = "../index.html"; }, 700);
  });

  $("#helpLink").addEventListener("click", function (e) {
    e.preventDefault();
    toast("Help center coming soon (demo)", "info");
  });

  var notifBtn = $("#notifBtn");
  var notifDropdown = $("#notifDropdown");

  function renderNotifications() {
    $("#notifList").innerHTML = D.notifications.map(function (n) {
      var color = n.type === "critical" ? "var(--red)" : "var(--green)";
      return '<li class="notif-item">' +
        '<span class="notif-item-icon" style="background:' + color + '"></span>' +
        "<div><p class=\"notif-item-title\">" + esc(n.title) + "</p><p class=\"notif-item-time\">" + esc(n.time) + "</p></div>" +
        "</li>";
    }).join("");
  }

  notifBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    notifDropdown.classList.toggle("open");
  });

  document.addEventListener("click", function (e) {
    if (!notifDropdown.contains(e.target) && e.target !== notifBtn) {
      notifDropdown.classList.remove("open");
    }
  });

  $("#siteSelector").addEventListener("click", function () {
    toast(state.website ? "Website: " + state.website + " — 1 website connected (demo)" : "No website connected yet", "info");
  });

  function updateSiteLabels() {
    $("#siteSelectorName").textContent = state.website || "No website";
    $("#controlWebsite").textContent = state.website || "—";
    $("#controlLastScan").textContent = state.lastScan;
  }

  /* ------------------------------------------------------------------------
     4. Search
     ------------------------------------------------------------------------ */
  var topSearch = $("#topSearch");

  function handleSearch() {
    state.filters.search = topSearch.value.trim().toLowerCase();
    if ($("#view-issues").classList.contains("active")) renderIssues();
    else if ($("#view-pages").classList.contains("active")) renderPages();
  }

  topSearch.addEventListener("input", handleSearch);
  topSearch.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !$("#view-issues").classList.contains("active") && !$("#view-pages").classList.contains("active")) {
      location.hash = "#/issues";
      handleSearch();
    }
  });

  /* ------------------------------------------------------------------------
     5. Empty state + scan simulation
     ------------------------------------------------------------------------ */
  var scanOverlay = $("#scanOverlay");
  var scanStepsEl = $("#scanSteps");
  var scanProgressFill = $("#scanProgressFill");
  var scanProgressLabel = $("#scanProgressLabel");
  var scanTitle = $("#scanTitle");
  var scanning = false;

  function startScan(callback) {
    if (scanning) return;
    scanning = true;

    scanTitle.textContent = "Website Audit In Progress";
    scanStepsEl.innerHTML = D.scanSteps.map(function (s) {
      return '<li class="scan-step"><span class="step-icon"></span><span>' + esc(s) + "</span></li>";
    }).join("");
    scanProgressFill.style.width = "0%";
    scanProgressLabel.textContent = "0%";
    scanOverlay.classList.add("open");
    document.body.classList.add("no-scroll");

    var scanBtn = $("#scanBtn");
    var exportBtn = $("#exportBtn");
    if (scanBtn) { scanBtn.disabled = true; scanBtn.classList.add("is-scanning"); }
    if (exportBtn) exportBtn.disabled = true;

    var len = D.scanSteps.length;
    var stepMs = reduceMotion ? 120 : 850;
    var i = 0;

    function paint() {
      var stepEls = scanStepsEl.children;
      for (var s = 0; s < len; s++) {
        stepEls[s].className = s < i ? "scan-step done" : s === i ? "scan-step active" : "scan-step";
        stepEls[s].querySelector(".step-icon").textContent = s < i ? "✓" : s === i ? "●" : "○";
      }
      var pct = Math.round((i / len) * 100);
      scanProgressFill.style.width = pct + "%";
      scanProgressLabel.textContent = pct + "%";
      if (scanBtn) scanBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6"/></svg>Scanning Website... ' + pct + "%";
    }

    function tick() {
      paint();
      if (i >= len) setTimeout(finish, 350);
      else { i += 1; setTimeout(tick, stepMs); }
    }

    function finish() {
      scanOverlay.classList.remove("open");
      document.body.classList.remove("no-scroll");
      scanning = false;
      if (scanBtn) {
        scanBtn.disabled = false;
        scanBtn.classList.remove("is-scanning");
        scanBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6"/></svg>Scan Website';
      }
      if (exportBtn) exportBtn.disabled = false;
      state.lastScan = "Just now";
      updateSiteLabels();
      toast("Audit completed — your website has been scored", "success");
      if (callback) callback();
    }

    tick();
  }

  // Empty state flow
  var emptyForm = $("#emptyForm");
  var emptyUrl = $("#emptyUrl");

  emptyForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var value = emptyUrl.value.trim();
    if (!/^https?:\/\//.test(value)) {
      emptyUrl.classList.add("error");
      emptyUrl.focus();
      return;
    }
    emptyUrl.classList.remove("error");
    state.website = deriveDomain(value);
    localStorage.setItem(LS_WEBSITE, state.website);
    startScan(function () { route(); });
  });

  emptyUrl.addEventListener("input", function () { emptyUrl.classList.remove("error"); });

  $("#scanBtn").addEventListener("click", function () {
    startScan(function () { route(); });
  });

  $("#exportBtn").addEventListener("click", function () {
    toast("Report exported as PDF (demo)", "success");
  });

  $("#planRescanBtn").addEventListener("click", function () {
    startScan(function () { route(); });
  });

  /* ------------------------------------------------------------------------
     6. Dashboard renderers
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
    $("#categoryCards").innerHTML = D.categories.map(function (c) {
      var st = statusOf(c.score);
      return '<div class="cat-card">' +
        '<div class="cat-card-head"><span class="cat-icon">' + ICONS[c.key] + '</span><span class="cat-score">' + c.score + '<small>/100</small></span></div>' +
        '<span class="cat-name">' + esc(c.label) + "</span>" +
        '<span class="cat-status ' + st.cls + '">' + st.text + "</span>" +
        '<span class="cat-bar"><span data-w="' + c.score + '"></span></span>' +
        '<a class="cat-detail" href="#/issues/' + esc(c.key) + '">View Details</a>' +
        "</div>";
    }).join("");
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
            '<button class="btn btn-ghost btn-sm" data-plan-issue="' + iss.id + '">Add to Growth Plan</button>' +
          "</div>" +
        "</div>" +
      "</article>";
    }).join("");
    animatePrioRings();
  }

  function animatePrioRings() {
    document.querySelectorAll("#priorityList .prio-ring").forEach(function (ring) {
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
      state.pendingAsk = "Tell me more about: " + issueById(parseInt(askBtn.getAttribute("data-ask-issue"), 10)).title;
      location.hash = "#/advisor";
      return;
    }
    var planBtn = e.target.closest("[data-plan-issue]");
    if (planBtn) {
      var iss = issueById(parseInt(planBtn.getAttribute("data-plan-issue"), 10));
      toast("Added to growth plan: " + iss.title + " (demo)", "success");
    }
  });

  function renderIssueCounts() {
    var bySev = { critical: 0, high: 0, medium: 0, low: 0 };
    var byCat = {};
    D.issues.forEach(function (i) {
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
    var rows = D.pages.filter(function (p) { return p.priority !== "low"; });
    $("#topPages").innerHTML = rows.map(function (p) {
      var sev = SEV[p.priority];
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

  function renderPlanOverview() {
    var done = D.plan.filter(function (t) { return t.status === "done"; }).length;
    var pct = Math.round((done / D.plan.length) * 100);
    $("#planMeta").textContent = done + " / " + D.plan.length + " actions completed";
    $("#planProgressLabel").textContent = pct + "% Complete";
    $("#planPct").textContent = pct + "%";
    $("#planProgressFill").style.width = pct + "%";
    $("#planRescanNote").textContent = D.ai.growthPlan.measureHint;
    $("#planTasks").innerHTML = D.plan.map(function (t) {
      var cls = t.status === "done" ? "done" : "pending";
      return '<li class="plan-task-item ' + cls + '">' +
        '<span class="plan-task-check ' + cls + '">' + (t.status === "done" ? "✓" : "") + "</span>" +
        '<span class="plan-task-name">' + esc(t.title) + "</span></li>";
    }).join("");
  }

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
    var data = D.trend[state.range];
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

    animateRing($("#mainRing"), 82, 1400);
    animateScore($("#mainScore"), 82, 1400);
    $("#mainScoreStatus").textContent = statusOf(82).text;
    $("#mainScoreChange").textContent = "↑ +6 since previous audit";

    document.querySelectorAll("#categoryCards .cat-bar span").forEach(function (bar) {
      setTimeout(function () { bar.style.width = bar.getAttribute("data-w") + "%"; }, 120);
    });
  }

  // Trend tabs
  document.querySelectorAll("#trendTabs .seg-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll("#trendTabs .seg-btn").forEach(function (b) { b.classList.remove("active"); });
      btn.classList.add("active");
      state.range = btn.getAttribute("data-range");
      renderTrend();
    });
  });

  // Quick actions
  document.querySelectorAll(".quick-actions .btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var action = btn.getAttribute("data-action");
      var goto = btn.getAttribute("data-goto");
      if (action === "scan") startScan(function () { route(); });
      else if (action === "report") toast("Report generated (demo)", "success");
      else if (goto) location.hash = goto;
    });
  });

  /* ------------------------------------------------------------------------
     7. Issues + filters + issue detail
     ------------------------------------------------------------------------ */
  function filteredIssues() {
    var f = state.filters;
    return D.issues.filter(function (i) {
      var okSev = f.severity === "all" || i.severity === f.severity;
      var okCat = f.category === "all" || i.category === f.category;
      var okSearch = !f.search || i.title.toLowerCase().indexOf(f.search) !== -1 || i.category.toLowerCase().indexOf(f.search) !== -1;
      return okSev && okCat && okSearch;
    });
  }

  function renderIssues() {
    var list = filteredIssues();
    $("#issuesCountLabel").textContent = D.issues.length + " issues · " + list.length + " shown";
    $("#issuesEmpty").hidden = list.length > 0;
    $("#issuesList").innerHTML = list.map(function (i) {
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
  }

  document.querySelectorAll("#severityFilter .seg-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll("#severityFilter .seg-btn").forEach(function (b) { b.classList.remove("active"); });
      btn.classList.add("active");
      state.filters.severity = btn.getAttribute("data-sev");
      renderIssues();
    });
  });

  document.querySelectorAll("#categoryFilter .chip").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll("#categoryFilter .chip").forEach(function (b) { b.classList.remove("active"); });
      btn.classList.add("active");
      state.filters.category = btn.getAttribute("data-cat");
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
          '<div class="issue-detail-actions">' +
            '<button class="btn btn-primary" id="resolveIssueBtn">' + (iss.status === "Resolved" ? "Reopen Issue" : "Mark Resolved") + "</button>" +
            '<button class="btn btn-ghost" id="askIssueBtn">Ask AI About This Issue</button>' +
          "</div>" +
        "</div>" +
      "</div>";

    $("#resolveIssueBtn").addEventListener("click", function () {
      if (iss.status === "Resolved") {
        iss.status = "Open";
        toast("Issue reopened", "info");
      } else {
        iss.status = "Resolved";
        toast("Issue marked as resolved", "success");
      }
      renderIssueDetail(id);
    });

    $("#askIssueBtn").addEventListener("click", function () {
      state.pendingAsk = "Tell me more about: " + iss.title;
      location.hash = "#/advisor";
    });
  }

  /* ------------------------------------------------------------------------
     8. Pages + page detail
     ------------------------------------------------------------------------ */
  function renderPages() {
    var list = D.pages;
    if (state.filters.search) {
      list = D.pages.filter(function (p) { return p.path.toLowerCase().indexOf(state.filters.search) !== -1; });
    }
    $("#pagesCountLabel").textContent = D.pages.length + " pages crawled";
    $("#pagesEmpty").hidden = list.length > 0;
    $("#pagesList").innerHTML = list.map(function (p) {
      return '<tr class="clickable" data-page="' + esc(p.path) + '">' +
        '<td data-label="URL"><span class="mono-link">' + esc(p.path) + "</span></td>" +
        '<td data-label="HTTP Status"><span class="status-code status-' + p.status + '">' + p.status + "</span></td>" +
        '<td data-label="SEO Score">' + (p.seo === null ? "—" : p.seo) + "</td>" +
        '<td data-label="Performance">' + (p.perf === null ? "—" : p.perf) + "</td>" +
        '<td data-label="Issues">' + (D.pageIssues[p.path] || []).length + "</td>" +
        '<td data-label="Indexability">' + esc(p.indexable) + "</td>" +
        "</tr>";
    }).join("");
  }

  function pageRowHandler(e) {
    var row = e.target.closest("tr[data-page]");
    if (row) location.hash = "#/page/" + encodeURIComponent(row.getAttribute("data-page"));
  }
  $("#pagesList").addEventListener("click", pageRowHandler);
  $("#topPages").addEventListener("click", pageRowHandler);

  function renderPageDetail(path) {
    var page = D.pages.filter(function (p) { return p.path === path; })[0];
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
            '<p class="view-sub">' + esc(state.website) + esc(path) + "</p>" +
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
              var match = D.issues.filter(function (x) { return x.title.toLowerCase() === pi.title.toLowerCase(); })[0];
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

    document.querySelectorAll(".page-issue-item").forEach(function (item) {
      item.addEventListener("click", function () { location.hash = item.getAttribute("data-href"); });
    });

    var askPageBtn = $("#askPageBtn");
    if (askPageBtn) askPageBtn.addEventListener("click", function () {
      state.pendingAsk = "Tell me about the page: " + path;
      location.hash = "#/advisor";
    });
  }

  /* ------------------------------------------------------------------------
     9. AI Advisor (mock AI — data in D.ai.chat, later replaceable by an API)
     ------------------------------------------------------------------------ */
  var chatSeeded = false;

  function resolveAIReply(question) {
    var rules = D.ai.chat.rules;
    var q = question.toLowerCase();
    for (var i = 0; i < rules.length; i++) {
      var rule = rules[i];
      for (var k = 0; k < rule.match.length; k++) {
        if (q.indexOf(rule.match[k]) !== -1) return rule;
      }
    }
    return D.ai.chat.fallback;
  }

  function renderAdvisor() {
    var emptyEl = $("#advisorEmpty");
    var errorEl = $("#advisorError");
    var liveEl = $("#advisorLive");

    if (!state.website) {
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
      appendAIReply(msg, { intro: welcome.intro.replace("{site}", state.website), metrics: welcome.metrics, note: welcome.note, actions: welcome.actions }, true);
    }
    if (state.pendingAsk) {
      $("#advisorInput").value = state.pendingAsk;
      state.pendingAsk = "";
      askAdvisor();
    }
  }

  function renderAdvisorContext() {
    $("#ctxSite").textContent = state.website;
    $("#ctxScore").textContent = "82/100";
    var site = $("#advisorContext").querySelector(".advisor-context-site");
    if (site) {
      var label = site.querySelector(".advisor-context-label");
      if (label) label.textContent = D.ai.chat.contextLabel;
    }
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
    (function tick() {
      if (i <= text.length) {
        el.textContent = text.slice(0, i) + (i < text.length ? "▍" : "");
        i += 1;
        $("#advisorMessages").scrollTop = $("#advisorMessages").scrollHeight;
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
    var win = $("#advisorMessages");
    win.scrollTop = win.scrollHeight;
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
    if (!state.website) {
      $("#advisorEmpty").hidden = false;
      return;
    }
    liveEl.hidden = false;
    toast("AI Advisor reconnected (demo)", "success");
    $("#advisorInput").focus();
  }

  var advisorBusy = false;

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

    setTimeout(function () {
      var reply = resolveAIReply(question);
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
    }, reduceMotion ? 300 : 1300);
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
  });
  $("#advisorRetryBtn").addEventListener("click", retryAdvisor);

  /* ------------------------------------------------------------------------
     10. Growth plan
     ------------------------------------------------------------------------ */
  function renderGrowthPlan() {
    var done = D.plan.filter(function (t) { return t.status === "done"; }).length;
    var pct = Math.round((done / D.plan.length) * 100);
    $("#planTotalBadge").textContent = done + " / " + D.plan.length + " actions completed";
    $("#planTotalFill").style.width = pct + "%";
    $("#planViewSub").textContent = D.ai.growthPlan.subheading;
    animateScore($("#planTotalPct"), pct, 900, "% Complete");

    $("#planDetailList").innerHTML = D.plan.map(function (t) {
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
        '<span class="plan-day-status"><span class="status-badge ' + (t.status === "done" ? "status-resolved" : "status-open") + '">' + (t.status === "done" ? "Completed" : "Pending") + "</span></span>" +
      "</article>";
    }).join("");
  }

  /* ------------------------------------------------------------------------
     11. Reports + modal
     ------------------------------------------------------------------------ */
  var reportModal = $("#reportModal");

  function reportContent(report) {
    var critical = D.issues.filter(function (i) { return i.severity === "critical"; });
    var priorities = D.priorities.slice(0, 3).map(issueById);
    return '<div class="report-scores">' +
      '<div class="report-score-box"><strong>' + report.score + "</strong><span>Growth Score</span></div>" +
      '<div class="report-score-box"><strong>74</strong><span>Performance</span></div>' +
      '<div class="report-score-box"><strong>86</strong><span>SEO</span></div></div>' +
      '<p class="report-section-title">Critical Issues</p>' +
      critical.map(function (i) {
        return '<div class="report-line"><span>' + esc(i.title) + '</span><span class="sev-critical">' + i.affectedPages + " pages</span></div>";
      }).join("") +
      '<p class="report-section-title">Priority Actions</p>' +
      priorities.map(function (i) {
        return '<div class="report-line"><span>' + esc(i.title) + '</span><span class="sev-high">' + i.priorityScore + "/100</span></div>";
      }).join("") +
      '<p class="report-section-title">Growth Plan</p>' +
      '<div class="report-line"><span>Progress</span><span>4 of 7 actions completed (57%)</span></div>' +
      '<div class="report-line"><span>Next Step</span><span>Improve AI visibility</span></div>' +
      '<div class="report-line"><span>Generated</span><span>' + report.date + "</span></div>";
  }

  function openReport(id) {
    var report = D.reports.filter(function (r) { return r.id === id; })[0];
    if (!report) return;
    $("#reportModalTitle").textContent = report.title + " — " + report.date;
    $("#reportModalContent").innerHTML = reportContent(report);
    reportModal.classList.add("open");
    document.body.classList.add("no-scroll");
  }

  function closeReport() {
    reportModal.classList.remove("open");
    document.body.classList.remove("no-scroll");
  }

  function renderReports() {
    $("#reportsList").innerHTML = D.reports.map(function (r) {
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
  }

  $("#reportsList").addEventListener("click", function (e) {
    var viewBtn = e.target.closest("[data-view]");
    var pdfBtn = e.target.closest("[data-pdf]");
    if (viewBtn) openReport(parseInt(viewBtn.getAttribute("data-view"), 10));
    if (pdfBtn) toast("PDF report generated (demo)", "success");
  });

  $("#reportModalClose").addEventListener("click", closeReport);
  $("#reportModal").addEventListener("click", function (e) {
    if (e.target === reportModal) closeReport();
  });
  $("#reportModalPdf").addEventListener("click", function () {
    toast("PDF downloaded (demo)", "success");
    closeReport();
  });

  $("#newReportBtn").addEventListener("click", function () {
    D.reports.unshift({ id: Date.now(), title: "Website Audit Report", date: "Today, " + new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }), score: 82 });
    renderReports();
    toast("New report generated", "success");
  });

  /* ------------------------------------------------------------------------
     12. Settings & theme
     ------------------------------------------------------------------------ */
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    state.theme = theme;
    document.querySelectorAll("[data-theme-btn]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-theme-btn") === theme);
    });
  }

  function renderSettings() {
    applyTheme(state.theme);
    document.querySelectorAll("[data-theme-btn]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyTheme(btn.getAttribute("data-theme-btn"));
      });
    });
    document.querySelectorAll("[data-save]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var group = btn.getAttribute("data-save");
        if (group === "appearance") {
          localStorage.setItem(LS_THEME, state.theme);
          toast("Appearance saved", "success");
        } else {
          toast("Settings saved (demo)", "success");
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     13. Init
     ------------------------------------------------------------------------ */
  function init() {
    applyTheme(state.theme);
    renderNotifications();
    updateSiteLabels();
    if (!location.hash) location.hash = "#/dashboard";
    route();
  }

  init();
})();
