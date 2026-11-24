/**
 * Ocean scene with Gerstner waves, a sailing boat and a two-dimensional fallback.
 * Gerstner water and boat adapted; bounded foam and local lighting added. See doc/THIRD_PARTY_REUSE.md.
 * Scene-local DOM, locally bundled Three.js, visibility/reduced-motion scheduling and teardown added.
 */
import { createSternWake, sternWakeShader } from "./wake.js";
import { lightBoat } from "./boat-light.js";
import {
  createYachtCabin,
  createYachtHull,
  sheerHeight,
} from "./yacht-hull.js";
import { studioLogoUrl } from "../brand";
import {
  createStudioSailGeometry,
  createStudioSailTexture,
} from "./studio-sail.js";
export function mountOcean(root) {
  let disposed = false,
    inView = true,
    externallyVisible = true,
    paused = false,
    clockTimer;
  const abort = new AbortController();
  function listen(target, event, handler, options = {}) {
    target.addEventListener(event, handler, {
      ...options,
      signal: abort.signal,
    });
  }
  function disposeThree() {
    const textures = new Set(),
      materials = new Set(),
      geometries = new Set();
    scene?.traverse((object) => {
      if (object.isInstancedMesh) object.dispose();
      if (object.geometry) geometries.add(object.geometry);
      for (const material of Array.isArray(object.material)
        ? object.material
        : [object.material]) {
        if (!material) continue;
        materials.add(material);
        for (const value of Object.values(material))
          if (value?.isTexture) textures.add(value);
        for (const uniform of Object.values(material.uniforms || {}))
          if (uniform.value?.isTexture) textures.add(uniform.value);
      }
    });
    textures.forEach((value) => value.dispose());
    materials.forEach((value) => value.dispose());
    geometries.forEach((value) => value.dispose());
    scene?.userData.sunLight?.shadow?.dispose();
    scene?.userData.environmentTarget?.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
    renderer = null;
    scene = null;
    wakeTrail = null;
  }

  // Three.js is imported on demand so the page can display a clear graceful fallback if offline.
  const hero = root,
    fallbackBoat = root.querySelector("#fallbackBoat"),
    seaCanvas = root.querySelector("#sea3d"),
    fCanvas = root.querySelector("#fallbackSea"),
    bc = root.querySelector("#birds"),
    starCanvas = root.querySelector("#stars"),
    auroraCanvas = root.querySelector("#aurora"),
    status = root.querySelector("#renderStatus");
  const motionQuery = matchMedia("(prefers-reduced-motion:reduce)");
  let prefersReduced = motionQuery.matches;
  const sceneInfo = { day: true, sunset: true, night: true };
  let mode = "day",
    controlMode = "auto",
    modeMix = { day: 1, sunset: 0, night: 0 },
    THREE,
    renderer,
    camera,
    scene,
    water,
    boat,
    studioLogo,
    waterUniforms,
    lastFrame = 0,
    screenW = window.innerWidth,
    screenH = window.innerHeight;
  let repaintStaticLayers = true;
  // 3D is the preferred initial mode. User can switch to Canvas without destroying the GPU scene.
  let preferredRender = "3d",
    activeRender = "2d",
    threeLoadPromise = null,
    threeLoadError = "",
    threeModule = null;
  const render3dButton = root.querySelector("#render3d"),
    render2dButton = root.querySelector("#render2d");
  function boatLayout() {
    if (screenW <= 600 && screenH > screenW)
      return { x: 8.5, z: -30, scale: screenH < 740 ? 1.15 : 1.3, yaw: -0.24 };
    if (screenW < 780) return { x: 5.5, z: -30, scale: 1.3, yaw: -0.24 };
    if (screenW < 1150) return { x: 25, z: -24, scale: 1.98, yaw: -0.22 };
    return { x: 33, z: -23, scale: 2.36, yaw: -0.2 };
  }
  // Boat navigation and camera follow are expressed in world coordinates.  The
  // camera does not inherit the ship's roll/pitch; damping avoids seasickness.
  const voyage = {
    initialized: false,
    x: 0,
    z: 0,
    yaw: 0,
    distance: 0,
    speed: 5.6,
    lastT: 0,
  };
  const followCam = { initialized: false, look: null, lastT: 0 };
  let lastHUDUpdate = 0;
  const voyageMeters = root.querySelector("#voyageMeters"),
    voyageKnots = root.querySelector("#voyageKnots");
  let wakeTrail = null;
  function stepVoyage(t) {
    const layout = boatLayout();
    if (!voyage.initialized) {
      voyage.x = layout.x;
      voyage.z = layout.z;
      voyage.yaw = layout.yaw;
      voyage.lastT = t;
      voyage.initialized = true;
      return 0;
    }
    const dt = clamp(t - voyage.lastT, 0, 0.065);
    voyage.lastT = t;
    const pace = voyage.speed * (0.95 + 0.055 * Math.sin(t * 0.13));
    voyage.distance += pace * dt;
    const desiredYaw =
      layout.yaw +
      0.145 * Math.sin(voyage.distance * 0.0068) +
      0.065 * Math.sin(voyage.distance * 0.0031 + 1.4);
    voyage.yaw += (desiredYaw - voyage.yaw) * (1 - Math.exp(-dt * 0.95));
    voyage.x += -Math.sin(voyage.yaw) * pace * dt;
    voyage.z += -Math.cos(voyage.yaw) * pace * dt;

    if (t - lastHUDUpdate > 0.25) {
      lastHUDUpdate = t;
      voyageMeters.textContent = `${Math.round(voyage.distance)} m`;
      voyageKnots.textContent = (pace * 1.944).toFixed(1);
    }
    return dt;
  }

  function showRender(modeName, detail) {
    const prevRender = activeRender;
    activeRender = modeName;
    if (modeName === "3d" && prevRender !== "3d") {
      followCam.initialized = false;
      // Keep world-space history so switching back to 3D does not erase the trail.
    }
    const use3d = modeName === "3d" && Boolean(renderer);
    seaCanvas.style.display = use3d ? "block" : "none";
    fCanvas.style.display = use3d ? "none" : "block";
    fallbackBoat.style.display = use3d ? "none" : "block";
    render3dButton.setAttribute("aria-pressed", String(use3d));
    render2dButton.setAttribute("aria-pressed", String(!use3d));
    status.dataset.state = use3d ? "ready" : "fallback";
    if (use3d) status.title = "";
    status.textContent = detail || (use3d ? "立体海景" : "兼容海景");
  }
  async function requestRender(next) {
    preferredRender = next;
    if (next === "2d") {
      showRender("2d");
      if (!isRunning) drawFrame(lastFrame || 0);
      return;
    }
    if (renderer) {
      showRender("3d");
      if (!isRunning) drawFrame(lastFrame || 0);
      return;
    }
    showRender("2d", "海景加载中…");
    await loadThree();
    if (preferredRender === "3d" && renderer) showRender("3d");
    else if (preferredRender === "3d") showRender("2d", "已启用兼容海景");
  }
  listen(render3dButton, "click", () => requestRender("3d"));
  listen(render2dButton, "click", () => requestRender("2d"));
  let mouse = { x: 0, y: 0 },
    target = { x: 0, y: 0 },
    isRunning = true,
    raf = 0,
    birdCanvas = bc.getContext("2d"),
    starCtx = starCanvas.getContext("2d"),
    auroraCtx = auroraCanvas.getContext("2d", { alpha: true }),
    fallCtx = fCanvas.getContext("2d");
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const smooth = (a, b, x) => {
    let t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  let scrollTarget = 0,
    scrollValue = 0;
  const scrollTrack = root.closest(".home-voyage") || root;
  const visual = root.querySelector(".visual"),
    copy = root.querySelector(".ocean-copy"),
    moon = root.querySelector(".moon");
  const lightStyle = getComputedStyle(hero);
  const lightAnchor = (name) => ({
    x: parseFloat(lightStyle.getPropertyValue(`--${name}-x`)) / 100,
    y: parseFloat(lightStyle.getPropertyValue(`--${name}-y`)) / 100,
  });
  const daySun = lightAnchor("day-sun"),
    sunsetSun = lightAnchor("sunset-sun"),
    moonAnchor = lightAnchor("moon");
  let moonRadius = 0;
  let previousScrollPaint = -1;
  function readScroll() {
    // Whole-screen movement is now owned by Studio's bounded WAAPI transition.
    if (scrollTrack.classList.contains("home-voyage")) {
      scrollTarget = 0;
      return;
    }
    const rect = scrollTrack.getBoundingClientRect();
    const heroHeight = hero.getBoundingClientRect().height;
    const travel = Math.max(
      1,
      scrollTrack === root ? heroHeight : rect.height - heroHeight,
    );
    scrollTarget = clamp(-rect.top / travel, 0, 1);
  }
  listen(
    window,
    "scroll",
    () => {
      readScroll();
    },
    { passive: true },
  );
  readScroll();
  function updateSunFromScroll() {
    if (prefersReduced || !copy) {
      visual.style.transform = "none";
      if (copy) {
        copy.style.transform = "";
        copy.style.opacity = "";
      }
      hero.dataset.sunScroll = "0";
      previousScrollPaint = -1;
      return;
    }
    // Expo smoothing is frame-rate independent; fast scrolling feels responsive but never snaps.
    const delta =
      lastFrame > 0
        ? Math.min(
            0.1,
            Math.max(
              0.004,
              lastFrame -
                (updateSunFromScroll.previousTime || lastFrame - 0.016),
            ),
          )
        : 0.016;
    updateSunFromScroll.previousTime = lastFrame;
    scrollValue += (scrollTarget - scrollValue) * (1 - Math.exp(-delta * 6.3));
    if (Math.abs(scrollTarget - scrollValue) < 0.0002)
      scrollValue = scrollTarget;
    const p = smooth(0, 1, scrollValue);
    if (Math.abs(p - previousScrollPaint) < 0.0001) return;
    previousScrollPaint = p;
    hero.dataset.sunScroll = p.toFixed(3);
    // Different travel distances create depth without moving layout or Vue state.
    visual.style.transform = `translate3d(0,${(p * 24).toFixed(2)}px,0) scale(${(1.04 + p * 0.025).toFixed(4)})`;
    const copyAnchor =
      screenW <= 600
        ? ""
        : screenW <= 900
          ? "translateY(-34%) "
          : "translateY(-46%) ";
    copy.style.transform = `${copyAnchor}translate3d(0,${(-p * (screenW <= 600 ? 28 : 65)).toFixed(2)}px,0)`;
    copy.style.opacity = (1 - p * 0.22).toFixed(3);
    // The soft outskirts bloom first; smaller near-sun rays arrive later in the movement.
    const bloom = 1.04 + 0.96 * p;
    const brightness = 1.06 + 0.22 * Math.sin(p * Math.PI) - 0.05 * p;
    hero.style.setProperty("--glow-scale", bloom.toFixed(4));
    hero.style.setProperty("--glow-strength", brightness.toFixed(4));
    hero.style.setProperty("--halo-back-scale", (1.08 + 1.18 * p).toFixed(4));
    hero.style.setProperty("--halo-mid-scale", (1.0 + 0.92 * p).toFixed(4));
    hero.style.setProperty(
      "--halo-back-alpha",
      (0.42 + 0.26 * smooth(0.03, 0.85, p)).toFixed(4),
    );
    hero.style.setProperty(
      "--halo-mid-alpha",
      (0.52 + 0.24 * smooth(0.08, 0.88, p)).toFixed(4),
    );
    hero.style.setProperty("--diffusion-scale", (1.1 + 0.98 * p).toFixed(4));
    hero.style.setProperty(
      "--diffusion-alpha",
      (0.56 + 0.32 * smooth(0.05, 0.82, p)).toFixed(4),
    );
    hero.style.setProperty(
      "--rays-strength",
      (0.15 + 0.42 * smooth(0.12, 1, p)).toFixed(4),
    );
    hero.style.setProperty("--sun-core-scale", (1.02 + 0.07 * p).toFixed(4));
    hero.style.setProperty(
      "--shine-alpha",
      (0.11 + 0.24 * smooth(0.18, 0.85, p)).toFixed(4),
    );
    hero.style.setProperty(
      "--lens-alpha",
      (0.04 + 0.2 * smooth(0.18, 0.82, p)).toFixed(4),
    );
    hero.style.setProperty("--lens-shift", (p * 36).toFixed(2) + "px");
    hero.style.setProperty("--sun-shift", (p * 14).toFixed(2) + "deg");
    hero.style.setProperty("--sea-sparkle", (1.06 + 1.0 * p).toFixed(4));
    hero.style.setProperty("--light-scroll", p.toFixed(4));
  }
  function changeMode(next) {
    if (!sceneInfo[next]) return;
    mode = next;
    hero.classList.toggle("day", next === "day");
    hero.classList.toggle("sunset", next === "sunset");
    hero.classList.toggle("night", next === "night");
    root
      .querySelectorAll("[data-scene]")
      .forEach((el) =>
        el.setAttribute("aria-pressed", String(el.dataset.scene === next)),
      );
    if (prefersReduced || !isRunning) {
      Object.keys(modeMix).forEach((k) => (modeMix[k] = Number(k === mode)));
      drawFrame(lastFrame || 0);
    }
  }
  // Explicit Asia/Shanghai time zone prevents incorrect scenes when viewers live abroad or use a different system time zone.
  const chinaClock = root.querySelector("#cnTime"),
    sceneModeText = root.querySelector("#sceneModeText"),
    autoSceneButton = root.querySelector("#autoScene");
  const beijingFormatter = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const sceneNames = { day: "白天", sunset: "夕阳", night: "夜晚" };
  const sceneStorageKey = "dlu-acm-ocean-scene-v1";
  function persistSceneChoice() {
    try {
      localStorage.setItem(
        sceneStorageKey,
        JSON.stringify({ controlMode, mode }),
      );
    } catch (e) {
      /* Browsers may block storage for file:// pages. */
    }
  }
  function updateControlDisplay() {
    autoSceneButton.setAttribute(
      "aria-pressed",
      String(controlMode === "auto"),
    );
    autoSceneButton.title =
      controlMode === "auto"
        ? "当前按北京时间自动切换"
        : "点击恢复按北京时间自动切换";
    sceneModeText.textContent =
      (controlMode === "auto" ? "自动" : "手动") + " · " + sceneNames[mode];
  }
  function syncBeijingClock() {
    const parts = beijingFormatter.formatToParts(new Date());
    const time = Object.fromEntries(
      parts
        .filter(
          (p) =>
            p.type === "hour" || p.type === "minute" || p.type === "second",
        )
        .map((p) => [p.type, p.value]),
    );
    const hours = Number(time.hour),
      minutes = Number(time.minute);
    chinaClock.textContent = `${time.hour}:${time.minute}:${time.second}`;
    // These three fixed time intervals apply to China Standard Time (UTC+8), not geolocation or astronomical sunset.
    const current =
      hours >= 6 && hours < 15
        ? "day"
        : hours >= 15 && hours < 20
          ? "sunset"
          : "night";
    if (controlMode === "auto" && current !== mode) changeMode(current);
    updateControlDisplay();
    return current;
  }
  function selectManualScene(scene) {
    controlMode = "manual";
    changeMode(scene);
    updateControlDisplay();
    persistSceneChoice();
  }
  function selectAutoScene() {
    controlMode = "auto";
    syncBeijingClock();
    persistSceneChoice();
  }
  function initializeSceneControl() {
    try {
      const stored = JSON.parse(
        localStorage.getItem(sceneStorageKey) || "null",
      );
      if (stored && stored.controlMode === "manual" && sceneInfo[stored.mode]) {
        controlMode = "manual";
        changeMode(stored.mode);
      }
    } catch (e) {}
    syncBeijingClock();
    // Avoid an initial "daylight flash" when the page is opened at night or during sunset.
    for (const k of Object.keys(modeMix)) modeMix[k] = Number(k === mode);
    clockTimer = setInterval(() => {
      if (inView && !document.hidden) syncBeijingClock();
    }, 1000);
    listen(window, "focus", syncBeijingClock);
    listen(document, "visibilitychange", () => {
      if (!document.hidden) syncBeijingClock();
    });
  }
  listen(autoSceneButton, "click", selectAutoScene);
  root
    .querySelectorAll("[data-scene]")
    .forEach((btn) =>
      listen(btn, "click", () => selectManualScene(btn.dataset.scene)),
    );
  listen(
    hero,
    "pointermove",
    (e) => {
      const b = hero.getBoundingClientRect();
      target.x = (e.clientX - b.left) / b.width - 0.5;
      target.y = (e.clientY - b.top) / b.height - 0.5;
    },
    { passive: true },
  );
  listen(hero, "pointerleave", () => (target = { x: 0, y: 0 }));
  function sizeCanvases() {
    let r = hero.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    repaintStaticLayers = true;
    screenW = r.width;
    screenH = r.height;
    moonRadius = moon.offsetWidth / 2;
    const dpr = Math.min(devicePixelRatio || 1, screenW < 780 ? 1 : 1.35);
    for (const [c, ctx, w, h] of [
      [bc, birdCanvas, screenW, screenH],
      [starCanvas, starCtx, screenW, screenH * 0.65],
      [auroraCanvas, auroraCtx, screenW, screenH * 0.65],
      [fCanvas, fallCtx, screenW, screenH * 0.425],
    ]) {
      c.width = Math.floor(w * dpr);
      c.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (renderer && camera) {
      renderer.setPixelRatio(
        Math.min(devicePixelRatio || 1, screenW < 780 ? 1 : 1.35),
      );
      renderer.setSize(screenW, screenH, false);
      camera.aspect = screenW / screenH;
      camera.updateProjectionMatrix();
      if (boat) {
        boat.scale.setScalar(boatLayout().scale);
        boatFloat.initialized = false;
      }
      followCam.initialized = false;
    }
  }
  listen(
    window,
    "resize",
    () => {
      sizeCanvases();
      readScroll();
      previousScrollPaint = -1;
      if (!isRunning) drawFrame(lastFrame || 0);
    },
    { passive: true },
  );
  sizeCanvases();
  // Airborne gulls: individual routes, wingbeat/glide cycles and mild banking.
  // Position resets happen entirely offscreen, so no bird visibly teleports.
  // Seabird flock: three near gulls, mid-depth pairs, and a loose flock in the distance.
  // Distinct routes, dimensions, wing frequencies and starting times avoid choreographed repetition.
  const birds = [
    {
      y: 0.236,
      scale: 1.04,
      duration: 39,
      offset: 7.5,
      dir: -1,
      phase: 0.14,
      wingPhase: 0.8,
      beat: 1.62,
      cycle: 11.3,
      flock: 0,
    },
    {
      y: 0.345,
      scale: 0.81,
      duration: 48,
      offset: 18,
      dir: 1,
      phase: 1.7,
      wingPhase: 2.2,
      beat: 1.87,
      cycle: 10.2,
      flock: 0,
    },
    {
      y: 0.29,
      scale: 0.68,
      duration: 43,
      offset: 27,
      dir: -1,
      phase: 2.9,
      wingPhase: 3.7,
      beat: 1.51,
      cycle: 12.6,
      flock: 0,
    },
    {
      y: 0.405,
      scale: 0.51,
      duration: 51,
      offset: 36,
      dir: 1,
      phase: 4.6,
      wingPhase: 1.3,
      beat: 1.92,
      cycle: 11.7,
      flock: 0,
    },
    {
      y: 0.185,
      scale: 0.46,
      duration: 57,
      offset: 40,
      dir: -1,
      phase: 3.5,
      wingPhase: 4.8,
      beat: 1.77,
      cycle: 10.8,
      flock: 0,
    },
    {
      y: 0.306,
      scale: 0.34,
      duration: 64,
      offset: 8,
      dir: -1,
      phase: 0.9,
      wingPhase: 2.7,
      beat: 2.15,
      cycle: 9.7,
      flock: 1,
    },
    {
      y: 0.323,
      scale: 0.29,
      duration: 65,
      offset: 8.9,
      dir: -1,
      phase: 1.05,
      wingPhase: 4.1,
      beat: 2.04,
      cycle: 10.3,
      flock: 1,
    },
    {
      y: 0.286,
      scale: 0.27,
      duration: 66,
      offset: 10.4,
      dir: -1,
      phase: 1.22,
      wingPhase: 0.4,
      beat: 2.3,
      cycle: 9.9,
      flock: 1,
    },
    {
      y: 0.344,
      scale: 0.24,
      duration: 62,
      offset: 11.2,
      dir: -1,
      phase: 1.45,
      wingPhase: 1.8,
      beat: 1.95,
      cycle: 11,
      flock: 1,
    },
    {
      y: 0.265,
      scale: 0.22,
      duration: 67,
      offset: 13,
      dir: -1,
      phase: 1.66,
      wingPhase: 2.6,
      beat: 2.19,
      cycle: 10.5,
      flock: 1,
    },
    {
      y: 0.218,
      scale: 0.35,
      duration: 72,
      offset: 25,
      dir: 1,
      phase: 2.0,
      wingPhase: 2.0,
      beat: 1.78,
      cycle: 13.2,
      flock: 2,
    },
    {
      y: 0.23,
      scale: 0.29,
      duration: 71,
      offset: 27,
      dir: 1,
      phase: 2.19,
      wingPhase: 5.0,
      beat: 2.06,
      cycle: 11.4,
      flock: 2,
    },
    {
      y: 0.202,
      scale: 0.24,
      duration: 74,
      offset: 26,
      dir: 1,
      phase: 2.4,
      wingPhase: 1.1,
      beat: 1.94,
      cycle: 12.9,
      flock: 2,
    },
    {
      y: 0.244,
      scale: 0.18,
      duration: 72,
      offset: 29,
      dir: 1,
      phase: 2.67,
      wingPhase: 3.1,
      beat: 2.2,
      cycle: 12.2,
      flock: 2,
    },
  ];
  const TAU = Math.PI * 2;
  // Even at the join of a repeated cycle the wing speed/position stays continuous.
  function wingMotion(b, t) {
    const cycle = (((t + b.phase * 1.7) % b.cycle) + b.cycle) % b.cycle;
    // A few confident strokes, a long effortless glide, then a smooth restart.
    const startBurst = 1 - smooth(1.6, 3.0, cycle);
    const endBurst = smooth(b.cycle - 2.4, b.cycle - 0.72, cycle);
    const effort = 0.045 + 0.955 * clamp(startBurst + endBurst, 0, 1);
    const phase =
      TAU * b.beat * t + b.wingPhase + 0.17 * Math.sin(t * 0.19 + b.phase);
    // Asymmetric up/down stroke; harmonic is subtle enough to avoid a "robotic sine".
    const stroke = (Math.sin(phase) + 0.13 * Math.sin(2 * phase - 0.65)) / 1.13;
    return { lift: 0.12 + effort * 0.93 * stroke, effort, stroke };
  }
  function gullPose(b, t) {
    const u = ((((t + b.offset) / b.duration) % 1) + 1) % 1;
    // Broad, curved tracks across the sky. Horizontal motion is strictly monotonic.
    const xNorm =
      (b.dir === 1 ? -0.22 + 1.44 * u : 1.22 - 1.44 * u) +
      0.013 * Math.sin(TAU * u + b.phase) +
      0.004 * Math.sin(3 * TAU * u + b.phase * 0.7);
    const yNorm =
      b.y +
      0.019 * Math.sin(TAU * u + b.phase) +
      0.012 * Math.sin(2 * TAU * u + b.phase * 0.6) +
      0.0035 * Math.sin(t * 0.27 + b.phase);
    const curve =
      0.045 * Math.cos(TAU * u + b.phase) +
      0.026 * Math.cos(2 * TAU * u + b.phase * 0.6);
    const bank = clamp(
      b.dir * curve * 2.6 + 0.055 * Math.sin(t * 0.24 + b.phase),
      -0.3,
      0.3,
    );
    const depth = 1 + 0.09 * Math.sin(TAU * u + b.phase * 0.9);
    return {
      x: xNorm * screenW,
      y: yNorm * screenH,
      bank,
      scale: b.scale * clamp(screenW / 1320, 0.7, 1.15) * depth,
      u,
    };
  }
  // One continuous thin silhouette: shoulder, elbow and tapered feather tip.
  // Each wing changes both elevation and apparent span as the gull banks.
  function paintWing(c, side, lift, bank) {
    const nearSide = 1 + side * bank * 0.95;
    const span = (27 - 2.2 * Math.max(lift, 0)) * nearSide;
    const elbowY = -3 - 4.6 * lift;
    const tipY = -5 - 13.5 * lift;
    c.beginPath();
    c.moveTo(side * 1.2, 0);
    c.bezierCurveTo(
      side * 5.3,
      -2.4,
      side * 9.3 * nearSide,
      elbowY - 2.2,
      side * 15.0 * nearSide,
      elbowY,
    );
    c.quadraticCurveTo(side * 21 * nearSide, tipY - 0.8, side * span, tipY);
    c.quadraticCurveTo(
      side * (span - 3.8),
      tipY + 3.0,
      side * 14.6 * nearSide,
      elbowY + 2.4,
    );
    c.bezierCurveTo(side * 8 * nearSide, 1.5, side * 3.7, 3.3, side * 0.8, 2.4);
    c.closePath();
    c.fill();
  }
  function drawOneBird(c, b, t) {
    const p = gullPose(b, t);
    const wings = wingMotion(b, t);
    // Small lift of the torso during a power stroke; zero snap when gliding.
    const bob = -1.0 * wings.effort * Math.max(0, wings.stroke);
    const daylightRatio =
      modeMix.day / Math.max(0.0001, modeMix.day + modeMix.sunset);
    // Pearl white in daylight, deep ink at golden hour; a quiet outline on bright sky.
    const r = Math.round(24 + 231 * daylightRatio),
      g = Math.round(29 + 224 * daylightRatio),
      bl = Math.round(38 + 213 * daylightRatio);
    c.save();
    c.translate(p.x, p.y + bob * p.scale);
    c.rotate(p.bank);
    c.scale(p.scale, p.scale);
    const edgeFade =
      smooth(-0.19, 0.08, p.x / screenW) *
      (1 - smooth(0.92, 1.19, p.x / screenW));
    c.globalAlpha *= clamp(0.9 * (0.71 + b.scale * 0.24), 0.5, 0.98) * edgeFade;
    c.fillStyle = `rgb(${r},${g},${bl})`;
    if (daylightRatio > 0.12) {
      c.shadowColor = `rgba(17,54,73,${0.18 * daylightRatio})`;
      c.shadowBlur = 1.5;
    }
    // Small variations between the two wings when banking create natural perspective.
    paintWing(c, -1, wings.lift + p.bank * 0.2, p.bank);
    paintWing(c, 1, wings.lift - p.bank * 0.2, p.bank);
    c.beginPath();
    c.ellipse(0, 1.9, 2.25, 5.0, 0, 0, TAU);
    c.fill();
    c.beginPath();
    c.moveTo(-1.4, 5);
    c.lineTo(0, 9.5);
    c.lineTo(1.4, 5);
    c.closePath();
    c.fill();
    c.restore();
  }
  let birdsPainted = false;
  function drawBirds(t) {
    // Birds disappear *before* the star field fully takes over, and never fly at night.
    const daylight =
      mode === "night" ? 0 : 1 - smooth(0.04, 0.64, modeMix.night);
    if (!birdsPainted && daylight < 0.01) return;
    birdCanvas.clearRect(0, 0, screenW, screenH);
    birdsPainted = daylight >= 0.01;
    if (!birdsPainted) return;
    birdCanvas.save();
    birdCanvas.globalAlpha = daylight;
    for (const b of birds) {
      if (screenW < 700 && b.flock === 1 && b.scale < 0.3) continue;
      drawOneBird(birdCanvas, b, t);
    }
    birdCanvas.restore();
  }
  // V6.3 — layered, asynchronous celestial scintillation.
  // Soft sprite textures keep the twinkling natural without per-frame radial gradient allocation.
  function seededRandom(seed) {
    let n = seed >>> 0;
    return () => {
      n = (1664525 * n + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }
  const starRand = seededRandom(20261102);
  const starColors = [
    [238, 247, 255],
    [192, 219, 255],
    [255, 239, 218],
    [213, 231, 255],
  ];
  function starSprite(color, kind) {
    const size = 64,
      c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d"),
      [r, gg, b] = color;
    const glow = kind === 0 ? 17 : kind === 1 ? 23 : 29;
    const rad = g.createRadialGradient(32, 32, 0, 32, 32, glow);
    rad.addColorStop(0, `rgba(${r},${gg},${b},0.85)`);
    rad.addColorStop(0.055, `rgba(${r},${gg},${b},0.76)`);
    rad.addColorStop(0.13, `rgba(${r},${gg},${b},${kind === 2 ? 0.35 : 0.24})`);
    rad.addColorStop(0.4, `rgba(${r},${gg},${b},${kind === 2 ? 0.085 : 0.05})`);
    rad.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    g.fillStyle = rad;
    g.fillRect(0, 0, 64, 64);
    g.beginPath();
    g.arc(32, 32, kind === 0 ? 0.85 : kind === 1 ? 1.05 : 1.3, 0, Math.PI * 2);
    g.fillStyle = `rgba(${r},${gg},${b},.98)`;
    g.fill();
    return c;
  }
  const starSprites = starColors.map((c) =>
    [0, 1, 2].map((k) => starSprite(c, k)),
  );
  const starPositions = Array.from({ length: 270 }, (_, i) => {
    const kind = starRand() < 0.73 ? 0 : starRand() < 0.84 ? 1 : 2;
    const x = 0.015 + 0.97 * starRand(),
      y = 0.025 + 0.9 * starRand();
    const colorPick = starRand(),
      color =
        colorPick < 0.7 ? 0 : colorPick < 0.85 ? 1 : colorPick < 0.95 ? 2 : 3;
    return {
      x,
      y,
      kind,
      color,
      phase: starRand() * Math.PI * 2,
      phase2: starRand() * Math.PI * 2,
      rate: 0.35 + starRand() * 0.85,
      rate2: 1.1 + starRand() * 1.65,
      size:
        (kind === 0 ? 11 : kind === 1 ? 20 : 31) * (0.73 + 0.58 * starRand()),
      base:
        (kind === 0 ? 0.26 : kind === 1 ? 0.42 : 0.62) +
        starRand() * (kind === 0 ? 0.3 : 0.24),
      bloom: starRand(),
      rare: starRand(),
    };
  });
  const faintDust = Array.from({ length: 95 }, () => ({
    x: starRand(),
    y: starRand() * 0.94,
    phase: starRand() * 6.283,
    size: 0.35 + starRand() * 0.3,
  }));
  const meteors = [
    { period: 43, start: 12, x: 0.18, y: 0.13, dx: 0.2, dy: 0.1 },
    { period: 59, start: 36, x: 0.56, y: 0.075, dx: 0.14, dy: 0.075 },
  ];
  // V7.1 Volumetric aurora: actual textured, translucent luminous curtains.
  // A low-resolution radiance field is built from smooth stochastic folds, vertical filaments,
  // a blue-violet upper shelf and a broad green lower sheet, then upsampled with bloom.
  // It uses Canvas2D only, so the aurora stays visible if Three.js/WebGL cannot load.
  const auroraBuffer = document.createElement("canvas");
  const auroraBufCtx = auroraBuffer.getContext("2d", {
    alpha: true,
    willReadFrequently: false,
  });
  let auroraWidth = 0,
    auroraHeight = 0,
    auroraPixels = null,
    auroraFrame = -1;
  function auroraHash(n) {
    const v = Math.sin(n * 127.1 + 78.233) * 43758.5453123;
    return v - Math.floor(v);
  }
  function auroraNoise(x) {
    const i = Math.floor(x),
      f = x - i;
    const a = auroraHash(i),
      b = auroraHash(i + 1);
    const u = f * f * (3 - 2 * f);
    return a + (b - a) * u;
  }
  function resizeAuroraBuffer() {
    // Bounded raster cost, with enough texture detail to resolve luminous folds on 1440px displays.
    const w = Math.max(240, Math.min(760, Math.round(screenW * 0.56)));
    const h = Math.max(120, Math.min(400, Math.round(screenH * 0.65 * 0.59)));
    if (w === auroraWidth && h === auroraHeight) return;
    auroraWidth = w;
    auroraHeight = h;
    auroraBuffer.width = w;
    auroraBuffer.height = h;
    auroraPixels = auroraBufCtx.createImageData(w, h);
    auroraFrame = -1;
  }
  function auroraField(t) {
    resizeAuroraBuffer();
    const w = auroraWidth,
      h = auroraHeight,
      data = auroraPixels.data;
    // Generate all horizontal fold/ray structures once for each x-column.
    const columns = new Float32Array(w * 14);
    const tt = t * 0.035;
    for (let x = 0; x < w; x++) {
      const u = x / w,
        o = x * 14;
      const drift =
        0.021 * Math.sin(u * 9.2 - tt * 0.65) +
        0.009 * Math.sin(u * 23.1 + tt * 0.48);
      const uw = u + drift;
      // The folded arc slopes diagonally so the aurora is atmospheric, not a horizontal stripe.
      columns[o] =
        0.165 +
        0.074 * Math.sin(uw * 5.2 - tt * 0.42 + 0.35) +
        0.044 * Math.sin(uw * 12.5 + tt * 0.31) +
        0.052 * (u - 0.45);
      columns[o + 1] = 0.365 + 0.052 * Math.sin(uw * 5.9 + tt * 0.28 + 1.1);
      const broad = auroraNoise(uw * 38 - tt * 0.67),
        medium = auroraNoise(uw * 155 + tt * 0.43),
        fine = auroraNoise(uw * 410 - tt * 0.7);
      const pulse = auroraNoise(uw * 18 + tt * 0.33);
      columns[o + 2] =
        Math.pow(
          0.17 + 0.83 * (0.22 * broad + 0.43 * medium + 0.35 * fine),
          1.22,
        ) *
        (0.58 + 0.42 * pulse);
      columns[o + 3] = 0.84 + 0.16 * Math.sin(uw * 14.7 + tt * 0.22);
      columns[o + 4] = smooth(0.01, 0.18, u) * (1 - smooth(0.88, 1.09, u));
      // Back curtain: bluish-violet high altitude emission peeking from above the green sheet.
      columns[o + 5] =
        0.105 +
        0.061 * Math.sin(uw * 4.25 + tt * 0.26 + 2.0) +
        0.035 * Math.sin(uw * 13.2 - tt * 0.18 + 1.2);
      columns[o + 6] = 0.275 + 0.043 * Math.sin(uw * 6.5 - tt * 0.18 + 2.6);
      columns[o + 7] = Math.pow(
        0.18 +
          0.82 *
            (0.4 * auroraNoise(uw * 67 + tt * 0.37) +
              0.6 * auroraNoise(uw * 256 - tt * 0.42)),
        1.18,
      );
      columns[o + 8] = smooth(0.2, 0.37, u) * (1 - smooth(0.96, 1.12, u));
      // Separate narrow emerald sail of light on the left, fading toward the middle.
      columns[o + 9] = 0.12 + 0.07 * Math.sin(uw * 6.5 - tt * 0.53 + 1.9);
      columns[o + 10] = 0.28 + 0.04 * Math.sin(uw * 10 + tt * 0.18);
      columns[o + 11] = 0.3 + 0.7 * auroraNoise(uw * 122 + tt * 0.28);
      columns[o + 12] = 1 - smooth(0.41, 0.78, u);
      columns[o + 13] = uw;
    }
    let ptr = 0;
    for (let y = 0; y < h; y++) {
      const v = (y + 0.5) / h;
      // Atmospheric emission is much denser above than near the horizon.
      const horizon = 1 - smooth(0.71, 0.98, v);
      for (let x = 0; x < w; x++) {
        const o = x * 14;
        const p = (v - columns[o]) / columns[o + 1];
        const q = (v - columns[o + 5]) / columns[o + 6];
        const z = (v - columns[o + 9]) / columns[o + 10];
        let a = 0,
          b = 0,
          c = 0;
        if (p > -0.22 && p < 1.25) {
          const veil = smooth(-0.16, 0.08, p) * (1 - smooth(0.49, 1.12, p));
          const bright = Math.exp(-Math.pow((p - 0.22) / 0.31, 2));
          // Wavy fiber brightness becomes diffuse volumetric light, not hard-stroked lines.
          a =
            (0.23 * veil + 0.85 * veil * bright) *
            (0.35 + 0.95 * columns[o + 2]) *
            columns[o + 4] *
            columns[o + 3];
        }
        if (q > -0.28 && q < 1.18) {
          const veil = smooth(-0.2, 0.12, q) * (1 - smooth(0.45, 1.03, q));
          b =
            veil *
            (0.31 + 0.6 * Math.exp(-Math.pow((q - 0.29) / 0.31, 2))) *
            (0.37 + 0.84 * columns[o + 7]) *
            columns[o + 8];
        }
        if (z > -0.2 && z < 1.15) {
          c =
            smooth(-0.14, 0.1, z) *
            (1 - smooth(0.48, 1.04, z)) *
            (0.26 + 0.7 * Math.exp(-Math.pow((z - 0.23) / 0.32, 2))) *
            columns[o + 11] *
            columns[o + 12];
        }
        // Slow, uneven shimmering across each curtain, as seen in genuine auroral motion.
        const pulse =
          0.91 + 0.09 * Math.sin(t * 0.19 + columns[o + 13] * 9.2 + v * 6.0);
        a *= pulse * horizon;
        b *= horizon;
        c *= horizon;
        const main = a * 1.03,
          back = b * 0.65,
          left = c * 0.49;
        const total = main + back + left;
        const alpha = Math.min(0.78, Math.max(0, total * 0.77));
        if (alpha < 0.002) {
          data[ptr] = data[ptr + 1] = data[ptr + 2] = data[ptr + 3] = 0;
          ptr += 4;
          continue;
        }
        const inv = 1 / (total + 1e-6);
        // Lower green, upper turquoise, purple higher in the stratospheric layer.
        const greenMix = clamp((p + 0.05) * 1.6, 0, 1);
        const mr = 74 - 16 * greenMix,
          mg = 235 + 19 * greenMix,
          mb = 211 - 55 * greenMix;
        data[ptr] = Math.round((mr * main + 116 * back + 64 * left) * inv);
        data[ptr + 1] = Math.round((mg * main + 118 * back + 228 * left) * inv);
        data[ptr + 2] = Math.round((mb * main + 237 * back + 157 * left) * inv);
        data[ptr + 3] = Math.round(alpha * 255);
        ptr += 4;
      }
    }
    auroraBufCtx.putImageData(auroraPixels, 0, 0);
  }
  function drawAurora(t) {
    const fade = clamp(modeMix.night, 0, 1);
    const h = screenH * 0.65;
    auroraCtx.clearRect(0, 0, screenW, h);
    auroraField(t);
    auroraCtx.save();
    auroraCtx.globalCompositeOperation = "screen";
    auroraCtx.imageSmoothingEnabled = true;
    // Diffuse radiance and softly-defined folds are separately composited: no fake line-art.
    auroraCtx.filter = "blur(27px)";
    auroraCtx.globalAlpha = fade * 0.64;
    auroraCtx.drawImage(auroraBuffer, 0, 0, screenW, h);
    auroraCtx.filter = "blur(7px)";
    auroraCtx.globalAlpha = fade * 0.88;
    auroraCtx.drawImage(auroraBuffer, 0, 0, screenW, h);
    auroraCtx.filter = "none";
    auroraCtx.globalAlpha = fade * 0.63;
    auroraCtx.drawImage(auroraBuffer, 0, 0, screenW, h);
    auroraCtx.restore();
  }
  function drawStars(t) {
    const ctx = starCtx,
      h = screenH * 0.65,
      fade = clamp(modeMix.night, 0, 1);
    ctx.clearRect(0, 0, screenW, h);
    ctx.save();

    // A faint layer of distant stellar dust, too subtle to look like digital noise.
    ctx.fillStyle = "#d9edff";
    for (const p of faintDust) {
      if (screenW < 680 && p.x > 0.5) continue;
      const a = (0.12 + 0.035 * Math.sin(t * 0.4 + p.phase)) * fade;
      ctx.globalAlpha = a;
      ctx.fillRect(p.x * screenW, p.y * h, p.size, p.size);
    }
    for (const s of starPositions) {
      if (screenW < 680 && s.kind === 0 && s.rare > 0.62) continue;
      const x = s.x * screenW,
        y = s.y * h;
      // Most stars barely vary; only a few bright stars scintillate noticeably.
      const a = Math.sin(t * s.rate + s.phase),
        b = Math.sin(t * s.rate2 + s.phase2);
      const fluct =
        s.kind === 0
          ? 0.88 + 0.075 * a + 0.045 * b
          : s.kind === 1
            ? 0.78 + 0.15 * a + 0.07 * b
            : 0.69 + 0.22 * a + 0.09 * b;
      const nearMoon = Math.hypot(
        (s.x - 0.72) * 1.2,
        (s.y - 0.29 / 0.65) * 1.3,
      );
      const moonMask = 0.48 + 0.52 * smooth(0.065, 0.19, nearMoon);
      const horizonFade = 1 - 0.28 * smooth(0.76, 0.98, s.y);
      const alpha = clamp(s.base * fluct * moonMask * horizonFade * fade, 0, 1);
      ctx.globalAlpha = alpha;
      const size = s.size;
      ctx.drawImage(
        starSprites[s.color][s.kind],
        x - size / 2,
        y - size / 2,
        size,
        size,
      );
      if (s.kind === 2) {
        // A small, softly breathing diffraction sparkle — no hard crosses on every star.
        const glint = smooth(0.67, 0.98, 0.5 + 0.32 * a + 0.18 * b);
        if (glint > 0.035) {
          const span = (3.3 + s.bloom * 3.0) * (0.85 + glint * 0.7);
          ctx.globalAlpha = alpha * glint * 0.5;
          const horizontal = ctx.createLinearGradient(x - span, y, x + span, y);
          horizontal.addColorStop(0, "rgba(205,229,255,0)");
          horizontal.addColorStop(0.5, "rgba(239,248,255,.95)");
          horizontal.addColorStop(1, "rgba(205,229,255,0)");
          ctx.strokeStyle = horizontal;
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(x - span, y);
          ctx.lineTo(x + span, y);
          ctx.stroke();
          const vertical = ctx.createLinearGradient(
            x,
            y - span * 0.78,
            x,
            y + span * 0.78,
          );
          vertical.addColorStop(0, "rgba(205,229,255,0)");
          vertical.addColorStop(0.5, "rgba(239,248,255,.88)");
          vertical.addColorStop(1, "rgba(205,229,255,0)");
          ctx.strokeStyle = vertical;
          ctx.beginPath();
          ctx.moveTo(x, y - span * 0.78);
          ctx.lineTo(x, y + span * 0.78);
          ctx.stroke();
        }
      }
    }
    // Rare, quiet shooting stars, separated in time rather than a constant meteor shower.
    for (const m of meteors) {
      const local = (((t - m.start) % m.period) + m.period) % m.period;
      if (local > 1.15) continue;
      const p = local / 1.15,
        visibility = Math.sin(Math.PI * p) ** 1.35;
      const x = (m.x + m.dx * p) * screenW,
        y = (m.y + m.dy * p) * h;
      const trail = clamp(screenW * 0.045, 30, 70);
      const grad = ctx.createLinearGradient(x, y, x - trail, y - trail * 0.46);
      grad.addColorStop(0, `rgba(245,250,255,${0.8 * fade * visibility})`);
      grad.addColorStop(0.25, `rgba(192,224,255,${0.4 * fade * visibility})`);
      grad.addColorStop(1, "rgba(171,209,255,0)");
      ctx.globalAlpha = 1;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - trail, y - trail * 0.46);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Fallback is an explicitly marked *2D* dynamic surface for browsers without WebGL/Three.js.
  function drawFallback(t) {
    const w = screenW,
      h = screenH * 0.425,
      d = modeMix.day,
      n = modeMix.night,
      s = modeMix.sunset,
      ctx = fallCtx;
    ctx.clearRect(0, 0, w, h);
    let g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(
      0,
      `rgb(${Math.round(34 * d + 83 * s + 13 * n)},${Math.round(135 * d + 86 * s + 47 * n)},${Math.round(157 * d + 106 * s + 77 * n)})`,
    );
    g.addColorStop(
      1,
      `rgb(${Math.round(8 * d + 14 * s + 4 * n)},${Math.round(60 * d + 34 * s + 21 * n)},${Math.round(96 * d + 62 * s + 42 * n)})`,
    );
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Perspective-scaled wave groups: separate drifts, direction changes, modulation.
    for (let band = 0; band < 106; band++) {
      const depth = (band + 0.6) / 106,
        yy = Math.pow(depth, 1.57) * h;
      const amp = 0.35 + 4.7 * Math.pow(depth, 1.7),
        k = 0.006 + depth * 0.024;
      ctx.beginPath();
      const step = Math.max(5, Math.floor(w / 210));
      for (let x = 0; x <= w + step; x += step) {
        const warp =
          13 * Math.sin(x * 0.004 + band * 0.53 + t * 0.13) +
          6 * Math.cos(x * 0.012 + band * 0.18 - t * 0.08);
        const v =
          yy +
          amp *
            (0.58 *
              Math.sin((x + warp) * k + band * 0.63 - t * (0.5 + depth * 0.8)) +
              0.29 *
                Math.sin(
                  x * k * 1.8 - band * 0.34 + t * (0.32 + depth * 0.58),
                ) +
              0.13 * Math.sin(x * k * 2.7 + band * 0.72 - t * 0.93));
        if (!x) ctx.moveTo(x, v);
        else ctx.lineTo(x, v);
      }
      ctx.strokeStyle = `rgba(${Math.round(199 * d + 250 * s + 160 * n)},${Math.round(241 * d + 207 * s + 201 * n)},${Math.round(237 * d + 174 * s + 255 * n)},${0.017 + 0.074 * depth})`;
      ctx.lineWidth = 0.6 + depth * 1.25;
      ctx.stroke();
    }
    // Flickering broken sun trail, clustered around reflection axis.
    const sunX = w * 0.73;
    for (let i = 0; i < 670; i++) {
      const fy = (i * 73.83) % h,
        dep = fy / h,
        drift = Math.sin(i * 3.91 + t * (0.6 + dep * 0.5));
      const width = (0.013 + dep * 0.16) * w,
        cx = sunX + (Math.sin(i * 18.23 + t * 0.43) + drift * 0.42) * width;
      const power =
        (0.06 + 0.4 * d + 0.32 * s + 0.12 * n) *
        (0.45 + 0.55 * Math.sin(i * 4.9 + t * 2.4) ** 2);
      ctx.fillStyle = `rgba(${Math.round(255 * d + 255 * s + 202 * n)},${Math.round(253 * d + 210 * s + 224 * n)},${Math.round(230 * d + 160 * s + 251 * n)},${power * (0.35 + 0.55 * dep) * (1 + scrollValue * 0.8)})`;
      ctx.fillRect(cx, fy, 1 + dep * 21, 0.35 + dep * 1.8);
    }
  }
  // Non-uniform Gerstner swells. Long waves displace the mesh; fine ripples live in the pixel shader.
  // [directionX, directionZ, amplitude, wavelength, speed, choppiness, phase]
  const waveDefs = [
    [0.93, 0.36, 1.36, 108.0, 0.72, 0.37, 0.15],
    [0.75, -0.66, 0.88, 72.0, 0.93, 0.31, 2.12],
    [-0.49, 0.87, 0.6, 48.0, 1.01, 0.26, 0.97],
    [0.24, 0.97, 0.41, 34.0, 1.18, 0.21, 4.12],
    [-0.98, -0.21, 0.27, 24.0, 1.1, 0.19, 2.84],
    [0.61, -0.79, 0.18, 17.0, 1.23, 0.14, 5.31],
    [-0.38, -0.92, 0.13, 12.0, 1.37, 0.11, 1.73],
    [0.98, 0.2, 0.065, 14.0, 1.5, 0.08, 3.6],
  ].map(([dx, dz, amplitude, length, speed, chop, phase]) => {
    const waveNumber = (2 * Math.PI) / length;
    const frequency = Math.sqrt(9.81 * waveNumber) * speed;
    return { dx, dz, amplitude, waveNumber, frequency, chop, phase };
  });
  function waterHeight(x, z, t) {
    const drift = t * 0.076;
    const warpedX =
      x +
      6.0 * Math.sin(z * 0.0085 + x * 0.0032 + drift) +
      2.9 * Math.sin(x * 0.015 - z * 0.007 - drift * 0.6);
    const warpedZ =
      z +
      5.1 * Math.cos(x * 0.0095 - z * 0.0031 + drift * 0.7) +
      2.0 * Math.sin(z * 0.018 + x * 0.012 + drift * 0.4);
    const envelope =
      0.89 +
      0.1 *
        Math.sin(x * 0.009 + z * 0.004 + t * 0.13) *
        Math.sin(z * 0.017 - x * 0.006 - t * 0.11);
    let height = 0;
    for (const { dx, dz, amplitude, waveNumber, frequency, phase } of waveDefs) {
      const angle =
        waveNumber * (dx * warpedX + dz * warpedZ) - frequency * t + phase;
      height += amplitude * Math.sin(angle);
    }
    return height * envelope;
  }
  function buildShader() {
    const wBody = waveDefs
      .map(
        ({ dx, dz, amplitude, waveNumber, frequency, chop, phase }) =>
          `  addWave(p, vec2(${dx.toFixed(5)},${dz.toFixed(5)}), ${amplitude.toFixed(5)}, ${waveNumber.toFixed(8)}, ${frequency.toFixed(8)}, ${chop.toFixed(5)}, ${phase.toFixed(5)}, envelope, disp, slope);`,
      )
      .join("\n");
    const vertex = `uniform float uTime;varying vec3 vPos;varying vec3 vWaveNormal;varying float vDistance;varying float vSteepness;varying float vHeight;
 void addWave(vec2 p,vec2 D,float amp,float k,float frequency,float q,float phase,float envelope,inout vec3 disp,inout vec2 slope){float f=k*dot(D,p)-frequency*uTime+phase;float c=cos(f);float a=amp*envelope;disp+=vec3(D.x*q*a*c,a*sin(f),D.y*q*a*c);slope+=D*k*a*c;}
 void main(){vec3 disp=vec3(0.);vec2 slope=vec2(0.);vec2 world=(modelMatrix*vec4(position,1.)).xz;
 float drift=uTime*.076;
 vec2 p=world+vec2(6.0*sin(world.y*.0085+world.x*.0032+drift)+2.9*sin(world.x*.015-world.y*.007-drift*.6),5.1*cos(world.x*.0095-world.y*.0031+drift*.7)+2.0*sin(world.y*.018+world.x*.012+drift*.4));
 float envelope=.89+.10*sin(world.x*.009+world.y*.004+uTime*.13)*sin(world.y*.017-world.x*.006-uTime*.11);
 ${wBody}
 vec3 transformed=position+disp;vPos=(modelMatrix*vec4(transformed,1.)).xyz;vHeight=disp.y;
 vWaveNormal=normalize(vec3(-slope.x,1.,-slope.y));vSteepness=length(slope);vDistance=length(cameraPosition-vPos);
 gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);}`;
    const fragment = `precision highp float;
 uniform float uTime;uniform float uDay;uniform float uSunset;uniform float uNight;uniform float uScroll;uniform float uViewportHeight;uniform float uHorizonCut;uniform vec3 uSunDir;
 varying vec3 vPos;varying vec3 vWaveNormal;varying float vDistance;varying float vSteepness;varying float vHeight;
 float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
 ${sternWakeShader}
 float rippleVisibility(vec2 frequency,vec2 pixelDx,vec2 pixelDy){
   float phaseStep=abs(dot(frequency,pixelDx))+abs(dot(frequency,pixelDy));
   return 1.-smoothstep(.48,2.65,phaseStep);
 }
 void main(){
 // Keep the visually perceived waterline fixed at 57.5% of the full-screen view.
 // Water above the line is discarded; unlike clipping the entire canvas,
 // the boat's mast and sails can extend naturally into the sky.
 vec2 q=vPos.xz;
 // Derivatives are shared by both wind bands and evaluated before the horizon clip.
 vec2 pixelDx=dFdx(q),pixelDy=dFdy(q);
 float viewY=1.0-gl_FragCoord.y/max(uViewportHeight,1.0);
 if(viewY < uHorizonCut-0.015) discard;
 float edgeOpacity=smoothstep(uHorizonCut-0.015,uHorizonCut+0.018,viewY);
 vec3 V=normalize(cameraPosition-vPos),L=uSunDir;
 // Long folded crests and smaller ripples travel with one wind direction.
 // Patch amplitude and phase independently so neither wave draws continuous rows.
 const vec2 wind=vec2(.894,.448),across=vec2(-.448,.894);
 const vec2 primary=1.28*wind,secondary=2.04*wind+.39*across;
 vec2 windSpace=vec2(dot(q,wind),dot(q,across));
 float swellNoise=noise(q*.092+vec2(uTime*.065,-uTime*.058));
 float windNoise=noise(windSpace*vec2(.23,.135)+vec2(-uTime*.23,uTime*.095));
 float fineNoise=noise(windSpace*vec2(.63,.34)+vec2(-uTime*.53,uTime*.17));
 float primaryVisible=rippleVisibility(primary,pixelDx,pixelDy);
 float secondaryVisible=rippleVisibility(secondary,pixelDx,pixelDy);
 float primaryPhase=dot(q,primary)-uTime*1.62+windNoise*6.2+swellNoise*3.8;
 float secondaryPhase=dot(q,secondary)-uTime*2.24+fineNoise*5.1+swellNoise*2.6;
 float gust=mix(.35,1.,smoothstep(.16,.84,windNoise*.69+fineNoise*.31));
 float longSlope=.054*sin(primaryPhase)*primaryVisible*gust;
 float fineSlope=.019*sin(secondaryPhase)*secondaryVisible;
 float farFade=1.-smoothstep(65.,330.,vDistance);
 vec2 slope=(wind*longSlope+(wind*.88+across*.46)*fineSlope
   +across*(fineNoise-.5)*.017*secondaryVisible)*farFade;
 vec3 N=normalize(vWaveNormal+vec3(slope.x,0.,slope.y));
 vec3 H=normalize(L+V);
 float ndv=clamp(dot(N,V),0.,1.),ndh=max(dot(N,H),0.);
 float grazing=1.-ndv;
 float fres=.021+.979*grazing*grazing*grazing*grazing*grazing;
 vec3 deep=vec3(.010,.115,.178)*uDay+vec3(.050,.083,.133)*uSunset+vec3(.008,.025,.061)*uNight;
 vec3 mid=vec3(.037,.31,.40)*uDay+vec3(.27,.17,.19)*uSunset+vec3(.035,.085,.16)*uNight;
 vec3 horizon=vec3(.50,.75,.81)*uDay+vec3(.84,.52,.36)*uSunset+vec3(.16,.24,.37)*uNight;
 vec3 zenith=vec3(.18,.45,.65)*uDay+vec3(.32,.25,.36)*uSunset+vec3(.035,.08,.19)*uNight;
 vec3 sky=mix(horizon,zenith,smoothstep(.02,.82,reflect(-V,N).y));
 float localShade=clamp(.40+vWaveNormal.y*.32+vHeight*.040+(swellNoise-.5)*.065,0.,1.);
 vec3 col=mix(deep,mid,localShade);
 col=mix(col,sky,.58*fres);
 // Bounded GGX-style highlight: each facet reflects the actual sky source.
 // At a grazing angle the same light stretches across successive crests.
 float roughnessSq=.011+.021*uSunset+.004*uNight+.006*(1.-primaryVisible);
 float lobe=roughnessSq/(1.-ndh*ndh*(1.-roughnessSq));
 float reflection=lobe*lobe*smoothstep(-.02,.16,dot(N,L));
 float glint=mix(.62,1.11,smoothstep(.18,.86,windNoise*.68+fineNoise*.32));
 vec3 light=vec3(1.,.97,.83)*uDay+vec3(1.,.69,.43)*uSunset+vec3(.54,.71,1.)*uNight;
 col+=light*reflection*glint*(.54+fres*.92)*(1.+uScroll*.55)*(1.-uNight*.63);
 // Occasional discontinuous thin whitecaps at genuinely steep wave crests.
 float steep=smoothstep(.24,.48,vSteepness+max(0.,vHeight)*.025);
 float patches=smoothstep(.58,.83,swellNoise*.69+windNoise*.31);
 vec2 yacht=yachtWater(q,windNoise,fineNoise);
 col*=1.-yacht.x*.27;
 float foam=steep*patches*(uDay*.15+uSunset*.10+uNight*.035);
 foam+=yacht.y*(1.-uNight*.49)*(.68+.32*max(0.,dot(N,L)));
 vec3 foamColor=vec3(.82,.94,.92)*uDay+vec3(.92,.77,.67)*uSunset+vec3(.28,.41,.58)*uNight;
 col=mix(col,foamColor,foam);
 float fog=1.-exp(-vDistance*.0030);
 vec3 distant=vec3(.26,.58,.66)*uDay+vec3(.61,.43,.42)*uSunset+vec3(.09,.17,.28)*uNight;
 col=mix(col,distant,clamp(fog*.62,0.,.62));
 gl_FragColor=vec4(max(col,vec3(0.)),edgeOpacity);
 }`;
    return { vertex, fragment };
  }
  // True three-dimensional sailboat, entirely modeled with Three.js primitives and lofted meshes.
  // Local forward is -Z; hull sits below the sea plane, with a rounded gunwale at y=0.9.
  function makeBoat(T) {
    const root = new T.Group();
    root.name = "Sailing yacht — refined hull, deck, cabin, rigging and cloth";
    const tex = (w, h, draw) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d");
      draw(g, w, h);
      const tx = new T.CanvasTexture(c);
      tx.colorSpace = T.SRGBColorSpace;
      tx.wrapS = tx.wrapT = T.RepeatWrapping;
      tx.needsUpdate = true;
      return tx;
    };
    const woodTex = tex(256, 512, (g, w, h) => {
      const random = seededRandom(18273);
      const plank = w / 12;
      g.fillStyle = "#aa7952";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++) {
        const x = i * plank;
        for (let y = -143 + (i * 47) % 143; y < h; y += 143) {
          g.fillStyle = random() > 0.5 ? "rgba(239,196,146,.17)" : "rgba(98,63,42,.13)";
          g.fillRect(x, y, plank, 143);
          g.fillStyle = "rgba(48,34,29,.53)";
          g.fillRect(x, y, plank, 1.1);
        }
        g.fillStyle = "rgba(46,34,32,.58)";
        g.fillRect(x, 0, 1.2, h);
        g.fillStyle = "rgba(239,201,156,.31)";
        g.fillRect(x + 1.4, 0, 0.65, h);
      }
      for (let i = 0; i < 460; i++) {
        const x = random() * w, y = random() * h, length = 10 + random() * 82;
        g.strokeStyle = `rgba(66,44,30,${0.035 + 0.15 * random()})`;
        g.lineWidth = 0.5 + random() * 0.75;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + random() * 2 - 1, y + length * 0.52, x, y + length);
        g.stroke();
      }
    });
    const hullTex = tex(128, 512, (g, w, h) => {
      const paint = g.createLinearGradient(0, 0, 0, h);
      paint.addColorStop(0, "#416875");
      paint.addColorStop(0.45, "#315866");
      paint.addColorStop(0.62, "#274954");
      paint.addColorStop(0.69, "#193741");
      paint.addColorStop(1, "#18313a");
      g.fillStyle = paint;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#bfa980";
      g.fillRect(0, h * 0.245, w, h * 0.007);
      g.fillStyle = "#c8d2c7";
      g.fillRect(0, h * 0.608, w, h * 0.016);
    });
    woodTex.wrapS = woodTex.wrapT = hullTex.wrapS = hullTex.wrapT = T.ClampToEdgeWrapping;
    const sailTex = tex(512, 768, (g, w, h) => {
      g.fillStyle = "#f6f1e5";
      g.fillRect(0, 0, w, h);
      const grad = g.createRadialGradient(
        w * 0.46,
        h * 0.36,
        20,
        w * 0.5,
        h * 0.42,
        w * 0.56,
      );
      grad.addColorStop(0, "rgba(255,255,255,.22)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    });
    sailTex.repeat.set(1, 1);
    const ropeTex = tex(128, 512, (g, w, h) => {
      g.fillStyle = "#e8dcc4";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(141,116,77,.28)";
      g.lineWidth = 2;
      for (let y = -h; y < h * 2; y += 24) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y + 18);
        g.stroke();
        g.beginPath();
        g.moveTo(w, y + 10);
        g.lineTo(0, y + 28);
        g.stroke();
      }
    });
    ropeTex.repeat.set(1, 3);
    const hullMat = new T.MeshPhysicalMaterial({
      color: 0xffffff,
      map: hullTex,
      roughness: 0.39,
      clearcoat: 0.56,
      clearcoatRoughness: 0.27,
    });
    const wood = new T.MeshStandardMaterial({
      color: 0xffffff,
      map: woodTex,
      vertexColors: true,
      bumpMap: woodTex,
      bumpScale: 0.009,
      roughness: 0.75,
      envMapIntensity: 0.67,
    });
    const woodLight = new T.MeshStandardMaterial({
      color: 0xaa7951,
      roughness: 0.49,
    });
    const steel = new T.MeshStandardMaterial({
      color: 0xc5c9c4,
      metalness: 0.8,
      roughness: 0.38,
    });
    const rope = new T.MeshStandardMaterial({
      color: 0xffffff,
      map: ropeTex,
      roughness: 0.94,
      metalness: 0,
    });
    const windowMat = new T.MeshPhysicalMaterial({
      color: 0x29444e,
      roughness: 0.24,
      reflectivity: 0.6,
      clearcoat: 0.52,
      clearcoatRoughness: 0.2,
    });
    const clothA = new T.MeshPhysicalMaterial({
      color: 0xffffff,
      map: sailTex,
      roughness: 0.82,
      metalness: 0,
      side: T.DoubleSide,
      sheen: 0.65,
      sheenColor: new T.Color(0xe5e1d1),
      sheenRoughness: 0.8,
    });
    const clothB = new T.MeshPhysicalMaterial({
      color: 0xe6e9e4,
      map: sailTex,
      roughness: 0.84,
      metalness: 0,
      side: T.DoubleSide,
      sheen: 0.65,
      sheenColor: new T.Color(0xd9e1dc),
      sheenRoughness: 0.8,
    });
    function addClothBacklight(shader) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          float backlight = max(0.0, -dot(geometryNormal, directionalLights[0].direction));
          reflectedLight.directDiffuse += material.diffuseColor * directionalLights[0].color * (0.21 * backlight);
        #endif`,
      );
    }
    clothA.onBeforeCompile = clothB.onBeforeCompile = addClothBacklight;
    const cream = new T.MeshStandardMaterial({
      color: 0xefe3c7,
      roughness: 0.58,
    });
    const fabric = document.createElement("canvas");
    fabric.width = fabric.height = 512;
    const weave = fabric.getContext("2d");
    weave.fillStyle = "#888";
    weave.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 512; i += 4) {
      weave.fillStyle = i % 8 === 0 ? "#a6a6a6" : "#919191";
      weave.fillRect(i, 0, 1, 512);
      weave.fillRect(0, i, 512, 1);
    }
    const sailBump = new T.CanvasTexture(fabric);
    sailBump.wrapS = sailBump.wrapT = T.RepeatWrapping;
    clothA.bumpMap = sailBump;
    clothA.bumpScale = 0.008;
    clothA.needsUpdate = true;
    clothB.bumpMap = sailBump;
    clothB.bumpScale = 0.008;
    clothB.needsUpdate = true;
    const darkRubber = new T.MeshStandardMaterial({
      color: 0x1c2930,
      metalness: 0.04,
      roughness: 0.86,
    });
    const enamel = new T.MeshPhysicalMaterial({
      color: 0xf4efe2,
      roughness: 0.34,
      metalness: 0.02,
      clearcoat: 0.43,
      clearcoatRoughness: 0.23,
    });
    const polished = new T.MeshPhysicalMaterial({
      color: 0xc4d6dc,
      roughness: 0.17,
      metalness: 0.86,
      clearcoat: 0.6,
    });
    const { stations, hull, deck } = createYachtHull(T);
    const profileAt = (z) => {
      for (let i = 0; i < stations.length - 1; i++) {
        const a = stations[i],
          b = stations[i + 1];
        if (z >= a[0] && z <= b[0]) {
          const q = (z - a[0]) / (b[0] - a[0]);
          return a[1] + (b[1] - a[1]) * (q * q * (3 - 2 * q));
        }
      }
      return z < stations[0][0]
        ? stations[0][1]
        : stations[stations.length - 1][1];
    };
    const hullMesh = new T.Mesh(hull, hullMat);
    hullMesh.name = "Raked hull with a shaped transom";
    const deckMesh = new T.Mesh(deck, wood);
    deckMesh.name = "Cambered teak deck and recessed cockpit";
    root.add(hullMesh, deckMesh);
    const tube = (points, r, mat, segments = 30) => {
      const c = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
      const obj = new T.Mesh(new T.TubeGeometry(c, segments, r, 5, false), mat);
      root.add(obj);
      return obj;
    };
    function placeFittings(geometry, material, points, parent = root) {
      const batch = new T.InstancedMesh(geometry, material, points.length);
      const transform = new T.Matrix4();
      points.forEach(([x, y, z, roll = 0], i) => {
        batch.setMatrixAt(i, transform.makeRotationZ(roll).setPosition(x, y, z));
      });
      batch.instanceMatrix.needsUpdate = true;
      parent.add(batch);
    }
    // The sheer cap follows the same deck edge as the hull surface.
    const stanchions = [], railZ = [-3.25, -2, -0.75, 0.65, 2, 3.05];
    for (const side of [-1, 1]) {
      tube(
        stations.map(([z, w]) => [side * w, sheerHeight(z) + 0.014, z]),
        0.046,
        woodLight,
        42,
      );
      const railX = (z) => side * profileAt(z) * 0.97;
      for (const z of railZ) {
        stanchions.push([railX(z), sheerHeight(z) + 0.31, z]);
      }
      for (const height of [0.32, 0.61]) {
        tube(
          railZ.map((z) => [railX(z), sheerHeight(z) + height, z]),
          0.014,
          steel,
          30,
        );
      }
    }
    placeFittings(new T.CylinderGeometry(0.025, 0.029, 0.62, 7), steel, stanchions);
    const cabinGlass = windowMat.clone();
    cabinGlass.emissive.setHex(0x8e683f);
    cabinGlass.emissiveIntensity = 0;
    const cabin = new T.Mesh(createYachtCabin(T), [enamel, cabinGlass]);
    cabin.name = "Molded coachroof with recessed glass";
    cabin.castShadow = true;
    root.add(cabin);
    // Solid spars: mast tapered with separate mast foot, boom and optional bowsprit.
    const cylinder = (ra, rb, h, mat, x, y, z, detail = 12) => {
      const o = new T.Mesh(new T.CylinderGeometry(ra, rb, h, detail), mat);
      o.position.set(x, y, z);
      root.add(o);
      return o;
    };
    cylinder(0.08, 0.115, 9.55, steel, 0, 5.55, -0.65);
    cylinder(0.2, 0.2, 0.28, cream, 0, 1.02, -0.65);
    tube(
      [
        [0, 1.89, -0.55],
        [-4.45, 1.84, -0.46],
      ],
      0.055,
      woodLight,
      2,
    );
    const mastTop = [0, 10.35, -0.65],
      bow = [0, 1.08, -4.55],
      stern = [0, 1.21, 4.28];
    tube([mastTop, bow], 0.018, rope, 2);
    tube([mastTop, stern], 0.018, rope, 2);
    for (const side of [-1, 1]) {
      tube([mastTop, [side * 1.68, 1.49, 0.65]], 0.017, rope, 2);
      tube(
        [
          [0, 7.3, -0.65],
          [side * 1.62, 1.5, -2.2],
        ],
        0.014,
        rope,
        2,
      );
    }
    // Non-planar fabric meshes: curved sail cloth rather than flat ShapeGeometry triangles.
    const sails = [];
    function clothSail(a, b, c, mat, flip) {
      const N = 28,
        verts = [],
        uv = [],
        idx = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        for (let j = 0; j <= N - i; j++) {
          const v = j / N,
            w = 1 - u - v;
          const x = a[0] * w + b[0] * u + c[0] * v;
          const y = a[1] * w + b[1] * u + c[1] * v;
          const z =
            a[2] * w +
            b[2] * u +
            c[2] * v +
            flip *
              (1.2 *
                Math.sin(Math.PI * u) *
                Math.sin(Math.PI * v) *
                Math.sin(Math.PI * w * 1.2));
          verts.push(x, y, z);
          uv.push(u, v);
        }
      }
      const id = (i, j) => i * (N + 1) - (i * (i - 1)) / 2 + j;
      for (let i = 0; i < N; i++)
        for (let j = 0; j < N - i; j++) {
          idx.push(id(i, j), id(i + 1, j), id(i, j + 1));
          if (j < N - i - 1)
            idx.push(id(i + 1, j), id(i + 1, j + 1), id(i, j + 1));
        }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
      geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const m = new T.Mesh(geo, mat);
      m.castShadow = true;
      root.add(m);
      sails.push({ mesh: m, base: new Float32Array(verts), flip });
      const edges = [
        [a, b],
        [b, c],
      ];
      for (const [p, q] of edges) tube([p, q], 0.024, rope, 2);
      return m;
    }
    // Two printed faces share one deforming cloth geometry. Reverse only the
    // back artwork, not the UV layout, so lettering is readable on either side.
    const mainGeometry = createStudioSailGeometry(T);
    clothA.side = T.FrontSide;
    clothA.shadowSide = T.DoubleSide;
    clothA.map = createStudioSailTexture(T, studioLogo, sailTex.image);
    const mainFront = new T.Mesh(mainGeometry, clothA);
    mainFront.name = "Studio main sail front";
    mainFront.castShadow = true;
    const mainBackMaterial = clothA.clone();
    mainBackMaterial.side = T.BackSide;
    mainBackMaterial.onBeforeCompile = clothA.onBeforeCompile;
    mainBackMaterial.map = createStudioSailTexture(
      T,
      studioLogo,
      sailTex.image,
      true,
    );
    const mainBack = new T.Mesh(mainGeometry, mainBackMaterial);
    mainBack.name = "Studio main sail back";
    root.add(mainFront, mainBack);
    sails.push({
      mesh: mainFront,
      base: new Float32Array(mainGeometry.attributes.position.array),
      flip: 1,
    });
    // The headsail luff shares the forestay; a whisker pole holds its clew to starboard.
    const forestayAt = (y) => [
      0,
      y,
      bow[2] + (mastTop[2] - bow[2]) * ((y - bow[1]) / (mastTop[1] - bow[1])),
    ];
    const clew = [3.06, 2.19, -1.54];
    clothSail(forestayAt(8.33), clew, forestayAt(1.38), clothB, 1);
    tube(
      [[0, 2.35, -0.65], clew],
      0.041,
      steel,
      2,
    );
    // Mast-top burgee and port, starboard and stern running lights.
    const flagGeo = new T.BufferGeometry();
    flagGeo.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [0, 10.51, -0.63, 0.82, 10.38, -0.63, 0, 10.05, -0.63],
        3,
      ),
    );
    flagGeo.setIndex([0, 1, 2]);
    flagGeo.computeVertexNormals();
    const flag = new T.Mesh(
      flagGeo,
      new T.MeshStandardMaterial({
        color: 0xdcae71,
        side: T.DoubleSide,
        roughness: 0.8,
      }),
    );
    root.add(flag);
    const runningLights = [];
    const lampShape = new T.SphereGeometry(0.071, 8, 6);
    for (const [x, y, z, color] of [
      [-1.45, 1.4, -2.65, 0xff4936],
      [1.45, 1.4, -2.65, 0x52dbae],
      [-0.61, sheerHeight(4.74) + 0.076, 4.74, 0xffefd0],
    ]) {
      const material = new T.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0,
        roughness: 0.34,
      });
      const nav = new T.Mesh(lampShape, material);
      nav.position.set(x, y, z);
      root.add(nav);
      runningLights.push(material);
    }
    // Underway, only compact fenders remain secured to the stern quarter rails.
    const fenderRubber = new T.MeshStandardMaterial({
      color: 0x27404c,
      roughness: 0.82,
    });
    const fenderZ = 2.63;
    placeFittings(
      new T.CapsuleGeometry(0.105, 0.29, 4, 8),
      fenderRubber,
      [-1, 1].map((side) => [
        side * (profileAt(fenderZ) + 0.028),
        1.04,
        fenderZ,
        side * 0.17,
      ]),
    );
    const darkTrim = new T.MeshStandardMaterial({
      color: 0x152d3b,
      metalness: 0.12,
      roughness: 0.55,
    });
    const brass = new T.MeshStandardMaterial({
      color: 0xc7a46b,
      metalness: 0.65,
      roughness: 0.35,
    });
    for (const zz of [-3.65, -1.05]) {
      const hatch = new T.Mesh(new T.BoxGeometry(0.82, 0.075, 0.48), darkTrim);
      hatch.position.set(0, 1.015, zz);
      root.add(hatch);
      const glass = new T.Mesh(new T.BoxGeometry(0.69, 0.08, 0.33), windowMat);
      glass.position.set(0, 1.07, zz);
      root.add(glass);
    }
    // Benches overhang the integrated cockpit well.
    const seatPlan = new T.Shape()
      .moveTo(-0.21, -0.61)
      .lineTo(0.125, -0.61)
      .lineTo(0.22, 0.38)
      .lineTo(0.15, 0.64)
      .lineTo(-0.21, 0.64)
      .closePath();
    const seatGeometry = new T.ExtrudeGeometry(seatPlan, {
      depth: 0.155,
      bevelThickness: 0.025,
      bevelSize: 0.038,
      bevelSegments: 2,
      steps: 1,
    });
    seatGeometry.rotateX(-Math.PI / 2);
    // The line rests on the seat in a flat, slightly oval coil.
    const coilPoints = Array.from({ length: 33 }, (_, i) => {
      const angle = i * Math.PI / 5;
      const radius = 0.071 + 0.0038 * i;
      return new T.Vector3(
        radius * Math.cos(angle),
        (0.008 * i) / 32,
        radius * 1.41 * Math.sin(angle),
      );
    });
    placeFittings(
      new T.TubeGeometry(new T.CatmullRomCurve3(coilPoints), 40, 0.018, 5, false),
      cream,
      [[-0.8, 1.204, 3.12], [0.8, 1.204, 3.12]],
    );
    for (const side of [-1, 1]) {
      const seat = new T.Mesh(seatGeometry, woodLight);
      seat.scale.x = side;
      seat.position.set(side * 0.8, 1.006, 3.44);
      root.add(seat);
    }
    placeFittings(
      new T.CylinderGeometry(0.13, 0.15, 0.22, 18),
      steel,
      [[-1.32, 1.15, 0.22], [1.32, 1.15, 0.22]],
    );
    placeFittings(
      new T.TorusGeometry(0.105, 0.022, 7, 20).rotateX(-Math.PI / 2),
      brass,
      [[-1.32, 1.29, 0.22], [1.32, 1.29, 0.22]],
    );
    const helm = new T.Group();
    const wheel = new T.Mesh(
      new T.TorusGeometry(0.37, 0.041, 8, 32),
      darkRubber,
    );
    helm.add(wheel);
    const hub = new T.Mesh(
      new T.CylinderGeometry(0.082, 0.082, 0.08, 12),
      steel,
    );
    hub.rotation.x = Math.PI / 2;
    helm.add(hub);
    placeFittings(
      new T.CylinderGeometry(0.017, 0.024, 0.31, 7),
      steel,
      Array.from({ length: 6 }, (_, i) => {
        const a = (i * Math.PI) / 3;
        return [Math.cos(a) * 0.213, Math.sin(a) * 0.213, 0, a - Math.PI / 2];
      }),
      helm,
    );
    helm.position.set(0, 1.55, 3.66);
    helm.rotation.y = 0.18;
    root.add(helm);
    const pedestal = new T.Mesh(
      new T.CylinderGeometry(0.075, 0.135, 1.04, 12),
      steel,
    );
    pedestal.position.set(0, 1.13, 3.66);
    root.add(pedestal);
    // A hooded compass sits on the pedestal ahead of the wheel.
    cylinder(0.175, 0.2, 0.085, enamel, 0, 1.66, 3.61);
    const compass = new T.Mesh(new T.SphereGeometry(0.158, 12, 6), windowMat);
    compass.scale.y = 0.44;
    compass.position.set(0, 1.697, 3.61);
    root.add(compass);
    // A short swim ladder folds flat against the transom.
    for (const x of [0.25, 0.67]) {
      tube(
        [[x, 1.08, 4.77], [x, 1.0, 4.95], [x, 0.78, 5.01], [x, 0.51, 4.97]],
        0.026,
        polished,
        9,
      );
    }
    placeFittings(
      new T.CylinderGeometry(0.024, 0.024, 0.42, 8).rotateZ(Math.PI / 2),
      polished,
      [[0.46, 0.88, 5], [0.46, 0.72, 5], [0.46, 0.56, 4.98]],
    );
    // Lifebuoy, boom vang, cleats and deck-mounted blocks.
    const buoyGeometry = new T.TorusGeometry(0.28, 0.066, 10, 32);
    const buoyColors = [];
    const orange = new T.Color(0xb95d39);
    const tape = new T.Color(0xf0e6d2);
    const buoyUV = buoyGeometry.attributes.uv;
    for (let i = 0; i < buoyUV.count; i++) {
      const color = (buoyUV.getX(i) * 4) % 1 < 0.38 ? tape : orange;
      buoyColors.push(color.r, color.g, color.b);
    }
    buoyGeometry.setAttribute(
      "color",
      new T.Float32BufferAttribute(buoyColors, 3),
    );
    const buoy = new T.Mesh(
      buoyGeometry,
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }),
    );
    buoy.position.set(1.2, 1.64, 2.75);
    buoy.rotation.y = Math.PI / 2;
    root.add(buoy);
    const cleats = [-1, 1].flatMap((side) =>
      [-3.7, 2.7].map((z) => [side * profileAt(z) * 0.72, sheerHeight(z) + 0.055, z]),
    );
    placeFittings(new T.BoxGeometry(0.3, 0.055, 0.08), steel, cleats);
    tube(
      [
        [0, 1.05, -0.7],
        [-2.7, 1.84, -0.45],
      ],
      0.025,
      steel,
      2,
    );
    // A low roller cradles the stowed plow anchor at the stem.
    placeFittings(
      new T.BoxGeometry(0.042, 0.12, 0.64),
      polished,
      [[-0.1, 1.205, -4.82], [0.1, 1.205, -4.82]],
    );
    const roller = cylinder(0.059, 0.059, 0.2, darkRubber, 0, 1.22, -5.04, 10);
    roller.rotation.z = Math.PI / 2;
    tube(
      [[0, 1.18, -4.33], [0, 1.27, -4.8], [0, 1.25, -5.08], [0, 1.07, -5.25]],
      0.037,
      steel,
      10,
    );
    const fluke = new T.ConeGeometry(0.21, 0.38, 4);
    fluke.rotateY(Math.PI / 4);
    fluke.rotateX(-Math.PI / 2);
    fluke.scale(1, 0.22, 1);
    const plow = new T.Mesh(fluke, steel);
    plow.position.set(0, 1.04, -5.21);
    root.add(plow);
    // Small deck fasteners, mooring fittings and mast collars.
    const bolts = [], cleatBases = [];
    for (const side of [-1, 1]) {
      for (const z of [-3.55, -2.45, -1.35, -0.25, 0.85, 1.95, 3.05]) {
        bolts.push([side * profileAt(z) * 0.87, sheerHeight(z) + 0.014, z]);
      }
      for (const z of [-3.5, 3.3]) {
        cleatBases.push([side * profileAt(z) * 0.78, sheerHeight(z) + 0.045, z]);
      }
    }
    placeFittings(new T.SphereGeometry(0.035, 7, 6), polished, bolts);
    placeFittings(new T.CylinderGeometry(0.11, 0.12, 0.055, 10), polished, cleatBases);
    placeFittings(
      new T.TorusGeometry(0.105, 0.022, 7, 14).rotateX(-Math.PI / 2),
      polished,
      [2.5, 4.6, 6.8, 8.9].map((y) => [0, y, -0.65]),
    );
    placeFittings(
      new T.SphereGeometry(0.032, 7, 5),
      polished,
      [3.5, 5.7, 7.8].map((y) => [0, y, -0.6]),
    );
    root.userData = { sails, flag, cabinGlass, runningLights };
    // Hero-size physical sailboat: about 75% larger than v7.2.
    root.scale.setScalar(2.36);
    return root;
  }
  // Multi-point buoyancy approximates a real hull: heave, pitch and roll respond to
  // Gerstner sampling at bow, stern, starboard and port, with inertia and damping.
  const boatFloat = { initialized: false, lastT: 0, y: 0, pitch: 0, roll: 0 };
  function updateBoat(t) {
    if (!boat) return;
    const layout = boatLayout();
    if (Math.abs(boat.scale.x - layout.scale) > 0.001) {
      boat.scale.setScalar(layout.scale);
      boatFloat.initialized = false;
    }
    const x = voyage.x,
      z = voyage.z;
    const yaw = voyage.yaw;
    const scale = boat.scale.x,
      halfLen = 4.05 * scale,
      halfBeam = 1.56 * scale;
    function sample(localX, localZ) {
      const px = x + Math.cos(yaw) * localX + Math.sin(yaw) * localZ;
      const pz = z - Math.sin(yaw) * localX + Math.cos(yaw) * localZ;
      return waterHeight(px, pz, t);
    }
    const c = sample(0, 0),
      bow = sample(0, -halfLen),
      stern = sample(0, halfLen);
    const starboard = sample(halfBeam, 0),
      port = sample(-halfBeam, 0);
    const heave =
      0.38 * c + 0.23 * (bow + stern) + 0.08 * (starboard + port) - 0.11 * scale;
    const pitch = Math.atan2(bow - stern, 2 * halfLen);
    const roll = Math.atan2(starboard - port, 2 * halfBeam);
    const dt = boatFloat.lastT
      ? Math.min(0.05, Math.max(0, t - boatFloat.lastT))
      : 0.016;
    boatFloat.lastT = t;
    const follow = 1 - Math.exp(-dt * 2.5); // gentle inertia: no mechanical oscillation
    if (!boatFloat.initialized) {
      boatFloat.y = heave;
      boatFloat.pitch = pitch;
      boatFloat.roll = roll;
      boatFloat.initialized = true;
    } else {
      boatFloat.y += (heave - boatFloat.y) * follow;
      boatFloat.pitch += (pitch - boatFloat.pitch) * follow * 0.84;
      boatFloat.roll += (roll - boatFloat.roll) * follow * 0.8;
    }
    boat.position.set(x, boatFloat.y, z);
    boat.rotation.order = "YXZ";
    boat.rotation.y = yaw;
    boat.rotation.x = TMathClamp(boatFloat.pitch, -0.2, 0.2);
    boat.rotation.z = TMathClamp(boatFloat.roll, -0.2, 0.2);
    // Sailcloth gently billows, independently of hull rocking.
    for (const sail of boat.userData.sails) {
      const attr = sail.mesh.geometry.getAttribute("position");
      const base = sail.base;
      for (let i = 0; i < attr.count; i++) {
        const q = i * 3;
        const yy = base[q + 1];
        const xx = base[q];
        const gust =
          0.06 * Math.sin(t * 0.85 + yy * 0.31 + xx * 0.18) +
          0.026 * Math.sin(t * 1.48 + xx * 0.46 + yy * 0.18);
        const uv = sail.mesh.geometry.getAttribute("uv");
        const u = uv.getX(i),
          v = uv.getY(i),
          w = Math.max(0, 1 - u - v);
        const pinned =
          sail.mesh.geometry.getAttribute("aFlex")?.getX(i) ??
          Math.min(1, Math.min(u, v, w) * 16);
        const wrinkle = 0.014 * Math.sin(t * 4.1 + yy * 4.8 + xx * 3.2);
        attr.setZ(i, base[q + 2] + sail.flip * pinned * (gust + wrinkle));
      }
      attr.needsUpdate = true;
      sail.mesh.geometry.computeVertexNormals();
    }
  }
  function TMathClamp(x, min, max) {
    return Math.max(min, Math.min(max, x));
  }

  function updateChaseCamera(t) {
    if (!boat || !camera) return;
    const L = boatLayout();
    const dt = clamp(t - (followCam.lastT || t - 0.016), 0.004, 0.05);
    followCam.lastT = t;
    const chaseEase = 1 - Math.exp(-dt * 1.25),
      lookEase = 1 - Math.exp(-dt * 1.65);
    // The camera moves through WORLD SPACE behind the actual vessel, with a visible
    // lag during acceleration and turns. Only heading follows; wave roll never
    // reaches the camera, preventing seasickness and artificial rocking.
    const headingX = -Math.sin(voyage.yaw),
      headingZ = -Math.cos(voyage.yaw);
    const rightX = Math.cos(voyage.yaw),
      rightZ = -Math.sin(voyage.yaw);
    const behind = 76 + 7 * Math.sin(t * 0.16),
      right = -L.x + 2.0 * Math.sin(t * 0.28) + mouse.x * 2.3;
    const goal = new THREE.Vector3(
      voyage.x - headingX * behind + rightX * right,
      25.0,
      voyage.z - headingZ * behind + rightZ * right,
    );
    // Look a few metres ahead of the bow so water and wake visibly slide past.
    const lookDist = 18 + 5 * Math.sin(t * 0.16);
    const targetLook = new THREE.Vector3(
      voyage.x + headingX * lookDist + rightX * (-L.x + 2),
      13.5,
      voyage.z + headingZ * lookDist + rightZ * (-L.x + 2),
    );
    if (!followCam.initialized) {
      camera.position.copy(goal);
      followCam.look = targetLook;
      followCam.initialized = true;
    } else {
      camera.position.lerp(goal, chaseEase);
      followCam.look.lerp(targetLook, lookEase);
    }
    camera.lookAt(followCam.look);
    // Project the vessel below the interface without pushing the hull below water.
    // Perspective projection matrix element [9] shifts NDC Y, leaving boat/wake/world coordinates intact.
    camera.updateProjectionMatrix();
    // Portrait framing must leave the full hull above the viewport edge while
    // keeping the natural water plane above the shader's horizon cut.
    camera.projectionMatrix.elements[9] +=
      screenW <= 600 && screenH > screenW
        ? 0.23
        : screenW < 780
          ? 0.115
          : 0.145;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  function initializeThree() {
    const T = THREE;
    const gl =
      seaCanvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      }) ||
      seaCanvas.getContext("webgl", {
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    if (!gl) throw Error("浏览器未启用 WebGL");
    renderer = new T.WebGLRenderer({
      canvas: seaCanvas,
      context: gl,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    // Three.js checks each program on first use. Keep the 2D fallback on a
    // shader error without asking the driver for link status on every frame.
    renderer.debug.onShaderError = (context, program, vertex, fragment) => {
      const diagnostics = [
        context.getProgramInfoLog(program),
        context.getShaderInfoLog(vertex),
        context.getShaderInfoLog(fragment),
      ].filter(Boolean);
      throw Error(`GLSL 编译失败：${diagnostics.join("\n")}`);
    };
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(49, screenW / screenH, 0.1, 2900);
    camera.position.set(0, 26, 78);
    camera.lookAt(0, 35, -90);
    const plane = new T.PlaneGeometry(
      1050,
      1250,
      screenW < 780 ? 160 : 250,
      screenW < 780 ? 180 : 280,
    );
    plane.rotateX(-Math.PI / 2);
    const shader = buildShader();
    wakeTrail = createSternWake(T);
    waterUniforms = {
      uTime: { value: 0 },
      uDay: { value: 1 },
      uSunset: { value: 0 },
      uNight: { value: 0 },
      uScroll: { value: 0 },
      uViewportHeight: { value: screenH },
      uHorizonCut: { value: 0.575 },
      uSunDir: { value: new T.Vector3(0.55, 0.74, -0.45) },
      uHullPose: { value: wakeTrail.pose },
      uHullScale: { value: 1 },
      uWakePath: { value: wakeTrail.path },
    };
    const mat = new T.ShaderMaterial({
      uniforms: waterUniforms,
      vertexShader: shader.vertex,
      fragmentShader: shader.fragment,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    water = new T.Mesh(plane, mat);
    water.frustumCulled = false;
    scene.add(water);
    lightBoat(T, renderer, scene, screenW < 780);
    boat = makeBoat(T);
    boat.traverse((object) => {
      if (object.isMesh) object.receiveShadow = true;
    });
    scene.add(boat);
    boat.scale.setScalar(boatLayout().scale);
    boat.position.set(voyage.x, 0, voyage.z);
    boat.rotation.y = voyage.yaw;
    followCam.initialized = false;
    sizeCanvases();
  }
  function updateThree(t) {
    if (!renderer) return;
    const d = modeMix.day,
      s = modeMix.sunset,
      n = modeMix.night;
    waterUniforms.uTime.value = t;
    waterUniforms.uDay.value = d;
    waterUniforms.uSunset.value = s;
    waterUniforms.uNight.value = n;
    waterUniforms.uScroll.value = scrollValue;
    waterUniforms.uViewportHeight.value = renderer.domElement.height;
    const light = scene.userData.sunLight;
    light.color.setRGB(
      1 * d + 1 * s + 0.65 * n,
      0.96 * d + 0.64 * s + 0.77 * n,
      0.86 * d + 0.42 * s + 1 * n,
    );
    light.intensity = 2 * d + 1.2 * s + 0.35 * n;
    const fill = scene.userData.hemiLight;
    fill.color.setRGB(
      d + 0.84 * s + 0.46 * n,
      0.94 * d + 0.71 * s + 0.68 * n,
      0.84 * d + 0.73 * s + n,
    );
    fill.intensity = 1.31 * d + 0.87 * s + 0.31 * n;
    scene.environmentIntensity = 0.53 * d + 0.36 * s + 0.13 * n;
    boat.userData.cabinGlass.emissiveIntensity = 0.1 * s + 0.34 * n;
    const lampGlow = 0.44 * s + 1.24 * n;
    for (const lamp of boat.userData.runningLights) lamp.emissiveIntensity = lampGlow;
    updateBoat(t);
    wakeTrail.update(boat, voyage);
    waterUniforms.uHullScale.value = boat.scale.x;
    mouse.x += (target.x - mouse.x) * 0.04;
    mouse.y += (target.y - mouse.y) * 0.04;
    updateChaseCamera(t);
    const lightX =
      daySun.x * d + sunsetSun.x * s + (moonAnchor.x + moonRadius / screenW) * n;
    const lightY =
      daySun.y * d + sunsetSun.y * s + (moonAnchor.y + moonRadius / screenH) * n;
    const direction = waterUniforms.uSunDir.value;
    direction
      .set(2 * lightX - 1, 1 - 2 * lightY, 0.5)
      .applyMatrix4(camera.projectionMatrixInverse)
      .applyQuaternion(camera.quaternion)
      .normalize();
    // Keep the low sunset source just above the geometric water plane.
    direction.y = Math.max(0.055, direction.y);
    direction.normalize();
    light.target.position.set(voyage.x, 6, voyage.z);
    light.position.copy(light.target.position).addScaledVector(direction, 82);
    // Recenter the water geometry in discrete, camera-aligned steps without resetting wave phase.
    water.position.x = Math.round(camera.position.x / 70) * 70;
    water.position.z = Math.round(camera.position.z / 70) * 70;
    renderer.render(scene, camera);
  }
  async function loadThree() {
    if (disposed) return false;
    if (renderer) return true;
    if (threeLoadPromise) return threeLoadPromise;
    threeLoadPromise = (async () => {
      try {
        const [mod, logo] = await Promise.all([
          threeModule || import("three"),
          new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(Error("工作室标识读取失败"));
            image.src = studioLogoUrl;
          }),
        ]);
        if (disposed) return false;
        THREE = mod;
        threeModule = mod;
        studioLogo = logo;
        initializeThree();
        threeLoadError = "";
        if (preferredRender === "3d") showRender("3d");
        if (!isRunning) drawFrame(lastFrame || 0);
        return true;
      } catch (e) {
        if (disposed) return false;
        disposeThree();
        THREE = null;
        threeLoadError = String(e);
        status.title = threeLoadError;
        if (preferredRender === "3d")
          showRender("2d", "3D 暂不可用 · 已切换兼容海景");
        return false;
      }
    })().finally(() => {
      threeLoadPromise = null;
    });
    return threeLoadPromise;
  }
  let previousMixT = 0,
    lastStarRender = -1,
    lastAuroraRender = -1;
  function drawFrame(t) {
    if (disposed || !externallyVisible || !inView || document.hidden) return;
    if (repaintStaticLayers) {
      lastStarRender = lastAuroraRender = -1;
      repaintStaticLayers = false;
    }
    stepVoyage(t);
    updateSunFromScroll();
    const dt = previousMixT ? clamp(t - previousMixT, 0, 0.08) : 0.016;
    previousMixT = t;
    for (const k of Object.keys(modeMix)) {
      const goal = Number(k === mode);
      modeMix[k] += clamp(goal - modeMix[k], -dt * 0.82, dt * 0.82);
      if (Math.abs(goal - modeMix[k]) < 0.014) modeMix[k] = goal;
    }
    const norm = modeMix.day + modeMix.sunset + modeMix.night;
    for (const k of Object.keys(modeMix)) modeMix[k] /= norm;
    if (activeRender === "3d" && renderer) {
      try {
        updateThree(t);
      } catch (e) {
        console.error("3D render stopped:", e);
        try {
          renderer.dispose();
        } catch (_) {}
        renderer = null;
        wakeTrail = null;
        showRender("2d", "已启用兼容海景");
      }
    }
    if (activeRender !== "3d" || !renderer) {
      drawFallback(t);
      const cx = 64,
        cz = -27;
      const height = waterHeight(cx, cz, t),
        left = waterHeight(cx - 4, cz, t),
        right = waterHeight(cx + 4, cz, t);
      const angle = (Math.atan2(right - left, 8) * 180) / Math.PI;
      fallbackBoat.style.transform = `translate(-50%,-60%) translateX(${(Math.sin(voyage.distance * 0.012) * 19).toFixed(2)}px) translateY(${(8 + height * 2.2).toFixed(2)}px) rotate(${(angle * 0.58).toFixed(2)}deg)`;
    }
    drawBirds(t);
    // The radiance field changes slowly; rasterize 12-16 FPS, while star scintillation remains 24-30 FPS.
    if (modeMix.night < 0.012) {
      if (lastAuroraRender >= 0)
        auroraCtx.clearRect(0, 0, screenW, screenH * 0.65);
      lastAuroraRender = -1;
    } else if (
      lastAuroraRender < 0 ||
      t - lastAuroraRender > 1 / (screenW < 700 ? 12 : 16)
    ) {
      drawAurora(t);
      lastAuroraRender = t;
    }
    if (modeMix.night < 0.005) {
      if (lastStarRender >= 0) starCtx.clearRect(0, 0, screenW, screenH * 0.65);
      lastStarRender = -1;
    } else if (
      lastStarRender < 0 ||
      t - lastStarRender > 1 / (screenW < 700 ? 24 : 30)
    ) {
      drawStars(t);
      lastStarRender = t;
    }
  }
  const frameInterval = 1000 / 30;
  let nextPaint = 0,
    lastTick = 0;
  function tick(now) {
    raf = 0;
    if (disposed || !isRunning) return;
    // Keep the 30 Hz deadlines aligned across refresh rates. A small tolerance
    // avoids skipping a refresh when its timestamp rounds down. After a stall,
    // start a fresh interval instead of drawing catch-up frames.
    if (!lastTick || now + 0.5 >= nextPaint) {
      const elapsed = lastTick ? now - lastTick : frameInterval;
      nextPaint =
        !lastTick || now >= nextPaint + frameInterval
          ? now + frameInterval
          : nextPaint + frameInterval;
      lastFrame += Math.min(65, elapsed) / 1000;
      lastTick = now;
      drawFrame(lastFrame);
    }
    raf = requestAnimationFrame(tick);
  }
  function updateRunning() {
    isRunning =
      !disposed &&
      externallyVisible &&
      inView &&
      !document.hidden &&
      !prefersReduced &&
      !paused;
    hero.dataset.paused = String(!isRunning);
    cancelAnimationFrame(raf);
    raf = 0;
    lastTick = 0;
    if (isRunning) raf = requestAnimationFrame(tick);
  }
  listen(document, "visibilitychange", updateRunning);
  listen(motionQuery, "change", () => {
    prefersReduced = motionQuery.matches;
    updateRunning();
    if (inView && !document.hidden) drawFrame(lastFrame || 0);
  });
  sizeCanvases();
  initializeSceneControl();
  showRender("2d", "海景加载中…");
  drawFrame(0);
  updateRunning();
  const observer = new IntersectionObserver(
    (entries) => {
      inView = entries[0].isIntersecting && entries[0].intersectionRatio > 0.01;
      if (inView) {
        sizeCanvases();
        readScroll();
        previousScrollPaint = -1;
      }
      updateRunning();
      if (inView && !isRunning) drawFrame(lastFrame || 0);
    },
    { threshold: [0, 0.01] },
  );
  observer.observe(root);
  // Account forms change height as registration/recovery states are selected.
  // Their canvas must track that layout without a global resize event.
  const accountResize = !copy
    ? new ResizeObserver(() => {
        const rect = hero.getBoundingClientRect();
        if (rect.width === screenW && rect.height === screenH) return;
        sizeCanvases();
        readScroll();
        if (!isRunning) drawFrame(lastFrame || 0);
      })
    : undefined;
  accountResize?.observe(root);
  requestRender("3d");
  return {
    setVisible(value) {
      externallyVisible = value;
      updateRunning();
      if (value && !isRunning) drawFrame(lastFrame || 0);
    },
    setPaused(value) {
      paused = value;
      updateRunning();
    },
    dispose() {
      disposed = true;
      updateRunning();
      abort.abort();
      observer.disconnect();
      accountResize?.disconnect();
      clearInterval(clockTimer);
      disposeThree();
    },
  };
}
