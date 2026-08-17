/* ==========================================================================
   WebGrowth AI — Dashboard Demo Dataset (frontend-only showcase data)
   Exposed globally as window.WGA_DATA
   ========================================================================== */
(function (global) {
  "use strict";

  global.WGA_DATA = {
    /* Latest audit summary. score/previous/status feed the overview and score
       components — the scan simulation updates these on completion. */
    audit: {
      site: "mybusiness.com",
      score: 82,
      previous: 76,
      status: "completed",
      lastScan: "Today, 7:42 PM",
      completedAt: "Aug 16, 2026, 7:42 PM",
      criticalCount: 3
    },

    categories: [
      { key: "seo", label: "SEO", score: 86 },
      { key: "technical", label: "Technical", score: 91 },
      { key: "performance", label: "Performance", score: 74 },
      { key: "accessibility", label: "Accessibility", score: 79 },
      { key: "ai", label: "AI Visibility", score: 81 }
    ],

    issues: [
      { id: 1, title: "Homepage images are too large", category: "Performance", severity: "critical", impact: "Very High", difficulty: "Easy", affectedPages: 3, priorityScore: 96, status: "Open",
        why: "Large, unoptimized images are the main cause of slow load times on your homepage, hurting your performance score and user experience.",
        action: "Compress large images and use modern formats such as WebP or AVIF.",
        urls: ["/", "/home", "/products"] },
      { id: 2, title: "Missing page titles on product pages", category: "SEO", severity: "high", impact: "High", difficulty: "Easy", affectedPages: 8, priorityScore: 91, status: "Open",
        why: "Pages without titles give search engines and AI systems little signal about their purpose, reducing visibility and click-through.",
        action: "Add unique, descriptive titles to all product and service pages.",
        urls: ["/products", "/products/*", "/services"] },
      { id: 3, title: "Broken internal links detected", category: "Technical", severity: "high", impact: "High", difficulty: "Easy", affectedPages: 6, priorityScore: 88, status: "In Progress",
        why: "Broken links waste crawl budget, frustrate users and pass no value to other pages.",
        action: "Update or remove links pointing to pages that return 404.",
        urls: ["/blog/seo-tips", "/resources/guide", "/old-page"] },
      { id: 4, title: "Sitemap missing recent pages", category: "Technical", severity: "medium", impact: "Medium", difficulty: "Easy", affectedPages: 12, priorityScore: 80, status: "Open",
        why: "A stale sitemap can delay discovery of new and updated pages.",
        action: "Regenerate your sitemap to include all current URLs.",
        urls: ["/sitemap.xml"] },
      { id: 5, title: "Mobile CTA below the fold", category: "Performance", severity: "medium", impact: "Medium", difficulty: "Medium", affectedPages: 1, priorityScore: 74, status: "Open",
        why: "When the main call-to-action requires scrolling, mobile conversions drop significantly.",
        action: "Move the primary call-to-action above the fold on mobile.",
        urls: ["/"] },
      { id: 6, title: "/contact returns 404", category: "Technical", severity: "critical", impact: "Very High", difficulty: "Easy", affectedPages: 1, priorityScore: 97, status: "Open",
        why: "A missing contact page blocks users and signals an incomplete site to search engines.",
        action: "Restore or recreate the contact page.",
        urls: ["/contact"] },
      { id: 7, title: "Render-blocking JavaScript on homepage", category: "Performance", severity: "critical", impact: "High", difficulty: "Medium", affectedPages: 3, priorityScore: 90, status: "Open",
        why: "Render-blocking scripts delay the first paint and increase LCP.",
        action: "Defer or async-load non-critical scripts.",
        urls: ["/", "/home", "/blog"] },
      { id: 8, title: "Duplicate meta descriptions", category: "SEO", severity: "high", impact: "High", difficulty: "Easy", affectedPages: 8, priorityScore: 87, status: "Open",
        why: "Duplicates reduce click-through and weaken page relevance signals.",
        action: "Write a unique meta description for every page.",
        urls: ["/products", "/services", "/about"] },
      { id: 9, title: "Low color contrast on buttons", category: "Accessibility", severity: "high", impact: "High", difficulty: "Easy", affectedPages: 15, priorityScore: 85, status: "Open",
        why: "Low contrast makes content hard to read for users with visual impairments.",
        action: "Increase the contrast between text and background colors.",
        urls: ["/", "/pricing", "/about", "/blog"] },
      { id: 10, title: "Missing alt text on images", category: "Accessibility", severity: "medium", impact: "Medium", difficulty: "Easy", affectedPages: 22, priorityScore: 78, status: "Open",
        why: "Alt text is essential for screen readers and provides image context to search engines.",
        action: "Add descriptive alt text to all meaningful images.",
        urls: ["/blog", "/products", "/about"] },
      { id: 11, title: "FAQ content lacks structured data", category: "AI Visibility", severity: "medium", impact: "Medium", difficulty: "Medium", affectedPages: 6, priorityScore: 79, status: "Open",
        why: "Structured data helps AI systems extract clear question and answer information.",
        action: "Mark up FAQ content with FAQPage structured data.",
        urls: ["/faq", "/support"] },
      { id: 12, title: "Business information incomplete", category: "AI Visibility", severity: "medium", impact: "Medium", difficulty: "Easy", affectedPages: 1, priorityScore: 76, status: "Open",
        why: "Clear business signals help AI systems attribute your content correctly.",
        action: "Complete your business details on key pages.",
        urls: ["/about", "/contact"] },
      { id: 13, title: "Canonical tags missing", category: "SEO", severity: "high", impact: "High", difficulty: "Easy", affectedPages: 18, priorityScore: 86, status: "Open",
        why: "Canonicals tell search engines which version of a page is authoritative.",
        action: "Add canonical tags to prevent duplicate-content confusion.",
        urls: ["/products/*", "/blog/*"] },
      { id: 14, title: "Heading hierarchy skipped on /pricing", category: "Accessibility", severity: "medium", impact: "Medium", difficulty: "Easy", affectedPages: 4, priorityScore: 72, status: "Open",
        why: "Skipped heading levels make page structure confusing for assistive technology.",
        action: "Use headings in logical order (H1, then H2, then H3).",
        urls: ["/pricing"] },
      { id: 15, title: "Thumbnail images not lazy loaded", category: "Performance", severity: "medium", impact: "Medium", difficulty: "Easy", affectedPages: 30, priorityScore: 73, status: "Open",
        why: "Lazy loading reduces initial page weight and improves INP.",
        action: "Lazy-load images below the fold.",
        urls: ["/blog", "/products"] },
      { id: 16, title: "No HSTS security header", category: "Technical", severity: "medium", impact: "Medium", difficulty: "Medium", affectedPages: 1, priorityScore: 75, status: "Open",
        why: "Missing security headers weaken your site's trust posture.",
        action: "Enable HTTP Strict Transport Security.",
        urls: ["/"] },
      { id: 17, title: "Entity information weak", category: "AI Visibility", severity: "low", impact: "Low", difficulty: "Medium", affectedPages: 9, priorityScore: 58, status: "Open",
        why: "Weak entity signals make it harder for AI systems to understand your topics.",
        action: "Strengthen entity signals with structured data and consistent naming.",
        urls: ["/about", "/blog"] },
      { id: 18, title: "Author information missing on blog", category: "AI Visibility", severity: "low", impact: "Low", difficulty: "Easy", affectedPages: 14, priorityScore: 62, status: "Open",
        why: "Author signals add credibility and context for AI systems.",
        action: "Add author pages and author markup to blog posts.",
        urls: ["/blog", "/blog/*"] },
      { id: 19, title: "Form labels missing on contact form", category: "Accessibility", severity: "high", impact: "High", difficulty: "Easy", affectedPages: 2, priorityScore: 84, status: "Open",
        why: "Unlabeled fields are impossible for screen readers to interpret.",
        action: "Add visible labels to all form fields.",
        urls: ["/contact"] },
      { id: 20, title: "URLs too long on blog posts", category: "SEO", severity: "low", impact: "Low", difficulty: "Easy", affectedPages: 11, priorityScore: 55, status: "Open",
        why: "Long URLs are harder to read, share and remember.",
        action: "Shorten URLs to concise, descriptive slugs.",
        urls: ["/blog/*"] },
      { id: 21, title: "Slow server response (TTFB)", category: "Performance", severity: "high", impact: "High", difficulty: "Hard", affectedPages: 1, priorityScore: 82, status: "In Progress",
        why: "A slow server response delays every other performance metric.",
        action: "Investigate hosting, caching and CDN configuration to reduce TTFB.",
        urls: ["/"] },
      { id: 22, title: "Duplicate content across blog pages", category: "Technical", severity: "low", impact: "Low", difficulty: "Medium", affectedPages: 5, priorityScore: 60, status: "Open",
        why: "Duplicate content dilutes ranking signals.",
        action: "Consolidate or differentiate similar pages.",
        urls: ["/blog/seo-tips", "/blog/seo-tips-v2"] },
      { id: 23, title: "Mixed content on HTTPS pages", category: "Technical", severity: "high", impact: "High", difficulty: "Medium", affectedPages: 4, priorityScore: 88, status: "Open",
        why: "Mixed content triggers browser warnings and can block resources.",
        action: "Load all resources over HTTPS.",
        urls: ["/", "/pricing", "/blog"] }
    ],

    priorities: [1, 2, 3, 7, 4],

    pages: [
      { path: "/", status: 200, seo: 88, perf: 72, indexable: "Indexable", priority: "high" },
      { path: "/products", status: 200, seo: 91, perf: 81, indexable: "Indexable", priority: "medium" },
      { path: "/pricing", status: 200, seo: 72, perf: 68, indexable: "Indexable", priority: "critical" },
      { path: "/contact", status: 404, seo: null, perf: null, indexable: "Not Available", priority: "high" },
      { path: "/blog", status: 200, seo: 85, perf: 90, indexable: "Indexable", priority: "low" },
      { path: "/about", status: 200, seo: 78, perf: 76, indexable: "Indexable", priority: "medium" }
    ],

    pageDetail: {
      "/": {
        title: "Home — MyBusiness", metaDesc: "Trusted services and products for growing teams.", h1: "Welcome to MyBusiness", headings: "1 H1, 5 H2, 9 H3", canonical: "https://mybusiness.com/", internalLinks: 42,
        lcp: "3.4s", cls: "0.08", inp: "210ms", fcp: "1.6s", resources: "48 requests · 2.4 MB",
        ai: ["Add FAQPage structured data to the homepage sections.", "Reduce above-the-fold image weight to improve LCP.", "Strengthen entity markup with your business details."]
      },
      "/products": {
        title: "Products — MyBusiness", metaDesc: "Explore our full range of products.", h1: "Our Products", headings: "1 H1, 3 H2, 6 H3", canonical: "https://mybusiness.com/products", internalLinks: 28,
        lcp: "2.1s", cls: "0.04", inp: "160ms", fcp: "1.2s", resources: "36 requests · 1.6 MB",
        ai: ["Add missing titles and meta descriptions to each product page.", "Add Offer structured data to product cards.", "Link product pages to related FAQ content."]
      },
      "/pricing": {
        title: "Pricing — MyBusiness", metaDesc: "Simple pricing for every team size.", h1: "Pricing Plans", headings: "1 H1, 2 H2, 4 H3", canonical: "https://mybusiness.com/pricing", internalLinks: 19,
        lcp: "4.2s", cls: "0.18", inp: "280ms", fcp: "2.4s", resources: "52 requests · 3.1 MB",
        ai: ["Add pricing structured data for plan comparison.", "Move the primary CTA above the fold on mobile.", "Fix heading hierarchy for assistive technology."]
      },
      "/contact": {
        title: "Contact — MyBusiness", metaDesc: "Get in touch with our team.", h1: "Contact Us", headings: "1 H1, 1 H2", canonical: "https://mybusiness.com/contact", internalLinks: 12,
        lcp: "—", cls: "—", inp: "—", fcp: "—", resources: "—",
        ai: ["Restore this page and add ContactPage structured data.", "Add labels to all form fields.", "Add your business address and hours."]
      },
      "/blog": {
        title: "Blog — MyBusiness", metaDesc: "Insights and guides for your industry.", h1: "Insights", headings: "1 H1, 4 H2, 8 H3", canonical: "https://mybusiness.com/blog", internalLinks: 61,
        lcp: "1.4s", cls: "0.02", inp: "120ms", fcp: "0.9s", resources: "28 requests · 1.1 MB",
        ai: ["Add author markup to every blog post.", "Add FAQ structured data to Q&A articles.", "Shorten long, unwieldy URLs."]
      },
      "/about": {
        title: "About — MyBusiness", metaDesc: "Learn about our story and team.", h1: "About Us", headings: "1 H1, 3 H2, 3 H3", canonical: "https://mybusiness.com/about", internalLinks: 21,
        lcp: "2.6s", cls: "0.09", inp: "190ms", fcp: "1.5s", resources: "31 requests · 1.8 MB",
        ai: ["Complete your business information and entity markup.", "Improve text contrast on secondary content.", "Add team member structured data."]
      }
    },

    pageIssues: {
      "/": [{ title: "Homepage images are too large", severity: "critical" }, { title: "Render-blocking JavaScript", severity: "critical" }, { title: "Large LCP element", severity: "high" }, { title: "Thumbnails not lazy loaded", severity: "medium" }],
      "/products": [{ title: "Missing page titles", severity: "high" }, { title: "Duplicate meta descriptions", severity: "medium" }],
      "/pricing": [{ title: "Homepage images are too large", severity: "critical" }, { title: "Slow server response", severity: "high" }, { title: "Heading hierarchy skipped", severity: "medium" }, { title: "Mixed content", severity: "high" }, { title: "Low contrast on buttons", severity: "high" }, { title: "Mobile CTA below the fold", severity: "medium" }, { title: "Missing alt text", severity: "medium" }],
      "/contact": [{ title: "Page returns 404", severity: "critical" }, { title: "Form labels missing", severity: "high" }, { title: "No HSTS header", severity: "medium" }],
      "/blog": [{ title: "Missing author information", severity: "low" }, { title: "URLs too long", severity: "low" }],
      "/about": [{ title: "Heading hierarchy skipped", severity: "medium" }, { title: "Business information incomplete", severity: "medium" }, { title: "Low color contrast", severity: "high" }]
    },

    trend: {
      "7d": { points: [72, 74, 73, 76, 78, 80, 82], labels: ["Aug 10", "Aug 11", "Aug 12", "Aug 13", "Aug 14", "Aug 15", "Aug 16"] },
      "30d": { points: [65, 68, 66, 70, 73, 71, 74, 72, 76, 78, 80, 82], labels: ["Jul 18", "Jul 25", "Aug 1", "Aug 8", "Aug 16"] },
      "90d": { points: [58, 62, 60, 64, 63, 67, 66, 70, 68, 71, 74, 72, 76, 78, 82], labels: ["May 20", "Jun 5", "Jun 20", "Jul 5", "Jul 20", "Aug 5", "Aug 16"] }
    },

    aiVisibility: {
      score: 81,
      strengths: ["Structured data", "Clear business information", "Good content hierarchy"],
      opps: ["Improve FAQ structure", "Improve entity information", "Improve machine-readable content"]
    },

    plan: [
      { day: 1, title: "Fix critical technical issues", reason: "Critical issues are blocking users and search engines right now.", impact: "High", difficulty: "Easy", action: "Resolve the 404 contact page and redirect chains first.", status: "done" },
      { day: 2, title: "Optimize homepage performance", reason: "Homepage images and render-blocking scripts are costing the most score.", impact: "Very High", difficulty: "Easy", action: "Compress images, use WebP/AVIF and defer scripts.", status: "done" },
      { day: 3, title: "Fix SEO metadata", reason: "Missing titles and duplicate descriptions affect 8+ key pages.", impact: "High", difficulty: "Easy", action: "Add unique titles and meta descriptions to product pages.", status: "done" },
      { day: 4, title: "Improve internal linking", reason: "Broken links waste crawl budget and user trust.", impact: "Medium", difficulty: "Easy", action: "Update or remove links pointing to 404 pages.", status: "done" },
      { day: 5, title: "Improve AI visibility", reason: "Structured data and entity signals help AI systems understand you.", impact: "Medium", difficulty: "Medium", action: "Add FAQPage markup and complete business information.", status: "pending" },
      { day: 6, title: "Review important UX issues", reason: "Accessibility and contrast issues affect usability.", impact: "Medium", difficulty: "Medium", action: "Fix form labels, heading hierarchy and contrast.", status: "pending" },
      { day: 7, title: "Re-scan and measure progress", reason: "Measure the impact of the improvements you made.", impact: "High", difficulty: "Easy", action: "Run a fresh audit and compare scores.", status: "pending" }
    ],

    activity: [
      { icon: "ok", title: "Audit completed", time: "Today, 7:42 PM" },
      { icon: "ok", title: "4 issues resolved", time: "Yesterday, 4:20 PM" },
      { icon: "warn", title: "Performance score changed", time: "Aug 14, 2:10 PM" },
      { icon: "ok", title: "Growth plan created", time: "Aug 12, 8:30 PM" }
    ],

    reports: [
      { id: 1, title: "Website Audit Report", date: "Aug 16, 2026", score: 82 },
      { id: 2, title: "Website Audit Report", date: "Aug 10, 2026", score: 76 }
    ],

    notifications: [
      { title: "Audit completed", time: "2 minutes ago", type: "success" },
      { title: "Critical issue detected", time: "1 hour ago", type: "critical" },
      { title: "Score increased by 6 points", time: "Today, 7:42 PM", type: "success" }
    ],

    scanSteps: [
      "Website discovered",
      "Pages being crawled",
      "Analyzing SEO",
      "Checking performance",
      "Analyzing accessibility",
      "Checking AI visibility",
      "Generating recommendations"
    ],

    /* ==========================================================================
       AI EXPERIENCE DATA (frontend-only mock — later replaceable by a real AI
       backend/API without rebuilding the dashboard UI)
       ========================================================================== */
    ai: {
      identity: {
        name: "WebGrowth AI",
        role: "Your Website Growth Analyst",
        tagline: "Understand, prioritize, act and measure your website's growth."
      },

      summary: {
        headline: "Your website is performing well technically, but performance is currently your biggest growth opportunity.",
        keyInsight: "Performance is currently your weakest category.",
        whyItMatters: "Slow-loading pages can create a poor user experience and reduce the effectiveness of important pages.",
        recommendedNextStep: "Optimize the largest images and review the slowest pages first."
      },

      insights: [
        { type: "positive", label: "Technical Health", score: 91, text: "Your website has strong technical foundations." },
        { type: "opportunity", label: "Performance", score: 74, text: "Performance is currently your biggest opportunity." },
        { type: "warning", label: "SEO", text: "8 pages are missing important metadata." },
        { type: "critical", label: "Technical", text: "3 pages are returning error responses." }
      ],

      growthPlan: {
        heading: "AI-Generated Growth Plan",
        subheading: "Your recommended path to improve website health.",
        progressNote: "4 of 7 actions completed · 57%",
        measureLabel: "Re-scan & Measure",
        measureHint: "Run a fresh audit to measure your improvements."
      },

      chat: {
        contextLabel: "Analyzing:",
        auditLabel: "Latest Audit",
        metadata: "Based on latest website audit",
        suggestions: [
          "What should I fix first?",
          "Why is my performance score low?",
          "What is hurting my SEO?",
          "Which page needs the most attention?",
          "Give me a 7-day improvement plan.",
          "How can I improve my AI visibility?"
        ],
        thinking: [
          "Analyzing website data...",
          "Reviewing performance...",
          "Identifying priorities..."
        ],
        welcome: {
          intro: "I've analyzed {site} for you. Here's the short version:",
          metrics: [
            { label: "Growth Score", value: "82/100", tone: "good" },
            { label: "Technical", value: "91/100", tone: "good" },
            { label: "Performance", value: "74/100", tone: "warn" }
          ],
          note: "Ask me about your issues, priorities, pages or your growth plan.",
          actions: [{ label: "View Priority Issues", style: "primary", href: "#/issues" }]
        },
        rules: [
          {
            match: ["7-day", "7 day", "improvement plan", "growth plan", "week plan"],
            intro: "Here's your 7-day improvement plan, generated from your latest audit. You've completed 4 of 7 steps so far.",
            steps: [
              "Day 1 — Fix critical technical issues",
              "Day 2 — Optimize homepage performance",
              "Day 3 — Fix SEO metadata",
              "Day 4 — Improve internal linking",
              "Day 5 — Improve AI visibility",
              "Day 6 — Review important UX issues",
              "Day 7 — Re-scan and measure progress"
            ],
            note: "Start with the contact page 404 — it's your fastest win.",
            actions: [{ label: "View Growth Plan", style: "primary", href: "#/growth-plan" }]
          },
          {
            match: ["performance score", "performance low"],
            intro: "Performance is your weakest category at 74/100. Two issues drive most of the problem.",
            metrics: [{ label: "Performance", value: "74/100", tone: "warn" }],
            steps: [
              "Compress homepage images and use WebP or AVIF.",
              "Defer render-blocking JavaScript.",
              "Lazy-load images below the fold."
            ],
            note: "Faster pages improve both user experience and conversions.",
            actions: [{ label: "View Performance Issues", style: "primary", href: "#/issues/performance" }]
          },
          {
            match: ["score low", "score only", "why is my score", "score 82", "website score"],
            intro: "Your website has a strong technical score of 91/100, but performance is currently your weakest category at 74/100.",
            metrics: [
              { label: "Technical", value: "91/100", tone: "good" },
              { label: "Performance", value: "74/100", tone: "warn" },
              { label: "Overall", value: "82/100", tone: "good" }
            ],
            steps: [
              "Optimize large homepage images.",
              "Improve slow-loading resources.",
              "Review mobile performance."
            ],
            note: "I recommend starting with the homepage because it affects an important entry point for visitors.",
            actions: [{ label: "View Priority Issues", style: "primary", href: "#/issues" }]
          },
          {
            match: ["fix first", "fix today", "should i fix", "start"],
            intro: "Start with the issues that cost the most growth. These three have the highest impact on your score:",
            steps: [
              "Optimize your homepage images — Priority #1 at 96/100.",
              "Fix missing page titles on product pages.",
              "Remove render-blocking JavaScript."
            ],
            note: "All three are quick wins that directly raise your performance and SEO scores.",
            actions: [{ label: "View Priority Issues", style: "primary", href: "#/issues" }]
          },
          {
            match: ["most attention", "which page", "which pages", "important page"],
            intro: "The pricing page needs the most attention right now.",
            metrics: [
              { label: "/pricing", value: "68/100", tone: "warn" },
              { label: "/contact", value: "404", tone: "bad" }
            ],
            steps: [
              "Bring the CTA above the fold on mobile.",
              "Fix the heading hierarchy for assistive technology.",
              "Restore /contact, which currently returns a 404."
            ],
            note: "Start with the pricing page — it's your main conversion path.",
            actions: [{ label: "View Pages", style: "primary", href: "#/pages" }]
          },
          {
            match: ["seo"],
            intro: "Your biggest SEO problem is missing page titles and duplicate meta descriptions on product pages.",
            metrics: [{ label: "SEO", value: "86/100", tone: "good" }],
            steps: [
              "Add a unique, descriptive title to every product page.",
              "Write a unique meta description for each page.",
              "Add canonical tags to prevent duplicate-content confusion."
            ],
            note: "Metadata is quick to fix and rarely requires a developer.",
            actions: [{ label: "View SEO Issues", style: "primary", href: "#/issues/seo" }]
          },
          {
            match: ["ai visibility", "ai system", "ai vis", "ai score", "artificial"],
            intro: "AI visibility is at 81/100 — solid, with clear room to improve.",
            metrics: [{ label: "AI Visibility", value: "81/100", tone: "good" }],
            steps: [
              "Add FAQPage structured data to FAQ and support pages.",
              "Strengthen business entity information on key pages.",
              "Add author markup to blog posts."
            ],
            note: "These help AI systems understand and recommend your content.",
            actions: [{ label: "View AI Visibility Issues", style: "primary", href: "#/issues/ai" }]
          },
          {
            match: ["slow", "performance", "speed", "fast"],
            intro: "Performance is your weakest category at 74/100. Homepage images and render-blocking JavaScript are the main culprits.",
            metrics: [{ label: "Performance", value: "74/100", tone: "warn" }],
            steps: [
              "Compress images to WebP or AVIF.",
              "Defer non-critical scripts.",
              "Lazy-load images below the fold."
            ],
            note: "Faster pages improve both user experience and conversions.",
            actions: [{ label: "View Performance Issues", style: "primary", href: "#/issues/performance" }]
          },
          {
            match: ["technical"],
            intro: "Technically, your site is your strongest area at 91/100.",
            metrics: [{ label: "Technical", value: "91/100", tone: "good" }],
            steps: [
              "Restore the /contact page, which is returning a 404.",
              "Enable HSTS security headers.",
              "Add recent pages to your sitemap."
            ],
            actions: [{ label: "View Technical Issues", style: "primary", href: "#/issues/technical" }]
          },
          {
            match: ["accessibility"],
            intro: "Accessibility is at 79/100. The biggest concerns are for users with visual impairments.",
            metrics: [{ label: "Accessibility", value: "79/100", tone: "warn" }],
            steps: [
              "Add labels to form fields on the contact form.",
              "Increase contrast on buttons across 15 pages.",
              "Fix the skipped heading hierarchy on /pricing."
            ],
            actions: [{ label: "View Accessibility Issues", style: "primary", href: "#/issues/accessibility" }]
          },
          {
            match: ["hello", "hey", "hi "],
            intro: "Hello! I'm WebGrowth AI, your website growth analyst."
          },
          {
            match: ["thank"],
            intro: "You're welcome! Run a fresh audit after your fixes and I'll help you measure progress."
          },
          {
            match: ["error", "unavailable", "broken", "bug", "debug"],
            error: true
          }
        ],
        fallback: {
          intro: "Based on your latest audit, I'd prioritize performance and SEO first — they have the highest impact on your growth score of 82/100.",
          metrics: [{ label: "Priority", value: "Performance + SEO", tone: "neutral" }],
          note: "Ask me about a specific category — issues, pages or the growth plan.",
          actions: [{ label: "View Priority Issues", style: "primary", href: "#/issues" }]
        }
      },

      emptyState: {
        title: "AI Growth Advisor",
        text: "Analyze your website first and I'll help you understand what needs attention.",
        cta: "Analyze Website"
      },

      errorState: {
        title: "AI Advisor temporarily unavailable.",
        text: "Your website audit is still available. Try the AI Advisor again shortly.",
        cta: "Try Again"
      },

      pageAnalysis: {
        "/": { score: 80, insight: "This is the entry point for most visitors, and heavy resources are slowing it down.", recommendation: "Compress hero images and defer non-critical scripts to speed up the homepage." },
        "/products": { score: 86, insight: "Product pages are strong overall; metadata consistency is the main opportunity.", recommendation: "Add unique titles and meta descriptions to every product page." },
        "/pricing": { score: 68, insight: "This page needs attention primarily because of performance and SEO issues.", recommendation: "Improve the page loading experience and fix missing metadata." },
        "/contact": { score: null, insight: "This page is unavailable and blocking users from getting in touch.", recommendation: "Restore the contact page and add clear labels to form fields." },
        "/blog": { score: 87, insight: "Blog pages are performing well; author and URL structure are minor opportunities.", recommendation: "Add author markup and shorten long URLs." },
        "/about": { score: 77, insight: "The about page performs acceptably; entity and contrast issues hold it back.", recommendation: "Complete business information and improve text contrast." }
      }
    }
  };
})(window);
