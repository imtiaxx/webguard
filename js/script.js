/* ==========================================================================
   WebGrowth AI — Landing Page Scripts
   Modules:
   1. Helpers
   2. Navbar: scroll state + active section
   3. Mobile menu
   4. Smooth scrolling
   5. Scroll reveal
   6. Dashboard micro-animations (rings, bars, chart)
   7. Animated counters + progress
   8. Growth plan progress
   9. AI advisor chat (typing animation)
   10. Pricing card interaction
   ========================================================================== */

(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------------
     1. Helpers
     ------------------------------------------------------------------------ */
  function onIntersect(elements, callback, rootMargin) {
    if (typeof IntersectionObserver === "undefined") {
      callback(elements);
      return;
    }
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            callback([entry.target]);
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: rootMargin || "0px 0px -10% 0px", threshold: 0.15 }
    );
    elements.forEach(function (el) {
      observer.observe(el);
    });
  }

  function animateValue(el, from, to, duration, suffix) {
    var start = null;
    suffix = suffix || "";

    function step(timestamp) {
      if (!start) start = timestamp;
      var progress = Math.min((timestamp - start) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(from + (to - from) * eased) + suffix;
      if (progress < 1) {
        window.requestAnimationFrame(step);
      }
    }

    window.requestAnimationFrame(step);
  }

  /* ------------------------------------------------------------------------
     2. Navbar: scroll state + active section
     ------------------------------------------------------------------------ */
  var navbar = document.getElementById("navbar");
  var sections = document.querySelectorAll("main section[id], main div[id]");
  var navLinks = document.querySelectorAll(".nav-link");

  function onScrollNav() {
    if (window.scrollY > 12) {
      navbar.classList.add("scrolled");
    } else {
      navbar.classList.remove("scrolled");
    }

    // Active section highlight
    var pos = window.scrollY + navbar.offsetHeight + 40;
    var current = "hero";
    sections.forEach(function (sec) {
      if (pos >= sec.offsetTop) current = sec.id;
    });

    navLinks.forEach(function (link) {
      var target = link.getAttribute("href").replace("#", "");
      if (target === current) {
        link.classList.add("active");
      } else {
        link.classList.remove("active");
      }
    });
  }

  window.addEventListener("scroll", onScrollNav, { passive: true });
  onScrollNav();

  /* ------------------------------------------------------------------------
     3. Mobile menu
     ------------------------------------------------------------------------ */
  var hamburger = document.getElementById("hamburger");
  var mobileMenu = document.createElement("nav");
  mobileMenu.className = "mobile-nav";
  mobileMenu.id = "mobileNav";
  mobileMenu.setAttribute("aria-label", "Mobile navigation");
  mobileMenu.innerHTML =
    '<a href="#product">Product</a>' +
    '<a href="#how-it-works">How It Works</a>' +
    '<a href="#features">Features</a>' +
    '<a href="#pricing">Pricing</a>' +
    '<a href="#" class="btn btn-ghost">Sign In</a>' +
    '<a href="#pricing" class="btn btn-primary">Analyze Website</a>';
  document.body.appendChild(mobileMenu);

  function closeMenu() {
    hamburger.classList.remove("open");
    mobileMenu.classList.remove("open");
    document.body.classList.remove("nav-open");
    hamburger.setAttribute("aria-expanded", "false");
  }

  hamburger.addEventListener("click", function () {
    var isOpen = mobileMenu.classList.toggle("open");
    hamburger.classList.toggle("open", isOpen);
    document.body.classList.toggle("nav-open", isOpen);
    hamburger.setAttribute("aria-expanded", String(isOpen));
  });

  mobileMenu.addEventListener("click", function (e) {
    if (e.target.tagName === "A") closeMenu();
  });

  /* ------------------------------------------------------------------------
     4. Smooth scrolling
     ------------------------------------------------------------------------ */
  document.querySelectorAll('a[href^="#"]').forEach(function (link) {
    link.addEventListener("click", function (e) {
      var href = link.getAttribute("href");
      if (href.length < 2) return;
      var target = document.querySelector(href);
      if (!target) return;

      e.preventDefault();
      var y = target.getBoundingClientRect().top + window.pageYOffset - navbar.offsetHeight + 4;
      window.scrollTo({ top: y, behavior: reduceMotion ? "auto" : "smooth" });
      history.replaceState(null, "", href);
    });
  });

  /* ------------------------------------------------------------------------
     5. Scroll reveal
     ------------------------------------------------------------------------ */
  var revealEls = document.querySelectorAll(".reveal");
  if (reduceMotion) {
    revealEls.forEach(function (el) {
      el.classList.add("visible");
    });
  } else {
    onIntersect(revealEls, function (els) {
      els.forEach(function (el) {
        el.classList.add("visible");
      });
    });
  }

  /* ------------------------------------------------------------------------
     6. Dashboard micro-animations
     ------------------------------------------------------------------------ */
  var ringElements = document.querySelectorAll(".ring-progress");

  function circleLength(el) {
    var r = parseFloat(el.getAttribute("r"));
    return 2 * Math.PI * r;
  }

  function animateRing(el, duration) {
    var score = parseInt(el.getAttribute("data-score"), 10);
    var length = circleLength(el);
    var target = length * (1 - score / 100);

    if (reduceMotion) {
      el.style.strokeDashoffset = target;
      return;
    }

    var start = null;
    function step(timestamp) {
      if (!start) start = timestamp;
      var progress = Math.min((timestamp - start) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      el.style.strokeDashoffset = length - (length - target) * eased;
      if (progress < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }

  // Mini chart bars
  var chartBars = document.querySelectorAll(".mini-chart-bars span");
  chartBars.forEach(function (bar, i) {
    bar.style.height = bar.getAttribute("data-h") + "%";
    bar.style.animationDelay = i * 90 + "ms";
  });

  // Hero ring + category bars animate when hero visual is in view
  var heroVisual = document.querySelector(".hero-visual");
  var heroRing = document.getElementById("heroRing");
  var heroCatBars = document.querySelectorAll(".hero-visual .cat-fill");

  function animateDashboard() {
    if (heroRing) animateRing(heroRing, 1600);
    heroCatBars.forEach(function (bar) {
      bar.style.width = bar.getAttribute("data-w") + "%";
    });
  }

  if (heroVisual) {
    if (reduceMotion) {
      animateDashboard();
    } else {
      onIntersect([heroVisual], animateDashboard);
    }
  }

  /* ------------------------------------------------------------------------
     7. Animated counters + progress bars
     ------------------------------------------------------------------------ */
  var counters = document.querySelectorAll("[data-count]");
  var mainScore = document.getElementById("mainScore");
  var mainRing = document.getElementById("mainRing");
  var catBars = document.querySelectorAll("#score .cat-fill");

  function animateScoreSection() {
    if (mainScore) animateValue(mainScore, 0, 82, 1600);
    if (mainRing) animateRing(mainRing, 1800);
    catBars.forEach(function (bar) {
      bar.style.width = bar.getAttribute("data-w") + "%";
    });
    counters.forEach(function (el) {
      var target = parseInt(el.getAttribute("data-count"), 10);
      animateValue(el, 0, target, 1400);
    });
  }

  var scoreBoard = document.querySelector(".score-board");
  if (scoreBoard) {
    if (reduceMotion) {
      animateScoreSection();
    } else {
      onIntersect([scoreBoard], animateScoreSection);
    }
  }

  /* ------------------------------------------------------------------------
     8. Growth plan progress
     ------------------------------------------------------------------------ */
  var planProgress = document.getElementById("planProgress");
  var planProgressLabel = document.getElementById("planProgressLabel");
  var plan = document.querySelector(".plan");

  function animatePlan() {
    if (!planProgress) return;
    var target = 100 / 7;
    if (reduceMotion) {
      planProgress.style.width = target + "%";
      if (planProgressLabel) planProgressLabel.textContent = "Day 1 of 7";
      return;
    }
    var start = null;
    function step(timestamp) {
      if (!start) start = timestamp;
      var progress = Math.min((timestamp - start) / 1400, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      planProgress.style.width = target * eased + "%";
      if (progress < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
    if (planProgressLabel) planProgressLabel.textContent = "Day 1 of 7";
  }

  if (plan) {
    if (reduceMotion) {
      animatePlan();
    } else {
      onIntersect([plan], animatePlan);
    }
  }

  /* ------------------------------------------------------------------------
     9. AI advisor chat (typing animation)
     ------------------------------------------------------------------------ */
  var chatWindow = document.getElementById("chatWindow");
  var chatInput = document.getElementById("chatInput");
  var chatSend = document.getElementById("chatSend");

  var scriptedResponses = {
    "why is my website score only 76":
      "Your biggest weaknesses are performance and SEO. Three high-impact issues account for most of the lost score.",
    "what should i fix today":
      "Start with homepage image optimization, then fix the missing page titles across your product pages.",
    "what should i fix first":
      "Start with homepage image optimization, then fix the missing page titles across your product pages.",
    "what is my biggest seo problem":
      "8 of your product pages are missing titles and meta descriptions — that's your biggest SEO opportunity.",
    "how can i improve performance":
      "Compress your homepage images and switch to modern formats like WebP or AVIF to cut load time.",
    "hello":
      "Hello! I've reviewed your latest audit. Ask me anything about your website.",
    "help":
      "Ask me things like: 'Why is my score low?' or 'What should I fix today?'"
  };

  function addMessage(role, text, isTyping) {
    var msg = document.createElement("div");
    msg.className = "chat-msg " + role;

    var avatar = document.createElement("span");
    avatar.className = "chat-avatar";
    avatar.setAttribute("aria-hidden", "true");

    var bubble = document.createElement("div");
    bubble.className = "chat-bubble";
    bubble.textContent = text;

    if (isTyping) bubble.classList.add("typing");

    msg.appendChild(avatar);
    msg.appendChild(bubble);
    chatWindow.appendChild(msg);
    chatWindow.scrollTop = chatWindow.scrollHeight;
    return bubble;
  }

  function addTypingIndicator() {
    var msg = document.createElement("div");
    msg.className = "chat-msg ai";

    var avatar = document.createElement("span");
    avatar.className = "chat-avatar ai-avatar";
    avatar.setAttribute("aria-hidden", "true");

    var bubble = document.createElement("div");
    bubble.className = "chat-bubble typing";
    bubble.innerHTML = '<span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>';

    msg.appendChild(avatar);
    msg.appendChild(bubble);
    chatWindow.appendChild(msg);
    chatWindow.scrollTop = chatWindow.scrollHeight;
    return msg;
  }

  function typeReply(bubble, text, done) {
    if (reduceMotion) {
      bubble.textContent = text;
      if (done) done();
      return;
    }
    var i = 0;
    (function tick() {
      if (i <= text.length) {
        bubble.textContent = text.slice(0, i);
        if (i < text.length) bubble.appendChild(caretEl());
        i += 1;
        chatWindow.scrollTop = chatWindow.scrollHeight;
        setTimeout(tick, 14);
      } else if (done) {
        done();
      }
    })();
  }

  function caretEl() {
    var c = document.createElement("span");
    c.className = "caret";
    return c;
  }

  function getReply(question) {
    var q = question.toLowerCase().trim();
    for (var key in scriptedResponses) {
      if (scriptedResponses.hasOwnProperty(key) && q.indexOf(key) !== -1) {
        return scriptedResponses[key];
      }
    }
    return "Based on your audit, I'd prioritize performance and SEO fixes first — they have the highest impact on your score.";
  }

  function askAI() {
    var question = chatInput.value.trim();
    if (!question) return;

    addMessage("user", question);
    chatInput.value = "";
    chatInput.disabled = true;
    chatSend.disabled = true;

    var typing = addTypingIndicator();

    setTimeout(function () {
      chatWindow.removeChild(typing);
      var bubble = addMessage("ai", "", true);
      typeReply(bubble, getReply(question), function () {
        chatInput.disabled = false;
        chatSend.disabled = false;
        chatInput.focus();
      });
    }, 900);
  }

  if (chatSend && chatInput) {
    chatSend.addEventListener("click", askAI);
    chatInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        askAI();
      }
    });
  }

  /* ------------------------------------------------------------------------
     10. Pricing card interaction
     ------------------------------------------------------------------------ */
  var pricingCards = document.querySelectorAll(".pricing-card");
  pricingCards.forEach(function (card) {
    card.addEventListener("click", function () {
      pricingCards.forEach(function (c) {
        c.classList.remove("selected");
      });
      card.classList.add("selected");
    });
  });
})();