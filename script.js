/*!
 * Copyright © 2026 VitaBridge Consulting. All Rights Reserved.
 * Proprietary and confidential. No part of this file may be copied, reused,
 * or redistributed without prior written permission. See LICENSE.
 */
/* ============================
   N8N AUTOMATION CONFIG
   After creating your n8n Cloud instance, set N8N_BASE to your instance's
   webhook base, e.g. "https://YOURNAME.app.n8n.cloud/webhook".
   Leave it "" to fully disable network posting (forms keep working as before).
   The paths must match the webhook nodes in the imported workflows.
============================ */
const N8N_BASE = "https://nikitazakaidze.app.n8n.cloud/webhook";
const N8N = {
  signup:  N8N_BASE ? N8N_BASE + "/vb-signup"  : "",
  form:    N8N_BASE ? N8N_BASE + "/vb-form"     : "",
  contact: N8N_BASE ? N8N_BASE + "/vb-contact"  : "",
  booking: N8N_BASE ? N8N_BASE + "/vb-booking"  : "",
  quarantine: N8N_BASE ? N8N_BASE + "/vb-quarantine" : "",
};
// POST to an n8n webhook. Resolves true only if n8n answered 2xx; retries once on
// network failure/timeout/5xx so a flaky connection doesn't silently lose a request.
function n8nPost(url, data) {
  if (!url) return Promise.resolve(false);
  const attempt = () => {
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 12000) : null;
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      keepalive: true,
      mode: "cors",
      signal: ctl ? ctl.signal : undefined,
    })
      .then((r) => r.ok)
      .catch((err) => { if (window.console) console.warn("n8n post failed:", err); return false; })
      .then((ok) => { if (timer) clearTimeout(timer); return ok; });
  };
  return attempt().then((ok) => (ok ? true : new Promise((res) => setTimeout(res, 1500)).then(attempt)));
}

/* ============================
   THEME (light / dark) — runs immediately to minimise flash.
   An inline snippet in each page's <head> handles the *initial*
   paint; this block owns the toggle button and persistence.
============================ */
(function themeBoot() {
  try {
    if (!document.documentElement.getAttribute("data-theme")) {
      var stored = localStorage.getItem("vb-theme");
      var initial = stored || (window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      document.documentElement.setAttribute("data-theme", initial);
    }
  } catch (e) {}
})();

document.addEventListener("DOMContentLoaded", () => {

  /* ============================
     THEME TOGGLE BUTTON
     Injected into the nav so every page gets it automatically.
  ============================ */
  (function setupThemeToggle() {
    const navEl = document.getElementById("mainNav");
    if (!navEl || document.getElementById("themeToggle")) return;

    const btn = document.createElement("button");
    btn.id = "themeToggle";
    btn.className = "theme-toggle";
    btn.type = "button";
    btn.setAttribute("aria-label", "Toggle colour theme");
    btn.setAttribute("title", "Toggle colour theme");
    btn.innerHTML = `
      <svg class="theme-icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>
      </svg>
      <svg class="theme-icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4"/>
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>
      </svg>
    `;

    // Place before the Login button so it keeps good tab order; fall back to end.
    const loginBtnEl = document.getElementById("loginBtn");
    if (loginBtnEl && loginBtnEl.parentElement === navEl) {
      navEl.insertBefore(btn, loginBtnEl);
    } else {
      navEl.appendChild(btn);
    }

    const apply = (theme) => {
      document.documentElement.setAttribute("data-theme", theme);
      try { localStorage.setItem("vb-theme", theme); } catch (e) {}
      btn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
    };
    apply(document.documentElement.getAttribute("data-theme") || "light");

    btn.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      apply(next);
    });

    // Follow system changes only when the user hasn't explicitly chosen.
    if (window.matchMedia) {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      const listener = (e) => {
        if (!localStorage.getItem("vb-theme")) {
          apply(e.matches ? "dark" : "light");
        }
      };
      if (mq.addEventListener) mq.addEventListener("change", listener);
      else if (mq.addListener) mq.addListener(listener);
    }
  })();



  /* ============================
     REDUCED MOTION CHECK
  ============================ */
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ============================
     CINEMATIC TEXT SPLITTERS
     Runtime-only splitting — never edits the
     HTML source. Splits .hero-content h1 /
     .hero-subtitle into per-line masks and
     .section-title / .page-hero h1 into per-word
     spans for fade+blur reveal.
  ============================ */
  function splitIntoLines(el, maxLines = 5) {
    if (!el) return;
    // On first call, snapshot the original plain text so we can re-split later
    // (e.g. on viewport resize) without losing the source content.
    if (el.dataset.originalText === undefined) {
      if (el.children.length > 0) return; // nested markup: bail once, forever
      el.dataset.originalText = el.textContent.trim();
    } else {
      // Restore original text before re-splitting.
      el.textContent = el.dataset.originalText;
    }
    if (el.dataset.split === "1" && !el.dataset.resplit) return;
    el.dataset.resplit = "";
    const text = el.dataset.originalText;
    if (!text) return;

    const words = text.split(/\s+/);
    // First pass: render each word as an inline-block so we can measure offsetTop
    el.textContent = "";
    const probe = document.createElement("span");
    probe.style.display = "inline";
    words.forEach((w, i) => {
      const s = document.createElement("span");
      s.style.display = "inline-block";
      s.textContent = w + (i < words.length - 1 ? " " : "");
      probe.appendChild(s);
    });
    el.appendChild(probe);

    // Group words into visual lines by offsetTop
    const lines = [];
    let currentLine = [];
    let currentTop = null;
    probe.querySelectorAll("span").forEach((s) => {
      const top = s.offsetTop;
      if (currentTop === null || Math.abs(top - currentTop) < 2) {
        currentLine.push(s.textContent);
        currentTop = top;
      } else {
        lines.push(currentLine.join("").trimEnd());
        currentLine = [s.textContent];
        currentTop = top;
      }
    });
    if (currentLine.length) lines.push(currentLine.join("").trimEnd());

    // Rebuild with line masks
    el.textContent = "";
    lines.slice(0, maxLines).forEach((lineText, idx) => {
      const mask = document.createElement("span");
      mask.className = "line-mask lm-" + (idx + 1);
      const inner = document.createElement("span");
      inner.className = "line-inner";
      inner.textContent = lineText;
      mask.appendChild(inner);
      el.appendChild(mask);
    });
    el.dataset.split = "1";
  }

  function splitIntoWords(el) {
    if (!el) return;
    if (el.dataset.originalText === undefined) {
      if (el.children.length > 0) return;
      el.dataset.originalText = el.textContent.trim();
    } else {
      el.textContent = el.dataset.originalText;
    }
    if (el.dataset.wsplit === "1" && !el.dataset.resplit) return;
    el.dataset.resplit = "";
    const text = el.dataset.originalText;
    if (!text) return;

    const words = text.split(/\s+/);
    el.textContent = "";
    el.classList.add("word-split");
    words.forEach((w, i) => {
      const s = document.createElement("span");
      s.className = "word";
      s.style.setProperty("--i", i);
      s.textContent = w;
      el.appendChild(s);
      if (i < words.length - 1) el.appendChild(document.createTextNode(" "));
    });
    el.dataset.wsplit = "1";
  }

  function runCinematicSplits() {
    if (prefersReducedMotion) return;
    const heroH1 = document.querySelector(".hero-content h1");
    const heroSub = document.querySelector(".hero-content .hero-subtitle");
    if (heroH1) splitIntoLines(heroH1, 3);
    if (heroSub) splitIntoLines(heroSub, 4);
    document.querySelectorAll(".section-title, .page-hero h1").forEach(splitIntoWords);
  }

  // Reconcile word-split titles that belong to a section which was *already*
  // revealed before the splitter ran. On pages without GSAP the fallback
  // IntersectionObserver can mark an in-view .reveal active before fonts.ready
  // fires the splitter — so the title's freshly-created word spans never get
  // .ws-in and stay invisible, leaving a blank gap with a floating underline.
  // Re-apply .ws-in now that the words exist (page-hero titles included).
  function syncRevealedWordSplits() {
    document.querySelectorAll(".word-split").forEach((w) => {
      if (w.closest(".reveal.active, .page-hero")) w.classList.add("ws-in");
    });
  }

  function runSplitsAndSync() {
    runCinematicSplits();
    syncRevealedWordSplits();
  }

  // Wait for webfonts to settle so line measurement is accurate
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(runSplitsAndSync).catch(runSplitsAndSync);
  } else {
    requestAnimationFrame(runSplitsAndSync);
  }

  // Re-run the splitter when the viewport changes width enough to re-wrap.
  // Without this, a measurement taken at one width stays frozen — "VitaBridge
  // Consulting" ends up with line masks computed for the wrong layout.
  let lastSplitWidth = window.innerWidth;
  let resplitTimer = null;
  window.addEventListener("resize", () => {
    if (Math.abs(window.innerWidth - lastSplitWidth) < 30) return;
    if (resplitTimer) clearTimeout(resplitTimer);
    resplitTimer = setTimeout(() => {
      lastSplitWidth = window.innerWidth;
      document.querySelectorAll("[data-original-text]").forEach((el) => {
        el.dataset.resplit = "1";
      });
      runCinematicSplits();
      // Any .line-mask that existed is now re-built; reapply .lm-ready so the
      // new masks aren't stuck in their pre-animation state.
      document.querySelectorAll(".line-mask").forEach((m) => m.classList.add("lm-ready"));
      document.querySelectorAll(".word-split").forEach((w) => {
        if (w.closest(".reveal.active, .page-hero")) w.classList.add("ws-in");
      });
    }, 220);
  });

  /* ============================
     MOBILE NAV TOGGLE
  ============================ */
  const hamburger = document.getElementById("hamburger");
  const nav = document.getElementById("mainNav");

  if (hamburger && nav) {
    hamburger.addEventListener("click", () => {
      hamburger.classList.toggle("active");
      nav.classList.toggle("open");
    });

    nav.querySelectorAll(".nav-link").forEach(link => {
      link.addEventListener("click", () => {
        hamburger.classList.remove("active");
        nav.classList.remove("open");
      });
    });
  }

  /* ============================
     HERO STAGGER ENTRANCE
  ============================ */
  const heroContent = document.querySelector(".hero-content");
  if (heroContent) {
    const activateHero = () => {
      heroContent.classList.add("loaded");
      heroContent.querySelectorAll(".line-mask").forEach((m) => m.classList.add("lm-ready"));
    };
    if (prefersReducedMotion) {
      activateHero();
    } else {
      // Wait a tick past splitter so masks exist before we toggle .lm-ready.
      // document.fonts.ready resolves asynchronously, so delay hero activation
      // until after splits can run.
      const kickHero = () => requestAnimationFrame(activateHero);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(kickHero).catch(kickHero);
      } else {
        requestAnimationFrame(kickHero);
      }
    }
  }

  /* ============================
     ACCORDION
  ============================ */
  document.querySelectorAll(".accordion-header").forEach(button => {
    button.addEventListener("click", () => {
      button.parentElement.classList.toggle("active");
    });
  });

  /* ============================
     SMOOTH SCROLL FOR ANCHOR LINKS
  ============================ */
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener("click", (e) => {
      const target = document.querySelector(anchor.getAttribute("href"));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  /* ============================
     GSAP SCROLL ANIMATIONS
     (only on landing page, only if GSAP loaded)
  ============================ */
  if (typeof gsap !== "undefined" && typeof ScrollTrigger !== "undefined" && !prefersReducedMotion) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.defaults({ ease: "expo.out" });

    // Helper: fire the CSS-driven cinematic reveals (.active on the section,
    // .ws-in on any word-split titles inside it). One-way: once a section has
    // been revealed we never tear it back down — reversing the split-word
    // transforms on scroll-up caused words to overlap the adjacent line.
    const activateCinematic = (el) => {
      el.classList.add("active");
      el.querySelectorAll(".word-split").forEach((w) => w.classList.add("ws-in"));
    };

    /* ----- SECTION REVEALS (layered entrance, one-way) ----- */
    const dedicatedAnimated = ".program-card, .advantage-item, .trust-item, .journey-step, .accordion-item";
    document.querySelectorAll(".reveal").forEach((el) => {
      if (el.matches(dedicatedAnimated)) return;
      gsap.fromTo(el,
        { opacity: 0, y: 48 },
        {
          opacity: 1,
          y: 0,
          duration: 1.6,
          ease: "expo.out",
          scrollTrigger: {
            trigger: el,
            start: "top 85%",
            toggleActions: "play none none none",
            onEnter: () => activateCinematic(el)
          }
        }
      );
    });

    /* ----- HERO PARALLAX -----
       Deliberately NOT done in JavaScript any more. Both the old GSAP scrub
       and a hand-rolled scroll handler update the hero transform on the main
       thread, but Safari scrolls on the compositor thread — on an instant
       jump back to the top it paints the new scroll position a frame before
       the main-thread scroll event fires, leaving the hero shifted/dimmed for
       that frame ("the delay on the first screen"). The parallax is now a
       pure-CSS scroll-driven animation (see `animation-timeline: scroll()` in
       styles.css), which the browser evaluates on the compositor in lockstep
       with the scroll, so jump-to-top is always perfectly in sync. Browsers
       without scroll-timeline support just get a static hero — no flash. */

    /* ----- PROGRAMS: staggered card reveal ----- */
    const programCards = document.querySelectorAll(".program-card");
    if (programCards.length > 0) {
      gsap.fromTo(programCards,
        { opacity: 0, y: 60 },
        {
          opacity: 1,
          y: 0,
          duration: 1.3,
          stagger: 0.22,
          ease: "expo.out",
          scrollTrigger: {
            trigger: "#programs",
            start: "top 70%",
            toggleActions: "play none none none"
          }
        }
      );
    }

    /* ----- WHY ARMENIA: "new chapter" entrance ----- */
    const whyArmenia = document.querySelector("#why-armenia");
    if (whyArmenia) {
      const advantageItems = whyArmenia.querySelectorAll(".advantage-item");
      if (advantageItems.length > 0) {
        gsap.fromTo(advantageItems,
          { opacity: 0, x: -40 },
          {
            opacity: 1,
            x: 0,
            duration: 1.2,
            stagger: 0.18,
            ease: "expo.out",
            scrollTrigger: {
              trigger: whyArmenia,
              start: "top 70%",
              toggleActions: "play none none none"
            }
          }
        );
      }
    }

    /* ----- JOURNEY: one-shot per-step reveal, no scrub (fixes scroll-up flicker) ----- */
    const journeySteps = document.querySelectorAll(".journey-step");

    if (journeySteps.length > 0) {
      journeySteps.forEach((step) => {
        gsap.fromTo(step,
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 1.0,
            ease: "expo.out",
            scrollTrigger: {
              trigger: step,
              start: "top 88%",
              toggleActions: "play none none none",
              onEnter: () => step.classList.add("active")
            }
          }
        );
      });
    }

    /* ----- TRUST GRID: staggered reveal ----- */
    const trustItems = document.querySelectorAll(".trust-item");
    if (trustItems.length > 0) {
      gsap.fromTo(trustItems,
        { opacity: 0, y: 44 },
        {
          opacity: 1,
          y: 0,
          duration: 1.2,
          stagger: 0.16,
          ease: "expo.out",
          scrollTrigger: {
            trigger: "#trust",
            start: "top 75%",
            toggleActions: "play none none none"
          }
        }
      );
    }

    /* ----- FAQ: gentle entrance, accordion handles the rest ----- */
    const faqSection = document.querySelector("#faq");
    if (faqSection) {
      const accordionItems = faqSection.querySelectorAll(".accordion-item");
      gsap.fromTo(accordionItems,
        { opacity: 0, y: 32 },
        {
          opacity: 1,
          y: 0,
          duration: 1.1,
          stagger: 0.14,
          ease: "expo.out",
          scrollTrigger: {
            trigger: faqSection,
            start: "top 75%",
            toggleActions: "play none none none"
          }
        }
      );
    }

    /* ----- FINAL CTA: soft entrance ----- */
    const ctaSection = document.querySelector(".cta-section");
    if (ctaSection) {
      gsap.fromTo(ctaSection.querySelector(".cta-content"),
        { opacity: 0, y: 48 },
        {
          opacity: 1,
          y: 0,
          duration: 1.5,
          ease: "expo.out",
          scrollTrigger: {
            trigger: ctaSection,
            start: "top 80%",
            toggleActions: "play none none none"
          }
        }
      );
    }

    // After all splits + ScrollTriggers are set up, refresh once webfonts
    // finish so trigger positions account for any late layout shifts, then
    // force-activate any .reveal element already in (or near) the viewport so
    // sections that start above the trigger threshold don't render at opacity 0.
    const activateInViewReveals = () => {
      const vh = window.innerHeight || document.documentElement.clientHeight;
      document.querySelectorAll(".reveal").forEach((el) => {
        if (el.classList.contains("active")) return;
        const r = el.getBoundingClientRect();
        if (r.top < vh * 0.95 && r.bottom > 0) {
          activateCinematic(el);
          gsap.set(el, { clearProps: "opacity,transform" });
        }
      });
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        ScrollTrigger.refresh();
        activateInViewReveals();
      }).catch(activateInViewReveals);
    } else {
      requestAnimationFrame(activateInViewReveals);
    }

  } else if (!prefersReducedMotion) {
    /* ----- FALLBACK: simple IntersectionObserver if no GSAP ----- */
    const reveals = document.querySelectorAll(".reveal");
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("active");
          // Fire cinematic word-split reveals inside the section
          entry.target.querySelectorAll(".word-split").forEach((w) => w.classList.add("ws-in"));
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });

    reveals.forEach(el => revealObserver.observe(el));

    // Also catch standalone word-split titles that aren't inside a .reveal
    // (e.g. the initial .page-hero h1 on interior pages).
    const looseWordSplits = document.querySelectorAll(".word-split");
    if (looseWordSplits.length > 0) {
      const wsObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add("ws-in");
            wsObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.2 });
      looseWordSplits.forEach(el => wsObserver.observe(el));
    }

    // Fallback: activate journey steps sequentially
    const journeySteps = document.querySelectorAll(".journey-step");
    if (journeySteps.length > 0) {
      const stepObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add("active");
          }
        });
      }, { threshold: 0.3 });
      journeySteps.forEach(el => stepObserver.observe(el));
    }
  } else {
    /* ----- REDUCED MOTION: make everything visible ----- */
    document.querySelectorAll(".reveal").forEach(el => el.classList.add("active"));
    document.querySelectorAll(".journey-step").forEach(el => el.classList.add("active"));
    document.querySelectorAll(".line-mask").forEach(m => m.classList.add("lm-ready"));
    document.querySelectorAll(".word-split").forEach(w => w.classList.add("ws-in"));
  }

  // Safety net: reveal .page-hero word-split titles immediately on interior
  // pages (they sit above the fold, so the normal scroll trigger wouldn't
  // fire). Must run AFTER the splitter has finished, so chain off fonts.ready
  // with the same ordering as the splitter above.
  if (!prefersReducedMotion) {
    const revealPageHeroTitles = () => {
      const pageHero = document.querySelector(".page-hero");
      if (!pageHero) return;
      pageHero.querySelectorAll(".word-split").forEach((w) => {
        // Double rAF so the base CSS paints before .ws-in transitions start
        requestAnimationFrame(() => {
          requestAnimationFrame(() => w.classList.add("ws-in"));
        });
      });
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(revealPageHeroTitles).catch(revealPageHeroTitles);
    } else {
      requestAnimationFrame(revealPageHeroTitles);
    }
  }

});

/* ============================
   FIREBASE SETUP
============================ */
const firebaseConfig = {
  apiKey: "AIzaSyDkHrapWQGe-fo-Y_flshYrwNnTcLRSl-I",
  authDomain: "surrogacydz.firebaseapp.com",
  projectId: "surrogacydz",
  storageBucket: "surrogacydz.firebasestorage.app",
  messagingSenderId: "877548005847",
  appId: "1:877548005847:web:3f7ea1ee01f4072c404392",
  measurementId: "G-KD069RCH18"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();

/* ============================
   UI ELEMENTS
============================ */
const loginBtn = document.getElementById("loginBtn");
const signupBtn = document.getElementById("signupBtn");
const logoutBtn = document.getElementById("logoutBtn");
const authModal = document.getElementById("authModal");
const authTitle = document.getElementById("authTitle");
const authForm = document.getElementById("authForm");
const authConfirm = document.getElementById("authConfirm");
const authMessage = document.getElementById("authMessage");

let isSignup = false;

/* ============================
   OPEN MODAL
============================ */
if (loginBtn) {
  loginBtn.addEventListener("click", () => {
    isSignup = false;
    authTitle.textContent = "Login";
    authConfirm.style.display = "none";
    authModal.style.display = "flex";
  });
}

if (signupBtn) {
  signupBtn.addEventListener("click", () => {
    isSignup = true;
    authTitle.textContent = "Sign Up";
    authConfirm.style.display = "block";
    authModal.style.display = "flex";
  });
}

if (authModal) {
  authModal.addEventListener("click", (e) => {
    if (e.target === authModal) {
      authModal.style.display = "none";
    }
  });
}

/* ============================
   AUTH SUBMIT
============================ */
if (authForm) {
  authForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("authEmail").value;
    const password = document.getElementById("authPassword").value;
    const confirm = document.getElementById("authConfirm").value;

    try {
      if (isSignup) {
        if (password !== confirm) {
          authMessage.textContent = "Passwords do not match.";
          return;
        }

        const userCred = await auth.createUserWithEmailAndPassword(email, password);
        await userCred.user.sendEmailVerification();
        n8nPost(N8N.signup, { email }); // CP2: create client row (status Registered)
        authMessage.textContent = "Verification email sent. Check spam folder.";
      } else {
        const userCred = await auth.signInWithEmailAndPassword(email, password);

        if (!userCred.user.emailVerified) {
          authMessage.textContent = "Please verify your email first.";
          return;
        }

        authModal.style.display = "none";
      }
    } catch (err) {
      console.error(err);
      authMessage.textContent = err.message;
    }
  });
}

/* ============================
   LOGOUT
============================ */
if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await auth.signOut();
    window.location.href = "index.html";
  });
}

/* ============================
   AUTH STATE
============================ */
auth.onAuthStateChanged((user) => {
  const profileContainer = document.getElementById("profileContainer");
  const profileEmail = document.getElementById("profileEmail");

  if (!profileContainer || !profileEmail) return;

  if (user && user.emailVerified) {
    if (loginBtn) loginBtn.style.display = "none";
    if (signupBtn) signupBtn.style.display = "none";
    profileContainer.style.display = "flex";
    profileEmail.textContent = user.email;
  } else {
    if (loginBtn) loginBtn.style.display = "inline-block";
    if (signupBtn) signupBtn.style.display = "inline-block";
    profileContainer.style.display = "none";
  }
});

/* ============================
   FORGOT PASSWORD
============================ */
const forgotPassword = document.getElementById("forgotPassword");
if (forgotPassword) {
  forgotPassword.addEventListener("click", async () => {
    const email = document.getElementById("authEmail").value;

    if (!email) {
      authMessage.textContent = "Please enter your email above first.";
      return;
    }

    try {
      await auth.sendPasswordResetEmail(email);
      authMessage.textContent = "Password reset email sent. Check spam folder.";
    } catch (err) {
      console.error(err);
      authMessage.textContent = err.message;
    }
  });
}

/* ============================
   LONG-FORM PAGES (eligibility / consultation / program overview)
   Show the thank-you state on submit. No backend wired up yet.

   Anti-spam hardening (all client-side until a backend exists):
     1. Honeypot  — the hidden `hp_ref` field must stay empty.
     2. Timing    — a real person takes >3s to fill a multi-step form; bots submit instantly.
     3. Origin    — only accept submissions served from our own known hosts.
   When a real backend is wired up, run guardLeadForm()'s checks server-side too —
   client-side checks deter naive bots but can be bypassed by a determined attacker.
============================ */
(function () {
  // Hosts the forms are legitimately served from (extend if you add domains/staging).
  const ALLOWED_HOSTS = [
    "vitabridgeconsulting.net",
    "www.vitabridgeconsulting.net",
    "localhost",
    "127.0.0.1",
  ];
  const MIN_FILL_MS = 3000; // submissions faster than this are almost certainly bots

  function isSpam(form, loadedAt) {
    // 1. Honeypot tripped
    const hp = form.querySelector('input[name="hp_ref"]');
    if (hp && hp.value.trim() !== "") return "honeypot";
    // 2. Submitted impossibly fast
    if (Date.now() - loadedAt < MIN_FILL_MS) return "too-fast";
    // 3. Off-origin (page cloned/scraped onto another domain, or cross-site post)
    if (ALLOWED_HOSTS.indexOf(window.location.hostname) === -1) return "bad-origin";
    return null;
  }

  const formIds = ["eligibilityForm", "consultationForm", "programOverviewForm"];
  formIds.forEach((id) => {
    const form = document.getElementById(id);
    const thankYou = document.getElementById("thankYou");
    if (!form || !thankYou) return;
    const loadedAt = Date.now(); // when this form became available to the user
    const errorBox = form.querySelector(".form-error");
    const submitBtn = form.querySelector('button[type="submit"]');
    const showThanks = () => {
      form.setAttribute("hidden", "");
      thankYou.removeAttribute("hidden");
      thankYou.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (submitBtn && submitBtn.disabled) return; // already sending
      if (errorBox) errorBox.setAttribute("hidden", "");

      const sourceMap = {
        eligibilityForm: "eligibility",
        consultationForm: "consultation",
        programOverviewForm: "program-overview",
      };
      // Route each form to its workflow:
      //   eligibility  → WF3 (contact auto-reply + escalate)
      //   consultation → WF4 (booking calendar + .ics)
      //   program-overview → WF2 (forms-to-notion)
      const endpointMap = {
        eligibilityForm: N8N.contact,
        consultationForm: N8N.booking,
        programOverviewForm: N8N.form,
      };
      const data = Object.fromEntries(new FormData(form).entries());
      delete data.hp_ref; // honeypot — never forward it
      data.source = sourceMap[id] || "form";

      const reason = isSpam(form, loadedAt);
      if (reason) {
        // Looks like a bot, but never discard silently: a real person whose browser
        // autofilled the honeypot or who filled the form very fast would vanish.
        // Park it in a quarantine row + alert email so a human can review it.
        // The visitor sees the normal thank-you so bots can't tell they were flagged.
        if (window.console) console.warn("Submission quarantined:", reason);
        if (reason !== "bad-origin") {
          n8nPost(N8N.quarantine, Object.assign({ quarantineReason: reason, form: id }, data));
        }
        form.reset();
        showThanks();
        return;
      }

      // Real submission → n8n webhook (creates/updates the client's Notion row).
      // Only show the thank-you once n8n has actually accepted it.
      if (submitBtn) submitBtn.disabled = true;
      n8nPost(endpointMap[id] || N8N.form, data).then((ok) => {
        if (submitBtn) submitBtn.disabled = false;
        if (ok) { showThanks(); return; }
        if (errorBox) {
          errorBox.removeAttribute("hidden");
          errorBox.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    });
  });
})();

/* ============================
   ACCOUNT PAGE
============================ */
(function () {
  const accountPage = document.getElementById("accountPage");
  if (!accountPage) return;

  const signedIn = document.getElementById("accountSignedIn");
  const signedOut = document.getElementById("accountSignedOut");
  const accountEmail = document.getElementById("accountEmail");
  const loginTrigger = document.getElementById("accountLoginTrigger");
  const accountLogoutBtn = document.getElementById("accountLogoutBtn");

  const passwordForm = document.getElementById("changePasswordForm");
  const passwordMessage = document.getElementById("passwordMessage");

  function setMessage(el, text, type) {
    if (!el) return;
    el.textContent = text;
    el.classList.remove("success", "error");
    if (type) el.classList.add(type);
  }

  auth.onAuthStateChanged((user) => {
    if (user && user.emailVerified) {
      signedIn.removeAttribute("hidden");
      signedOut.setAttribute("hidden", "");
      accountEmail.textContent = user.email;
    } else {
      signedIn.setAttribute("hidden", "");
      signedOut.removeAttribute("hidden");
    }
  });

  if (loginTrigger) {
    loginTrigger.addEventListener("click", () => {
      const btn = document.getElementById("loginBtn");
      if (btn) btn.click();
    });
  }

  if (accountLogoutBtn) {
    accountLogoutBtn.addEventListener("click", async () => {
      await auth.signOut();
      window.location.href = "index.html";
    });
  }

  async function reauthenticate(currentPassword) {
    const user = auth.currentUser;
    if (!user) throw new Error("Not signed in.");
    const cred = firebase.auth.EmailAuthProvider.credential(user.email, currentPassword);
    await user.reauthenticateWithCredential(cred);
  }

  if (passwordForm) {
    passwordForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      setMessage(passwordMessage, "Updating…");
      const currentPassword = document.getElementById("currentPassword").value;
      const newPassword = document.getElementById("newPassword").value;
      const confirmNewPassword = document.getElementById("confirmNewPassword").value;
      if (newPassword !== confirmNewPassword) {
        setMessage(passwordMessage, "New passwords do not match.", "error");
        return;
      }
      try {
        await reauthenticate(currentPassword);
        await auth.currentUser.updatePassword(newPassword);
        setMessage(passwordMessage, "Password updated successfully.", "success");
        passwordForm.reset();
      } catch (err) {
        console.error(err);
        setMessage(passwordMessage, err.message || "Could not update password.", "error");
      }
    });
  }
})();

/* ============================================
   LUXURY LAYER — cursor, scroll-aware nav
   ============================================
   Appended, purely additive. Does not touch
   any existing handlers above this block.
   ============================================ */
(function luxuryLayer() {
  const supportsFinePointer = window.matchMedia &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---- Custom cursor ---- */
  if (supportsFinePointer) {
    const cursor = document.createElement('div');
    cursor.id = 'lux-cursor';
    const ring = document.createElement('div');
    ring.id = 'lux-cursor-ring';
    document.body.appendChild(cursor);
    document.body.appendChild(ring);

    let mx = -100, my = -100, rx = -100, ry = -100;
    let rafId = null;

    const onMove = (e) => {
      mx = e.clientX;
      my = e.clientY;
      // Move via transform (not left/top): a transform-only change is
      // composited and does NOT repaint the region behind the cursor.
      // left/top forced a per-frame repaint that Safari failed to clear over
      // the hero's mix-blend-mode image, leaving an afterimage trail and a
      // leftover paint rectangle (the "square"). translate3d also keeps the
      // dot on its own GPU layer. The trailing translate(-50%,-50%) re-centres
      // it regardless of the current (hover-animated) size.
      cursor.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0) translate(-50%,-50%)';
      if (!document.body.classList.contains('lux-ready')) {
        document.body.classList.add('lux-ready');
      }
    };
    document.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', () => {
      cursor.style.opacity = '0';
      ring.style.opacity = '0';
    });
    document.addEventListener('mouseenter', () => {
      if (document.body.classList.contains('lux-ready')) {
        cursor.style.opacity = '';
        ring.style.opacity = '';
      }
    });

    const animateRing = () => {
      rx += (mx - rx) * 0.14;
      ry += (my - ry) * 0.14;
      ring.style.transform = 'translate3d(' + rx + 'px,' + ry + 'px,0) translate(-50%,-50%)';
      rafId = requestAnimationFrame(animateRing);
    };
    animateRing();

    // Hover state on interactive elements
    const hoverSelector = 'a, button, input, textarea, select, label, .accordion-header, .insight-card, .feature-card, .program-card, .advantage-item, .trust-item, .journey-step, .insight-link, .nav-link, .hamburger';
    document.addEventListener('mouseover', (e) => {
      if (e.target.closest(hoverSelector)) {
        document.body.classList.add('lux-hover');
      }
    });
    document.addEventListener('mouseout', (e) => {
      if (e.target.closest(hoverSelector) &&
          (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest(hoverSelector))) {
        document.body.classList.remove('lux-hover');
      }
    });
  }

  /* ---- Scroll-aware nav states ---- */
  const header = document.querySelector('.header');
  if (header) {
    const darkSelectors = '.cta-section, .footer, .journey-section';
    const updateNav = () => {
      const scrolled = window.scrollY > 40;
      let onDark = false;
      document.querySelectorAll(darkSelectors).forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top <= 90 && r.bottom >= 90) onDark = true;
      });
      header.classList.toggle('on-dark', onDark);
      header.classList.toggle('scrolled', scrolled && !onDark);
      document.body.classList.toggle('on-dark-section', onDark);
    };
    updateNav();
    let scrollRaf = null;
    window.addEventListener('scroll', () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        updateNav();
        scrollRaf = null;
      });
    }, { passive: true });
    window.addEventListener('resize', updateNav);
  }
})();

/* ============================
   COOKIE CONSENT + META (FACEBOOK) PIXEL — consent-gated.
   The Meta Pixel only loads after the visitor explicitly accepts.
   Choice is stored in localStorage ("vb-cookie-consent": granted|denied).
   No <noscript> tracking beacon is used, since it could not honour consent.
============================ */
(function cookieConsent() {
  var STORAGE_KEY = "vb-cookie-consent";
  var META_PIXEL_ID = "1021667343722948";
  var pixelLoaded = false;

  function loadMetaPixel() {
    if (pixelLoaded || window.fbq) return;
    pixelLoaded = true;
    /* Standard Meta Pixel base code (noscript beacon intentionally omitted). */
    !(function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n;
      n.loaded = !0;
      n.version = "2.0";
      n.queue = [];
      t = b.createElement(e);
      t.async = !0;
      t.src = v;
      s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", META_PIXEL_ID);
    window.fbq("track", "PageView");
  }

  var GA_MEASUREMENT_ID = "G-KD069RCH18";
  var gaLoaded = false;

  function loadGA() {
    if (gaLoaded) return;
    gaLoaded = true;
    /* Google Analytics 4, loaded directly via gtag.js. */
    var script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_MEASUREMENT_ID;
    document.head.appendChild(script);

    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    window.gtag = gtag;
    gtag("js", new Date());
    gtag("config", GA_MEASUREMENT_ID);
  }

  function loadConsentedTags() {
    loadGA();
    loadMetaPixel();
  }

  function getConsent() {
    try { return localStorage.getItem(STORAGE_KEY); } catch (e) { return null; }
  }
  function setConsent(value) {
    try { localStorage.setItem(STORAGE_KEY, value); } catch (e) {}
  }

  function removeBanner() {
    var el = document.getElementById("vb-cookie-banner");
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function buildBanner() {
    if (document.getElementById("vb-cookie-banner")) return;
    var banner = document.createElement("div");
    banner.id = "vb-cookie-banner";
    banner.className = "vb-cc";
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-live", "polite");
    banner.setAttribute("aria-label", "Cookie consent");
    banner.innerHTML =
      '<p class="vb-cc-text">We use cookies, analytics, and the Meta (Facebook) Pixel to understand how our site is used and to measure our advertising. These load only with your consent. See our <a href="privacy-policy.html">Privacy Policy</a>.</p>' +
      '<div class="vb-cc-actions">' +
      '<button type="button" class="vb-cc-btn vb-cc-decline" id="vbCcDecline">Decline</button>' +
      '<button type="button" class="vb-cc-btn vb-cc-accept" id="vbCcAccept">Accept</button>' +
      "</div>";
    document.body.appendChild(banner);
    document.getElementById("vbCcAccept").addEventListener("click", function () {
      setConsent("granted");
      removeBanner();
      loadConsentedTags();
    });
    document.getElementById("vbCcDecline").addEventListener("click", function () {
      setConsent("denied");
      removeBanner();
    });
  }

  /* Let visitors reopen the choice from a "Cookie Settings" footer link. */
  window.vbOpenCookieSettings = function () {
    buildBanner();
  };

  function init() {
    var links = document.querySelectorAll(".vb-cookie-settings");
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener("click", function (e) {
        e.preventDefault();
        window.vbOpenCookieSettings();
      });
    }
    var consent = getConsent();
    if (consent === "granted") {
      loadConsentedTags();
    } else if (consent !== "denied") {
      buildBanner();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
