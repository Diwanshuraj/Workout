/**
 * GYMLIFE Application Orchestrator
 * High-voltage GymLife theme system with live classes showcase, dynamic BMI calculator,
 * pricing plans, interactive contact form, scroll-spy, and complete live workout engine.
 */

class AppController {
  constructor() {
    this.currentSection = "home";
    this.scrollSpyObserver = null;
    this.sections = [
      "home",
      "explore",
      "about",
      "classes",
      "tracker",
      "bmi-calculator",
      "pricing",
      "team",
      "contact"
    ];

    // Flagship Video & Gym Form Showcase State
    this.heroMode = "gym"; // "gym" (animated workout demo) or "cinematic"
    this.isAudioMuted = false;
  }

  init() {
    // 1. Render GymLife Signature Sections (Classes, Pricing, Trainers)
    this.renderGymLifeClasses();
    this.renderGymLifePricing();
    this.renderGymLifeTrainers();

    // 2. Initialize and render dynamic workout engine components
    window.dashboard = new DashboardComponent("dashboardMount");
    window.exerciseLibrary = new ExerciseLibraryComponent("exerciseLibraryMount");
    window.routineBuilder = new RoutineBuilderComponent("routineBuilderMount");
    window.workoutSession = new WorkoutSessionComponent("workoutSessionMount");
    window.historyLogs = new HistoryLogsComponent("historyLogsMount");
    window.calculators = new CalculatorsComponent("calculatorsMount");

    window.dashboard.render();
    window.exerciseLibrary.render();
    window.routineBuilder.render();
    window.workoutSession.render();
    window.historyLogs.render();
    window.calculators.render();

    // 3. Setup Scroll-Spy and Back-to-Top
    this.setupScrollSpy();
    this.setupBackToTop();

    // 4. Initial Quick BMI calculation
    this.calculateGymLifeBMI();

    // 5. Initialize Tracker active tab
    const hasActiveSession = window.appState && window.appState.getActiveSession();
    this.switchTrackerTab(hasActiveSession ? "workout" : "dashboard");

    // 6. Initialize Animated Hero Canvas Particles
    this.initHeroParticles();

    // 7. Setup Advanced Animations (Scroll Reveal, Counter, Telemetry)
    this.setupScrollAnimations();
    this.setupCounterAnimation();
    this.setupTelemetrySimulation();

    // 8. Default to live animated workout form showcase
    this.setHeroMode("gym");
  }

  // --- GYMLIFE DYNAMIC SECTIONS RENDERING ---
  renderGymLifeClasses() {
    const grid = document.getElementById("gymlifeClassesGrid");
    if (!grid || typeof GYMLIFE_CLASSES === "undefined") return;

    grid.innerHTML = GYMLIFE_CLASSES.map(
      (cls) => `
      <div class="class-card reveal-item">
        <span class="class-header-badge">${Helpers.escapeHtml(cls.badge)}</span>
        <h3 class="class-title">${Helpers.escapeHtml(cls.title)}</h3>
        <p class="class-desc">${Helpers.escapeHtml(cls.desc)}</p>
        <div class="class-footer">
          <div>
            <span style="color: var(--text-muted); font-size: 0.75rem; text-transform: uppercase; display: block;">Coach</span>
            <span class="class-coach">${Helpers.escapeHtml(cls.coach)}</span>
          </div>
          <button class="btn-gymlife btn-sm" onclick="window.app.startClassWorkout('${cls.category}')">
            Train Now
          </button>
        </div>
      </div>
    `
    ).join("");
  }

  renderGymLifePricing() {
    const grid = document.getElementById("gymlifePricingGrid");
    if (!grid) return;

    const plans = [
      {
        title: "STARTER PRO PLAN",
        price: "39",
        period: "per month",
        billing: "No hidden fees",
        featured: true,
        desc: "Start your fitness journey with personalized workouts, guided routines, and smart tracking built for consistency and strong foundations."
      },
      {
        title: "PRO PERFORMANCE PLAN",
        price: "79",
        period: "per month",
        billing: "Best value",
        featured: false,
        desc: "Unlock full coaching with real-time analytics, expert hypertrophy splits, and nutrition calculators designed for faster, measurable results."
      }
    ];

    grid.innerHTML = plans
      .map(
        (plan) => `
      <div class="nf-pricing-card ${plan.featured ? "featured" : ""}">
        <div class="nf-pricing-card-top">
          <div class="nf-price-display">
            <div class="nf-price-amount">$${plan.price}<span>/${plan.period.replace("per ", "").slice(0, 2)}</span></div>
            <div class="nf-price-sub">${Helpers.escapeHtml(plan.billing)}</div>
          </div>
          <div class="nf-avatar-stack nf-pricing-avatars">
            <img src="assets/images/trainer-1.jpg" alt="Member" />
            <img src="assets/images/trainer-2.jpg" alt="Member" />
            <img src="assets/images/trainer-4.jpg" alt="Member" />
          </div>
        </div>
        <div>
          <h3 class="nf-pricing-plan-name">${Helpers.escapeHtml(plan.title)}</h3>
          <button class="nf-btn-red nf-pricing-cta" onclick="window.app.handleEnroll('${plan.title}')">
            Start Training
          </button>
          <p class="nf-pricing-desc">${Helpers.escapeHtml(plan.desc)}</p>
        </div>
      </div>
    `
      )
      .join("");
  }

  renderGymLifeTrainers() {
    const grid = document.getElementById("gymlifeTrainersGrid");
    if (!grid || typeof GYMLIFE_TRAINERS === "undefined") return;

    const trainerImages = [
      "assets/images/trainer-1.jpg",
      "assets/images/trainer-2.jpg",
      "assets/images/trainer-3.jpg",
      "assets/images/trainer-4.jpg"
    ];

    grid.innerHTML = GYMLIFE_TRAINERS.map(
      (tr, idx) => `
      <div class="nf-trainer-card">
        <div class="nf-trainer-photo-wrap">
          <img src="${trainerImages[idx % trainerImages.length]}" alt="${Helpers.escapeHtml(tr.name)}" loading="lazy" />
        </div>
        <div class="nf-trainer-meta">
          <h4 class="nf-trainer-name">${Helpers.escapeHtml(tr.name)}</h4>
          <div class="nf-trainer-role">${Helpers.escapeHtml(tr.specialty)}</div>
        </div>
      </div>
    `
    ).join("");
  }

  // --- BMI CALCULATOR ---
  calculateGymLifeBMI(event = null) {
    if (event) event.preventDefault();

    const hEl = document.getElementById("quickBmiHeight");
    const wEl = document.getElementById("quickBmiWeight");
    const scoreEl = document.getElementById("quickBmiScore");
    const statusEl = document.getElementById("quickBmiStatus");

    if (!hEl || !wEl) return;

    const heightCm = parseFloat(hEl.value) || 178;
    const weightKg = parseFloat(wEl.value) || 75;

    const heightM = heightCm / 100;
    const bmi = Math.round((weightKg / (heightM * heightM)) * 10) / 10;

    let status = "Normal Weight";
    let color = "#4ade80";

    if (bmi < 18.5) {
      status = "Underweight";
      color = "#38bdf8";
    } else if (bmi >= 18.5 && bmi <= 24.9) {
      status = "Healthy / Normal";
      color = "#4ade80";
    } else if (bmi >= 25.0 && bmi <= 29.9) {
      status = "Overweight";
      color = "#facc15";
    } else {
      status = "Obese";
      color = "#f87171";
    }

    if (scoreEl) scoreEl.textContent = bmi;
    if (statusEl) {
      statusEl.textContent = status;
      statusEl.style.color = color;
    }

    if (event) {
      this.showToast(`BMI Calculated: ${bmi} (${status})`, "success");
    }
  }

  // --- CONTACT FORM SUBMISSION (Connected to /api/contact -> Supabase) ---
  async handleContactSubmit(event) {
    event.preventDefault();
    const form = document.getElementById("gymlifeContactForm");
    const name = (document.getElementById("contactName")?.value || "").trim();
    const email = (document.getElementById("contactEmail")?.value || "").trim();
    const phoneOrWebsite = (document.getElementById("contactWebsite")?.value || "").trim();
    const message = (document.getElementById("contactMessage")?.value || "").trim();

    if (!name || !email || !message) {
      this.showToast("Please fill in name, email, and message.", "error");
      return;
    }

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phoneOrWebsite, message })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        this.showToast(data.error || "Could not submit message.", "error");
        return;
      }
      this.showToast(data.message || `Thank you, ${name}! Message received.`, "success");
      form?.reset();
    } catch {
      this.showToast("Network error while sending message.", "error");
    }
  }

  // --- NEWSLETTER SUBSCRIPTION (Connected to /api/newsletter -> Supabase) ---
  async handleNewsletterSubmit(event) {
    event.preventDefault();
    const form = event.target;
    const input = form.querySelector('input[type="email"]');
    const email = (input?.value || "").trim();
    if (!email) return;

    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        this.showToast(data.error || "Could not subscribe.", "error");
        return;
      }
      this.showToast(data.message || "Subscribed!", "success");
      form.reset();
    } catch {
      this.showToast("Network error while subscribing.", "error");
    }
  }

  handleEnroll(planTitle) {
    this.showToast(`Selected ${planTitle}! Redirecting to workout plan...`, "success");
    this.scrollToSection("tracker");
  }

  startClassWorkout(category) {
    this.showToast(`Opening training program for ${category}!`, "info");
    this.scrollToSection("tracker");
  }

  // --- CONTINUOUS SCROLL NAVIGATION ---
  scrollToSection(sectionId, event = null) {
    if (event) {
      event.preventDefault();
    }

    const targetEl = document.getElementById(sectionId);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
      this.setActiveNav(sectionId);
    }

    this.closeMobileDrawer();
  }

  switchTrackerTab(tabKey) {
    let target = tabKey || "dashboard";
    if (target === "workout-session" || target === "workout") target = "workout";
    else if (target === "exercises" || target === "exercise-library") target = "exercises";
    else if (target === "routines" || target === "routine-builder") target = "routines";
    else if (target === "logs" || target === "history") target = "history";
    else if (target === "calculators" || target === "tools") target = "calculators";
    else if (target === "dashboard") target = "dashboard";

    // Toggle active button style
    document.querySelectorAll(".tracker-tab-btn").forEach((btn) => {
      if (btn.getAttribute("data-tab") === target) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    });

    // Toggle active panes
    const panes = ["dashboard", "workout", "exercises", "routines", "history", "calculators"];
    panes.forEach((p) => {
      const paneEl = document.getElementById(`tab-${p}`);
      if (!paneEl) return;
      if (p === target) {
        paneEl.classList.remove("hidden");
        paneEl.classList.add("active");
      } else {
        paneEl.classList.add("hidden");
        paneEl.classList.remove("active");
      }
    });

    // Re-render the target component
    try {
      if (target === "dashboard" && window.dashboard) window.dashboard.render();
      else if (target === "workout" && window.workoutSession) window.workoutSession.render();
      else if (target === "exercises" && window.exerciseLibrary) window.exerciseLibrary.render();
      else if (target === "routines" && window.routineBuilder) window.routineBuilder.render();
      else if (target === "history" && window.historyLogs) window.historyLogs.render();
      else if (target === "calculators" && window.calculators) window.calculators.render();
    } catch (err) {
      console.warn("Error re-rendering tracker tab:", err);
    }
  }

  switchTab(tabName) {
    this.switchTrackerTab(tabName);
    this.scrollToSection("tracker");
  }

  scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // --- SCROLL-SPY ---
  setupScrollSpy() {
    const navHeight = 85;
    const observerOptions = {
      root: null,
      rootMargin: `-${navHeight}px 0px -40% 0px`,
      threshold: [0, 0.2]
    };

    this.scrollSpyObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const sectionId = entry.target.id;
          this.setActiveNav(sectionId);
        }
      });
    }, observerOptions);

    this.sections.forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        this.scrollSpyObserver.observe(el);
      }
    });
  }

  setActiveNav(sectionId) {
    this.currentSection = sectionId;

    // Desktop Nav
    document.querySelectorAll(".main-nav-links .nav-link").forEach((link) => {
      if (link.getAttribute("data-section") === sectionId) {
        link.classList.add("active");
      } else {
        link.classList.remove("active");
      }
    });

    // Mobile Bottom Nav
    document.querySelectorAll(".bottom-nav-bar .bottom-nav-item").forEach((item) => {
      if (item.getAttribute("data-section") === sectionId) {
        item.classList.add("active");
      } else {
        item.classList.remove("active");
      }
    });

    // Mobile Drawer
    document.querySelectorAll(".drawer-nav-list .drawer-link").forEach((link) => {
      if (link.getAttribute("data-section") === sectionId) {
        link.classList.add("active");
      } else {
        link.classList.remove("active");
      }
    });
  }

  setupBackToTop() {
    const btn = document.getElementById("btnBackToTop");
    if (!btn) return;

    window.addEventListener(
      "scroll",
      () => {
        if (window.scrollY > 400) {
          btn.classList.add("visible");
        } else {
          btn.classList.remove("visible");
        }
      },
      { passive: true }
    );
  }

  // --- WORKOUT LAUNCHERS ---
  startQuickWorkout() {
    window.workoutSession.startNewSession(null);
    this.scrollToSection("tracker");
  }

  startRoutineById(routineId) {
    const routine = window.appState.getRoutineById(routineId);
    if (!routine) return;
    window.workoutSession.startNewSession(routine);
    this.scrollToSection("tracker");
  }

  addExerciseToWorkout(exerciseId) {
    let session = window.appState.getActiveSession();
    if (!session) {
      session = {
        id: "session_" + Date.now(),
        routineId: null,
        title: "Quick Workout Session",
        startedAt: new Date().toISOString(),
        durationSeconds: 0,
        paused: false,
        exercises: []
      };
      window.appState.setActiveSession(session);
    }

    const ex = window.appState.getExerciseById(exerciseId);
    if (!ex) return;

    session.exercises.push({
      exerciseId: ex.id,
      name: ex.name,
      muscleGroup: ex.muscleGroup,
      equipment: ex.equipment,
      gifUrl: ex.gifUrl || "",
      restSeconds: ex.restSeconds || 60,
      sets: Array.from({ length: ex.defaultSets || 3 }).map((_, i) => ({
        setNum: i + 1,
        weight: 0,
        reps: ex.defaultReps || 10,
        completed: false
      }))
    });

    window.appState.setActiveSession(session);
    this.scrollToSection("tracker");
    this.showToast(`Added "${ex.name}" to active workout!`, "success");
  }

  viewLogDetails(logId) {
    this.scrollToSection("tracker");
    setTimeout(() => {
      window.historyLogs.toggleExpand(logId);
    }, 300);
  }

  // --- HERO WORKOUT ANIMATIONS & PARTICLES ---
  initHeroParticles() {
    const canvas = document.getElementById("heroParticlesCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = (canvas.width = canvas.offsetWidth || window.innerWidth);
    let height = (canvas.height = canvas.offsetHeight || 600);

    const onResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.offsetWidth || window.innerWidth;
      height = canvas.height = canvas.offsetHeight || 600;
    };
    window.addEventListener("resize", onResize);

    const particleCount = Math.min(45, Math.floor(width / 30));
    const particles = [];

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 2.2 + 0.8,
        speedY: Math.random() * 0.7 + 0.3,
        speedX: (Math.random() - 0.5) * 0.4,
        alpha: Math.random() * 0.55 + 0.2,
        pulseSpeed: Math.random() * 0.02 + 0.01,
        color: Math.random() > 0.3 ? "#ff2e1f" : "#ff6b5c"
      });
    }

    let isVisible = true;
    const heroSec = document.getElementById("home");
    if (heroSec && "IntersectionObserver" in window) {
      const obs = new IntersectionObserver(([entry]) => {
        isVisible = entry.isIntersecting;
      }, { threshold: 0.1 });
      obs.observe(heroSec);
    }

    const animate = () => {
      if (isVisible) {
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.y -= p.speedY;
          p.x += p.speedX;
          p.alpha += Math.sin(Date.now() * p.pulseSpeed) * 0.01;

          if (p.y < -10) {
            p.y = height + 10;
            p.x = Math.random() * width;
          }
          if (p.x < -10) p.x = width + 10;
          if (p.x > width + 10) p.x = -10;

          ctx.save();
          ctx.globalAlpha = Math.max(0.1, Math.min(0.8, p.alpha));
          ctx.fillStyle = p.color;
          ctx.shadowBlur = 10;
          ctx.shadowColor = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      requestAnimationFrame(animate);
    };

    requestAnimationFrame(animate);
  }

  switchHeroExercise(exerciseId, btnEl) {
    if (!window.appState) return;
    const ex = window.appState.getExerciseById(exerciseId);
    if (!ex) return;

    if (btnEl) {
      document.querySelectorAll(".hero-switcher-chips .chip-btn").forEach((b) => b.classList.remove("active"));
      btnEl.classList.add("active");
    }

    const img = document.getElementById("heroExerciseVideo");
    const title = document.getElementById("heroExerciseTitle");
    const sub = document.getElementById("heroExerciseSub");
    const muscle = document.getElementById("heroExerciseMuscle");

    if (img) {
      img.style.opacity = "0.3";
      setTimeout(() => {
        img.src = ex.gifUrl || "https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/pectorals/barbell-bench-press.gif";
        img.style.opacity = "1";
      }, 150);
    }

    if (title) title.textContent = ex.name;
    if (sub) sub.textContent = `${ex.defaultSets || 3} Sets • ${ex.defaultReps || 10} Reps • ${ex.restSeconds || 60}s Rest`;
    if (muscle) muscle.textContent = `${ex.muscleGroup} • ${ex.equipment}`;
  }

  startQuickWorkout(event) {
    if (event) event.preventDefault();
    let session = window.appState.getActiveSession();
    if (!session) {
      window.workoutSession.startNewSession();
    } else {
      this.switchTrackerTab("workout");
    }
    this.scrollToSection("tracker");
  }

  // --- MOBILE DRAWER ---
  openMobileDrawer() {
    const drawer = document.getElementById("mobileDrawer");
    const backdrop = document.getElementById("drawerBackdrop");
    if (drawer) drawer.classList.add("open");
    if (backdrop) backdrop.classList.remove("hidden");
  }

  closeMobileDrawer() {
    const drawer = document.getElementById("mobileDrawer");
    const backdrop = document.getElementById("drawerBackdrop");
    if (drawer) drawer.classList.remove("open");
    if (backdrop) backdrop.classList.add("hidden");
  }

  // --- ADVANCED ATHLETIC ANIMATIONS ---
  setupScrollAnimations() {
    if (!("IntersectionObserver" in window)) {
      document.querySelectorAll(".reveal-item").forEach((el) => el.classList.add("is-revealed"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
    );

    document.querySelectorAll(".reveal-item").forEach((el, idx) => {
      el.style.transitionDelay = `${(idx % 4) * 0.12}s`;
      observer.observe(el);
    });
  }

  setupCounterAnimation() {
    if (!("IntersectionObserver" in window)) return;

    const stats = document.querySelectorAll(".hero-stat-num");
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const el = entry.target;
          const text = el.textContent.trim();
          if (text.includes("52+")) {
            let count = 0;
            const timer = setInterval(() => {
              count += 2;
              if (count >= 52) {
                el.textContent = "52+";
                clearInterval(timer);
              } else {
                el.textContent = count + "+";
              }
            }, 35);
          }
          observer.unobserve(el);
        }
      });
    }, { threshold: 0.5 });

    stats.forEach((s) => observer.observe(s));
  }

  setupTelemetrySimulation() {
    const bpmEl = document.getElementById("heroTelemetryBpm");
    if (!bpmEl) return;

    setInterval(() => {
      const variation = Math.floor(Math.random() * 7) - 3;
      const targetBpm = Math.min(156, Math.max(140, 146 + variation));
      bpmEl.textContent = targetBpm;
    }, 2800);
  }

  // --- HERO SHOWCASE CONTROLS (Cinematic Video, Gym Form GIFs) ---
  setHeroMode(mode) {
    this.heroMode = mode;
    const cinematicFrame = document.getElementById("heroCinematicFrame");
    const gymFrame = document.getElementById("heroGymFrame");

    const cinematicControls = document.getElementById("heroCinematicControls");
    const gymControls = document.getElementById("heroGymControls");

    const cinematicBtn = document.getElementById("heroModeCinematicBtn");
    const gymBtn = document.getElementById("heroModeGymBtn");
    const muscleBadge = document.getElementById("heroExerciseMuscle");

    // Hide all frames & controls
    if (cinematicFrame) cinematicFrame.classList.add("hidden");
    if (gymFrame) gymFrame.classList.add("hidden");

    if (cinematicControls) cinematicControls.classList.add("hidden");
    if (gymControls) gymControls.classList.add("hidden");

    if (cinematicBtn) cinematicBtn.classList.remove("active");
    if (gymBtn) gymBtn.classList.remove("active");

    const vid = document.getElementById("heroCinematicVideo");

    if (mode === "cinematic") {
      if (cinematicFrame) cinematicFrame.classList.remove("hidden");
      if (cinematicControls) cinematicControls.classList.remove("hidden");
      if (cinematicBtn) cinematicBtn.classList.add("active");
      if (muscleBadge) muscleBadge.textContent = "HD Motion • 60 FPS";
      if (vid && vid.paused) vid.play().catch(() => {});
    } else if (mode === "gym") {
      if (gymFrame) gymFrame.classList.remove("hidden");
      if (gymControls) gymControls.classList.remove("hidden");
      if (gymBtn) gymBtn.classList.add("active");
      if (muscleBadge) muscleBadge.textContent = "Chest • Barbell";
      if (vid && !vid.paused) vid.pause();
    }
  }

  toggleCinematicSound() {
    const vid = document.getElementById("heroCinematicVideo");
    const btn = document.getElementById("cinematicSoundToggle");
    if (!vid) return;

    vid.muted = !vid.muted;
    if (btn) btn.textContent = vid.muted ? "🔇" : "🔊";
    this.showToast(vid.muted ? "Video muted" : "Video sound unmuted", "info");
  }

  toggleCinematicPlay() {
    const vid = document.getElementById("heroCinematicVideo");
    const btn = document.getElementById("cinematicPlayToggle");
    if (!vid) return;

    if (vid.paused) {
      vid.play();
      if (btn) btn.textContent = "⏸️";
    } else {
      vid.pause();
      if (btn) btn.textContent = "▶️";
    }
  }

  // --- FULLSCREEN HERO BACKGROUND VIDEO CONTROLS ---
  toggleHeroBgAudio() {
    const vid = document.getElementById("heroFullscreenBgVideo");
    const icon = document.getElementById("heroBgAudioIcon");
    if (!vid) return;

    vid.muted = !vid.muted;
    if (icon) icon.textContent = vid.muted ? "🔇" : "🔊";
    this.showToast(vid.muted ? "Background video audio muted" : "Background video audio active", "info");
  }

  toggleHeroBgPlay() {
    const vid = document.getElementById("heroFullscreenBgVideo");
    const icon = document.getElementById("heroBgPlayIcon");
    if (!vid) return;

    if (vid.paused) {
      vid.play();
      if (icon) icon.textContent = "⏸️";
    } else {
      vid.pause();
      if (icon) icon.textContent = "▶️";
    }
  }

  openCinematicVideoModal() {
    const backdrop = document.getElementById("cinematicModalBackdrop");
    const modalVid = document.getElementById("modalTheatreVideo");
    const heroVid = document.getElementById("heroCinematicVideo");

    if (backdrop) backdrop.classList.remove("hidden");
    if (heroVid && !heroVid.paused) heroVid.pause();
    if (modalVid) {
      modalVid.currentTime = (heroVid && heroVid.currentTime) ? heroVid.currentTime : 0;
      modalVid.play().catch(() => {});
    }
  }

  closeCinematicVideoModal() {
    const backdrop = document.getElementById("cinematicModalBackdrop");
    const modalVid = document.getElementById("modalTheatreVideo");
    const heroVid = document.getElementById("heroCinematicVideo");

    if (backdrop) backdrop.classList.add("hidden");
    if (modalVid && !modalVid.paused) modalVid.pause();
    if (heroVid && this.heroMode === "cinematic") heroVid.play().catch(() => {});
  }

  playToneChime(freq = 600, duration = 0.08) {
    if (this.isAudioMuted) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (e) {}
  }

  // --- TOAST NOTIFICATIONS ---
  showToast(message, type = "info") {
    const container = document.getElementById("toastContainer");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast-item toast-${type}`;

    toast.innerHTML = `
      <svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
      <span>${Helpers.escapeHtml(message)}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "all 0.3s ease";
      setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 300);
    }, 3200);
  }
}

window.app = new AppController();

// Mount on DOM Ready
document.addEventListener("DOMContentLoaded", () => {
  window.app.init();
});
