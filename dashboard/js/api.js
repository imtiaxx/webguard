/* ==========================================================================
   WebGrowth AI — Frontend Service Layer
   --------------------------------------------------------------------------
   Every function returns a Promise and reads/writes the demo dataset so the
   UI talks to ONE boundary. When a real backend exists, replace the body of
   each function with the matching API call, e.g.:

     getWebsite()   -> GET  /api/website
     connectWebsite()-> POST /api/websites
     getAudit()     -> GET  /api/audits/latest
     runAudit()     -> POST /api/audits
     getIssues()    -> GET  /api/issues
     getPages()     -> GET  /api/pages
     getReports()   -> GET  /api/reports
     getGrowthPlan()-> GET  /api/growth-plan
     getAISummary() -> GET  /api/ai/summary
     sendAIMessage()-> POST /api/ai/messages
     getNotifications()-> GET /api/notifications

   Demo data lives ONLY in js/data.js (window.WGA_DATA).
   ========================================================================== */
(function (global) {
  "use strict";

  var D = global.WGA_DATA;
  var LS_WEBSITE = "wga_website";
  var LATENCY = 140;

  function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms || LATENCY); });
  }

  function deriveDomain(url) {
    return String(url).replace(/^https?:\/\//i, "").replace(/\/.*$/, "").replace(/^www\./i, "");
  }

  global.WGA_API = {
    /* ---------------- Websites ---------------- */
    getWebsite: function () {
      return wait().then(function () {
        var stored = global.localStorage.getItem(LS_WEBSITE);
        return stored ? deriveDomain(stored) : "";
      });
    },

    connectWebsite: function (url) {
      return wait(200).then(function () {
        if (!url || !/^https?:\/\//i.test(String(url))) {
          throw new Error("Enter a valid URL, e.g. https://example.com");
        }
        var site = deriveDomain(url);
        global.localStorage.setItem(LS_WEBSITE, site);
        return site;
      });
    },

    disconnectWebsite: function () {
      return wait(120).then(function () {
        global.localStorage.removeItem(LS_WEBSITE);
      });
    },

    /* ---------------- Audit ---------------- */
    getAudit: function () {
      return wait().then(function () {
        if (!global.localStorage.getItem(LS_WEBSITE)) return null;
        return D.audit;
      });
    },

    /* Simulated scan. Domain containing "fail" rejects so the app can
       exercise the audit-failed state. Replace with POST /api/audits. */
    runAudit: function (site) {
      return new Promise(function (resolve, reject) {
        setTimeout(function () {
          if (/fail/i.test(String(site))) {
            var err = new Error("We couldn't complete the website analysis.");
            err.code = "AUDIT_FAILED";
            reject(err);
            return;
          }
          D.audit.previous = D.audit.score;
          D.audit.score = Math.min(100, D.audit.score + 2);
          D.audit.lastScan = "Just now";
          D.audit.completedAt = new Date().toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
          D.audit.status = "completed";
          resolve(D.audit);
        }, 350);
      });
    },

    /* ---------------- Core collections ---------------- */
    getScores: function () {
      return wait().then(function () { return D.categories; });
    },

    getIssues: function () {
      return wait().then(function () { return D.issues; });
    },

    getPages: function () {
      return wait().then(function () { return D.pages; });
    },

    getReports: function () {
      return wait().then(function () { return D.reports; });
    },

    getGrowthPlan: function () {
      return wait().then(function () { return D.plan; });
    },

    getNotifications: function () {
      return wait().then(function () { return D.notifications; });
    },

    /* ---------------- AI ---------------- */
    getAISummary: function () {
      return wait().then(function () { return D.ai.summary; });
    },

    getAIContext: function () {
      return wait().then(function () {
        return {
          summary: D.ai.summary,
          insights: D.ai.insights,
          aiVisibility: D.aiVisibility,
          pageAnalysis: D.ai.pageAnalysis
        };
      });
    },

    /* Rule-based demo reply — replace with POST /api/ai/messages */
    sendAIMessage: function (question) {
      var q = String(question).toLowerCase();
      return wait(700).then(function () {
        var rules = D.ai.chat.rules;
        for (var i = 0; i < rules.length; i++) {
          var rule = rules[i];
          for (var k = 0; k < rule.match.length; k++) {
            if (q.indexOf(rule.match[k]) !== -1) return rule;
          }
        }
        return D.ai.chat.fallback;
      });
    },

    getAIChatMeta: function () {
      return {
        identity: D.ai.identity,
        metadata: D.ai.chat.metadata,
        suggestions: D.ai.chat.suggestions,
        thinking: D.ai.chat.thinking,
        welcome: D.ai.chat.welcome,
        emptyState: D.ai.emptyState,
        errorState: D.ai.errorState
      };
    },

    /* ---------------- Mutations (demo store, Promise-shaped) ---------------- */
    updateIssueStatus: function (id, status) {
      return wait().then(function () {
        var issue = D.issues.filter(function (x) { return x.id === id; })[0];
        if (!issue) throw new Error("Issue not found");
        issue.status = status;
        return issue;
      });
    },

    togglePlanTask: function (day) {
      return wait().then(function () {
        var task = D.plan.filter(function (t) { return t.day === day; })[0];
        if (!task) throw new Error("Plan task not found");
        task.status = task.status === "done" ? "pending" : "done";
        return task;
      });
    },

    addReport: function () {
      return wait().then(function () {
        var now = new Date();
        var date = now.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        var report = { id: Date.now(), title: "Website Audit Report", date: "Today, " + date, score: D.audit.score };
        D.reports.unshift(report);
        return report;
      });
    },

    getLatestReport: function () {
      return wait().then(function () {
        return D.reports[0] || null;
      });
    },

    markNotificationsRead: function () {
      return wait(60).then(function () { return true; });
    },

    clearNotifications: function () {
      return wait(60).then(function () { return true; });
    },

    /* ---------------- Help & Support (demo store, Promise-shaped) ---------------- */
    getHelpData: function () {
      return wait(60).then(function () {
        return {
          guides: D.help.guides,
          faqs: D.help.faqs,
          troubleshooting: D.help.troubleshooting
        };
      });
    },

    /* Rule-based demo answer — replace with POST /api/help/ask */
    askHelp: function (question) {
      var q = String(question).toLowerCase();
      return wait(500).then(function () {
        var answers = D.help.answers;
        for (var i = 0; i < answers.length; i++) {
          var a = answers[i];
          for (var k = 0; k < a.match.length; k++) {
            if (q.indexOf(a.match[k]) !== -1) return a.text;
          }
        }
        return D.help.askFallback;
      });
    }
  };
})(window);