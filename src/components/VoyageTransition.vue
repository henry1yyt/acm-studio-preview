<script setup lang="ts">
// A cumulative wake reveals the original page, then lands in its real navigation.
// All footprints keep their centre and only grow: no revealed area is re-covered.
import { computed, nextTick, onUnmounted, ref, useId } from "vue";

const active = ref(false),
  phase = ref("idle");
const root = ref<HTMLElement | null>(null),
  tide = ref<HTMLElement | null>(null),
  trail = ref<SVGGElement | null>(null),
  trailLine = ref<SVGPathElement | null>(null),
  wake = ref<SVGPathElement | null>(null),
  farWave = ref<SVGGElement | null>(null),
  nearWave = ref<SVGGElement | null>(null),
  ship = ref<HTMLElement | null>(null),
  vessel = ref<HTMLElement | null>(null),
  sailPort = ref<SVGPathElement | null>(null),
  sailStarboard = ref<SVGPathElement | null>(null),
  mast = ref<SVGPathElement | null>(null),
  hull = ref<SVGPathElement | null>(null),
  orb = ref<HTMLElement | null>(null),
  water = ref<SVGGElement | null>(null),
  acmMarks = ref<SVGGElement | null>(null),
  caption = ref<HTMLElement | null>(null),
  dockDissolve = ref<SVGRectElement | null>(null),
  dockTint = ref<SVGRectElement | null>(null),
  skipButton = ref<HTMLButtonElement | null>(null);
const uid = useId(),
  maskId = "voyage-mask-" + uid,
  clipId = "voyage-content-" + uid,
  blueId = "voyage-blue-" + uid,
  inkId = "voyage-ink-" + uid;
const dock = ref({
  mode: "none",
  x: 1000,
  y: 0,
  width: 0,
  height: 1000,
  color: "#102b3c",
  impactX: 1000,
  impactY: 380,
});
const route = ref("");
// Water may fill any aspect ratio; typography and diagrams use actual pixels.
const viewport = ref({ width: 1440, height: 900 });
const motifLayout = computed(() => {
  const { width: w, height: h } = viewport.value;
  return w < 640
    ? {
        title: `translate(${w * 0.12} ${h * 0.2}) scale(.78)`,
        graph: `translate(${w * 0.68} ${h * 0.43}) scale(.68)`,
      }
    : {
        title: `translate(${w * 0.12} ${h * 0.22})`,
        graph: `translate(${w * 0.78} ${h * 0.28})`,
      };
});
type SailPoint = { x: number; y: number; t: number; progress: number };
type WakeFootprint = SailPoint & {
  maskY: number;
  upperScale: number;
  lowerScale: number;
};
const footprints = ref<WakeFootprint[]>([]);
const contentRegion = computed(() => ({
  x: 0,
  y: dock.value.mode === "top" ? dock.value.height : 0,
  width: dock.value.mode === "left" ? dock.value.x : 1000,
  height: dock.value.mode === "top" ? 1000 - dock.value.height : 1000,
}));
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const MOVE = "cubic-bezier(0.77, 0, 0.175, 1)";
const FOLD = "ease-in-out";
const COVER_MS = 470;
const SAIL_MS = 1760;
const SAIL_EASING = 0.18;
const MORPH_MS = 540;
const MERGE_MS = 250;
const DOCK_MS = MORPH_MS + MERGE_MS;
const DOCK_END = SAIL_MS + DOCK_MS;
const TEXT_START = DOCK_END - 135;
const TEXT_SPREAD_MS = 300;
const TEXT_MS = 330;
const CAPTION_END = SAIL_MS + 240;
const REVEAL_MS = 3780;
const WATER_FADE_MS = 580;
const STAGE_MS = Math.max(REVEAL_MS, TEXT_START + TEXT_SPREAD_MS + TEXT_MS);
let animations: Animation[] = [],
  epoch = 0,
  skipped = false,
  covered = false;
let onCovered: (() => void) | undefined, pending: Promise<void> | undefined;
let viewportAbort: AbortController | undefined,
  stageTime: number | null = null;

function coverDestination() {
  if (covered) return;
  covered = true;
  onCovered?.();
}
function clearAnimations() {
  viewportAbort?.abort();
  viewportAbort = undefined;
  animations.forEach((animation) => animation.cancel());
  animations = [];
  stageTime = null;
}
function cancel() {
  epoch++;
  active.value = false;
  clearAnimations();
  phase.value = "idle";
  onCovered = undefined;
}
function skip() {
  skipped = true;
  coverDestination();
  active.value = false;
  clearAnimations();
}
async function run(
  element: Element | null,
  frames: Keyframe[],
  duration: number,
  delay = 0,
  easing = EASE,
) {
  if (!element?.animate) return;
  const animation = element.animate(frames, {
    duration,
    delay,
    easing,
    fill: "both",
  });
  if (stageTime !== null) animation.startTime = stageTime;
  animation.id = "voyage-live";
  animations.push(animation);
  await animation.finished.catch(() => undefined);
}
function measureDock(destination: HTMLElement | null, box: DOMRect) {
  viewport.value = { width: box.width, height: box.height };
  const navigation = destination?.querySelector<HTMLElement>(".sidebar");
  const bounds = navigation?.getBoundingClientRect();
  if (!navigation || !bounds || bounds.width < 1 || bounds.height < 1) {
    dock.value = {
      mode: "none",
      x: 1000,
      y: 0,
      width: 0,
      height: 1000,
      color: "#102b3c",
      impactX: 1000,
      impactY: 380,
    };
    route.value = "M160 820C350 790 590 560 1000 380";
    return;
  }
  const mode = bounds.width < box.width * 0.45 ? "left" : "top";
  dock.value = {
    mode,
    // The sea alone is mirrored. The actual page is never mirrored.
    x: mode === "left" ? 1000 * (1 - bounds.right / box.width) : 0,
    y: 0,
    width: mode === "left" ? (1000 * bounds.width) / box.width : 1000,
    height:
      mode === "top"
        ? Math.min(1000, (1000 * bounds.height) / box.height)
        : 1000,
    color: getComputedStyle(navigation).backgroundColor,
    impactX:
      mode === "left"
        ? 1000 *
          (1 - (bounds.right - Math.min(24, bounds.width * 0.12)) / box.width)
        : 820,
    impactY:
      mode === "left"
        ? (1000 *
            (bounds.top + Math.min(bounds.height * 0.43, box.height * 0.52))) /
          box.height
        : (1000 * (bounds.top + bounds.height * 0.55)) / box.height,
  };
  const { impactX: x, impactY: y } = dock.value;
  route.value = `M160 820C340 800 ${x - 180} ${y + 35} ${x} ${y}`;
}
function sampleCourse(path: SVGPathElement, length: number): SailPoint[] {
  return Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    // A little easing at each end leaves the wake with a nonzero docking speed.
    const progress = t + SAIL_EASING * t * (1 - t) * (2 * t - 1);
    const { x, y } = path.getPointAtLength(length * progress);
    return { x, y, t, progress };
  });
}
function boatFrames(box: DOMRect, course: SailPoint[]): Keyframe[] {
  const boat = ship.value!.getBoundingClientRect();
  return course.map((point) => {
    const { t } = point;
    const x = box.width * (1 - point.x / 1000) - boat.width * 0.5;
    const y = (box.height * point.y) / 1000 - boat.height * 0.9;
    return {
      offset: t,
      opacity: Math.min(1, t * 12),
      transform:
        "translate3d(" +
        x +
        "px," +
        y +
        "px,0) rotate(" +
        -Math.sin(Math.PI * t) * 1.5 +
        "deg) scale(" +
        (1 - t * 0.24) +
        ")",
    };
  });
}
function bloomFrames(
  point: WakeFootprint,
  course: SailPoint[],
  coast: { dx: number; dy: number; speed: number },
): Keyframe[] {
  const duration = REVEAL_MS - point.t * SAIL_MS;
  const frames: Keyframe[] = course
    .filter((head) => head.t >= point.t)
    .map((head) => {
      const { t } = head;
      // Fixed centres and growing radii retain revealed pixels. Only the
      // horizontal edge follows the ship, with a 20px feather.
      const feather = Math.min(1, (t - point.t) / 0.1);
      const x =
        Math.max(0, head.x - point.x) +
        (feather * 20000) / viewport.value.width;
      const y =
        Math.max(0, point.y - head.y) +
        (feather * 20000) / viewport.value.height;
      return {
        offset: ((t - point.t) * SAIL_MS) / duration,
        transform: `translate(${point.x}px,${point.maskY}px) scale(${x},${y})`,
        easing: "linear",
      };
    });
  // Continue the last path velocity instead of jumping to a giant ellipse.
  // Lateral spreading eases into the same pace over the morph, with continuous
  // velocity at the dock. These centres never move, so old pixels stay revealed.
  const end = course[course.length - 1]!;
  const { dx, dy, speed } = coast;
  for (let step = 1; step <= 20; step++) {
    const elapsed = ((REVEAL_MS - SAIL_MS) * step) / 20;
    const travel = speed * elapsed;
    const spread =
      speed *
      (elapsed < MORPH_MS
        ? (elapsed * elapsed) / (2 * MORPH_MS)
        : elapsed - MORPH_MS / 2);
    const x =
      end.x -
      point.x +
      20000 / viewport.value.width +
      dx * travel +
      (1 - dx) * spread;
    const y =
      point.y -
      end.y +
      20000 / viewport.value.height +
      dy * travel +
      (1 - dy) * spread;
    frames.push({
      offset: (SAIL_MS + elapsed - point.t * SAIL_MS) / duration,
      transform: `translate(${point.x}px,${point.maskY}px) scale(${x},${y})`,
      easing: "linear",
    });
  }
  return frames;
}
function navigationWave(destination: HTMLElement | null): Promise<void>[] {
  const sidebar = destination?.querySelector<HTMLElement>(".sidebar");
  if (!sidebar || dock.value.mode === "none") return [];
  const axis = dock.value.mode === "left" ? "y" : "x";
  const box = root.value!.getBoundingClientRect();
  const impact =
    axis === "y"
      ? (box.height * dock.value.impactY) / 1000
      : box.width * (1 - dock.value.impactX / 1000);
  const labels = [
    ...sidebar.querySelectorAll<HTMLElement>(
      "[data-voyage-label],.studio-brand > span",
    ),
  ]
    .map((element) => ({ element, bounds: element.getBoundingClientRect() }))
    .filter(({ bounds }) => bounds.width > 0 && bounds.height > 0);
  const distances = labels.map(
    ({ bounds }) =>
      (axis === "y"
        ? bounds.y + bounds.height / 2
        : bounds.x + bounds.width / 2) - impact,
  );
  const nearest = Math.min(...distances.map(Math.abs));
  const extent = Math.max(1, ...distances.map((d) => Math.abs(d) - nearest));
  return labels.map(({ element }, i) => {
    const distance = distances[i]!;
    const delay =
      TEXT_START +
      TEXT_SPREAD_MS * Math.sqrt((Math.abs(distance) - nearest) / extent);
    return run(
      element,
      [
        {
          opacity: 0,
          transform: `translate${axis.toUpperCase()}(${-Math.sign(distance) * 4}px)`,
        },
        { opacity: 1, transform: `translate${axis.toUpperCase()}(0px)` },
      ],
      TEXT_MS,
      delay,
      "ease-out",
    );
  });
}
async function sequence(callback: () => void, destination: HTMLElement | null) {
  const id = ++epoch;
  skipped = false;
  covered = false;
  stageTime = null;
  onCovered = callback;
  active.value = true;
  phase.value = "cover";
  await nextTick();
  const valid = () => id === epoch && !skipped;
  try {
    if (!valid()) return;
    skipButton.value?.focus({ preventScroll: true });
    if (!root.value?.animate) {
      coverDestination();
      return;
    }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // A single fade, not the former light -> dark -> light pulse.
      phase.value = "reduced";
      coverDestination();
      await run(root.value, [{ opacity: 1 }, { opacity: 0 }], 180);
      return;
    }
    const box = root.value.getBoundingClientRect();
    measureDock(destination, box);
    await nextTick();
    if (!valid()) return;
    const path = wake.value!;
    const length = path.getTotalLength();
    const course = sampleCourse(path, length);
    const sailing = boatFrames(box, course);
    const stroke = course.map(({ t, progress }) => ({
      offset: t,
      strokeDashoffset: 100 * (1 - progress),
    }));
    const end = course[course.length - 1]!;
    const before = path.getPointAtLength(length - 1);
    const coast = {
      dx: end.x - before.x,
      dy: before.y - end.y,
      speed: (length * (1 - SAIL_EASING)) / SAIL_MS,
    };
    const { y: top, height } = contentRegion.value;
    const bottom = top + height;
    const half = height / 2;
    footprints.value = course
      .filter((_, i) => i % 2 === 0 && i < course.length - 1)
      .map((point) => {
        // Keep a shared vertical progress while matching each half to the
        // distance it needs to cover. The phone toolbar is outside this area.
        const inset = height * 0.12;
        const maskY = Math.max(top + inset, Math.min(bottom - inset, point.y));
        return {
          ...point,
          maskY,
          upperScale: (maskY - top) / half,
          lowerScale: (bottom - maskY) / half,
        };
      });
    await nextTick();
    if (!valid()) return;
    viewportAbort = new AbortController();
    window.addEventListener("resize", skip, {
      once: true,
      signal: viewportAbort.signal,
    });
    await run(
      tide.value,
      [
        { transform: "translate3d(0,115%,0)" },
        { transform: "translate3d(0,0,0)" },
      ],
      COVER_MS,
    );
    if (!valid()) return;
    coverDestination();
    phase.value = "sail";
    await nextTick();
    if (!valid()) return;
    const now = document.timeline.currentTime;
    stageTime = typeof now === "number" ? now : null;
    const blooms = [...trail.value!.querySelectorAll(".voyage-trail-bloom")];
    await Promise.all([
      ...footprints.value.map((point, i) =>
        run(
          blooms[i]!,
          bloomFrames(point, course, coast),
          REVEAL_MS - point.t * SAIL_MS,
          point.t * SAIL_MS,
          "linear",
        ),
      ),
      run(trailLine.value, stroke, SAIL_MS, 0, "linear"),
      run(ship.value, sailing, SAIL_MS, 0, "linear"),
      ...[
        [sailPort.value, "translate(7px,8px) rotate(28deg) scale(.28, .65)"],
        [
          sailStarboard.value,
          "translate(-7px,8px) rotate(-28deg) scale(.28, .65)",
        ],
        [mast.value, "translate(0px,8px) rotate(-12deg) scale(.8, .25)"],
        [hull.value, "translate(0px,-3px) scale(.52, .8)"],
      ].map(([element, transform]) =>
        run(
          element as SVGPathElement | null,
          [
            { transform: "translate(0px,0px) rotate(0deg) scale(1,1)" },
            { transform: transform as string },
          ],
          MORPH_MS,
          SAIL_MS,
          FOLD,
        ),
      ),
      run(
        vessel.value,
        [
          { opacity: 1, transform: "scale(1)" },
          { opacity: 0, transform: "scale(0.28)" },
        ],
        MORPH_MS,
        SAIL_MS,
        FOLD,
      ),
      run(
        orb.value,
        [
          {
            opacity: 0,
            transform: "scale(0.45)",
            easing: FOLD,
          },
          {
            opacity: 1,
            transform: "scale(1)",
            offset: MORPH_MS / DOCK_MS,
            easing: "ease-out",
          },
          {
            opacity: 0,
            transform: "scale(2.8)",
          },
        ],
        DOCK_MS,
        SAIL_MS,
        "linear",
      ),
      run(
        acmMarks.value,
        [
          { opacity: 0.14 },
          { opacity: 0.18, offset: 0.45 },
          { opacity: 0, offset: 0.88 },
          { opacity: 0 },
        ],
        REVEAL_MS,
        0,
        "linear",
      ),
      run(
        wake.value,
        stroke.map((frame) => ({
          ...frame,
          opacity: 0.62 * Math.sin(Math.PI * frame.offset) * (1 - frame.offset),
        })),
        SAIL_MS,
        0,
        "linear",
      ),
      run(
        farWave.value,
        [
          { transform: "translate(0px,0px)" },
          { transform: "translate(-8px,8px)" },
        ],
        STAGE_MS,
        0,
        MOVE,
      ),
      run(
        nearWave.value,
        [
          { transform: "translate(0px,0px)" },
          { transform: "translate(-16px,14px)" },
        ],
        STAGE_MS,
        0,
        MOVE,
      ),
      run(dockTint.value, [{ opacity: 0 }, { opacity: 1 }], 360, SAIL_MS - 360),
      run(
        dockDissolve.value,
        [{ opacity: 0 }, { opacity: 1 }],
        DOCK_MS,
        SAIL_MS,
        "linear",
      ),
      run(
        water.value,
        [{ opacity: 1 }, { opacity: 0 }],
        WATER_FADE_MS,
        REVEAL_MS - WATER_FADE_MS,
        "linear",
      ),
      ...navigationWave(destination),
      run(
        caption.value,
        [
          { opacity: 0, easing: "ease-out" },
          { opacity: 1, offset: 220 / CAPTION_END },
          {
            opacity: 1,
            offset: (SAIL_MS - 120) / CAPTION_END,
            easing: FOLD,
          },
          { opacity: 0 },
        ],
        CAPTION_END,
        0,
        "linear",
      ),
    ]);
    if (!valid()) return;
    phase.value = "reveal";
    stageTime = null;
    await run(root.value, [{ opacity: 1 }, { opacity: 0 }], 150);
  } finally {
    if (id === epoch) {
      active.value = false;
      phase.value = "idle";
      await nextTick();
      clearAnimations();
      onCovered = undefined;
    }
  }
}
function play(callback: () => void, destination: HTMLElement | null) {
  if (pending) return pending;
  pending = sequence(callback, destination).finally(() => {
    pending = undefined;
  });
  return pending;
}
onUnmounted(cancel);
defineExpose({ play, cancel });
</script>

<template>
  <div
    ref="root"
    v-show="active"
    class="voyage-transition"
    :data-phase="phase"
    :data-dock="dock.mode"
    @keydown.esc.stop.prevent="skip"
  >
    <div ref="tide" class="voyage-tide" aria-hidden="true">
      <svg
        class="voyage-waters"
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
      >
        <defs>
          <clipPath :id="clipId"><rect v-bind="contentRegion" /></clipPath>
          <radialGradient
            :id="inkId"
            gradientUnits="userSpaceOnUse"
            cx="0"
            cy="0"
            r="1"
          >
            <stop offset=".3" stop-color="black" />
            <stop offset="1" stop-color="black" stop-opacity="0" />
          </radialGradient>
          <linearGradient
            :id="blueId"
            x1="0"
            y1="0"
            x2="0"
            y2="1000"
            gradientUnits="userSpaceOnUse"
          >
            <stop stop-color="#25485f" />
            <stop offset="1" stop-color="#0b2437" />
          </linearGradient>
          <mask
            :id="maskId"
            maskUnits="userSpaceOnUse"
            x="-100"
            y="-200"
            width="1200"
            height="1400"
            style="mask-type: luminance"
          >
            <rect x="-100" y="-200" width="1200" height="1400" fill="white" />
            <g ref="trail" :clip-path="'url(#' + clipId + ')'">
              <path
                ref="trailLine"
                class="voyage-trail-line"
                :d="route"
                pathLength="100"
                fill="none"
                stroke="black"
                stroke-width="6"
                stroke-linecap="round"
              />
              <g
                v-for="(point, i) in footprints"
                :key="i"
                class="voyage-trail-bloom"
                :data-route-progress="point.progress"
                :data-route-time="point.t"
                :data-route-x="point.x"
                :data-route-y="point.y"
                :fill="'url(#' + inkId + ')'"
                :style="{
                  transform: `translate(${point.x}px,${point.maskY}px) scale(0)`,
                }"
              >
                <path
                  d="M-1 0A1 1 0 0 1 1 0Z"
                  :transform="`scale(1 ${point.upperScale})`"
                />
                <path
                  d="M1 0A1 1 0 0 1 -1 0Z"
                  :transform="`scale(1 ${point.lowerScale})`"
                />
              </g>
            </g>
            <rect
              ref="dockDissolve"
              class="voyage-dock-dissolve"
              :x="dock.x"
              :y="dock.y"
              :width="dock.width"
              :height="dock.height"
              fill="black"
            />
          </mask>
        </defs>
        <g
          ref="water"
          class="voyage-water-layer"
          :mask="'url(#' + maskId + ')'"
        >
          <path
            d="M-100-80C120-140 280-40 490-85S850-130 1100-65V1200H-100Z"
            :fill="'url(#' + blueId + ')'"
          />
          <g ref="farWave" class="voyage-wave">
            <path
              d="M-100 290C150 130 360 560 620 390S920 200 1100 320V1200H-100Z"
              fill="#18394f"
            />
          </g>
          <g ref="nearWave" class="voyage-wave">
            <path
              d="M-100 640C180 480 390 870 680 670S900 590 1100 750V1200H-100Z"
              fill="#0a253b"
            />
          </g>
          <g
            ref="acmMarks"
            class="voyage-acm-marks"
            transform="translate(1000 0) scale(-1 1)"
          >
            <svg
              class="voyage-acm-canvas"
              :viewBox="`0 0 ${viewport.width} ${viewport.height}`"
              width="1000"
              height="1000"
              preserveAspectRatio="none"
            >
              <g class="voyage-acm-title" :transform="motifLayout.title">
                <path d="M0-14v-30h30M210 12v30h-30" opacity=".6" />
                <text x="16" y="0" class="voyage-acm-wordmark">DLU ACM</text>
                <path d="M16 17q28-8 56 0t56 0h66" stroke-width=".8" />
                <text x="16" y="39" class="voyage-chart-caption">
                  每一次思考，都是新的航线
                </text>
                <path
                  d="M21 68h30l17-11h37l17 11h39"
                  stroke-width=".7"
                  opacity=".55"
                />
                <g fill="currentColor" stroke="none" opacity=".75">
                  <circle cx="21" cy="68" r="2" />
                  <circle cx="68" cy="57" r="2" />
                  <circle cx="105" cy="57" r="2" />
                  <circle cx="161" cy="68" r="2" />
                </g>
                <text x="16" y="91" class="voyage-acm-note">
                  SEARCH / CONNECT / SOLVE
                </text>
              </g>
              <g class="voyage-algorithm-atlas" :transform="motifLayout.graph">
                <!-- A search graph doubles as a sail; its selected route reaches AC. -->
                <circle
                  r="94"
                  stroke-width=".6"
                  stroke-dasharray="1 10"
                  opacity=".5"
                />
                <path d="M-103 0h10m186 0h10M0-103v10m0 186v10" opacity=".5" />
                <path
                  d="M-62 14Q-16-25 5-78Q34-45 58-30L40 12 0 62Z"
                  fill="currentColor"
                  fill-opacity=".08"
                  stroke="none"
                />
                <path
                  d="M0 62-62 14-25-25 5-78M0 62 40 12 18-20 5-78M-62 14-10 11 18-20M-25-25 18-20 58-30 5-78M58-30 40 12"
                  stroke-width=".85"
                  opacity=".7"
                />
                <path
                  d="M0 62 40 12 18-20 5-78V-109h35l-8 9 8 9H5"
                  stroke-width="1.5"
                />
                <text x="13" y="-97" class="voyage-ac-flag">AC</text>
                <g class="voyage-atlas-nodes" fill="currentColor" stroke="none">
                  <circle cy="62" r="4" />
                  <circle cx="-62" cy="14" r="2.5" />
                  <circle cx="-25" cy="-25" r="2.5" />
                  <circle cx="5" cy="-78" r="3" />
                  <circle cx="40" cy="12" r="3" />
                  <circle cx="18" cy="-20" r="3" />
                  <circle cx="-10" cy="11" r="2" />
                  <circle cx="58" cy="-30" r="2.5" />
                </g>
                <path
                  d="M-103 55q16-12 30 1t26 7m-63 4q23-13 43 2m93-147q22-13 41-2t28 0m-68 11q19-12 35-2"
                  stroke-width=".6"
                  opacity=".45"
                />
                <path
                  d="M-60 78Q-8 91 66 66m-110 25q31 4 56-2"
                  stroke-width=".65"
                />
                <text x="-31" y="120" class="voyage-acm-note">
                  FROM UNKNOWN TO AC
                </text>
              </g>
            </svg>
          </g>
          <rect
            ref="dockTint"
            class="voyage-dock-tint"
            :x="dock.x"
            :y="dock.y"
            :width="dock.width"
            :height="dock.height"
            :fill="dock.color"
          />
        </g>
        <path
          ref="wake"
          class="voyage-wake"
          :d="route"
          pathLength="100"
          fill="none"
          stroke="#d2b77e"
          stroke-width="1.2"
        />
      </svg>
    </div>
    <div ref="ship" class="voyage-silhouette" aria-hidden="true">
      <div ref="vessel" class="voyage-vessel">
        <svg class="voyage-sail-ink" viewBox="0 0 150 128">
          <path ref="mast" class="voyage-fold" d="M73 6L74 99H71V12Z" />
          <path
            ref="sailPort"
            class="voyage-fold voyage-port"
            d="M67 17C61 44 42 76 22 92C36 89 52 88 67 89Z"
          />
          <path
            ref="sailStarboard"
            class="voyage-fold voyage-starboard"
            d="M79 24C97 43 116 68 126 91C111 85 95 84 79 89Z"
          />
          <path
            ref="hull"
            class="voyage-fold"
            d="M14 96C44 99 94 101 137 94L118 111C86 120 54 118 30 111Z"
          />
        </svg>
        <svg class="voyage-reflection" viewBox="0 0 150 24" fill="currentColor">
          <path
            d="M23 2Q74-1 127 2L106 5H40ZM43 11Q75 8 109 11L93 13H57ZM61 20H91L84 22H68Z"
          />
        </svg>
      </div>
      <span v-if="dock.mode !== 'none'" ref="orb" class="voyage-orb" />
    </div>
    <div ref="caption" class="voyage-caption">
      <p>让航程，成为积累。</p>
      <span role="status">正在进入训练区</span>
    </div>
    <button ref="skipButton" type="button" class="voyage-skip" @click="skip">
      跳过动画 <span aria-hidden="true">→</span>
    </button>
  </div>
</template>

<style scoped>
.voyage-transition {
  position: fixed;
  inset: 0;
  z-index: 300;
  overflow: hidden;
  isolation: isolate;
  contain: layout paint;
  color: #fff1d5;
}
.voyage-tide {
  position: absolute;
  inset: 0;
  transform: translate3d(0, 115%, 0);
}
.voyage-waters {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  transform: scaleX(-1);
}
.voyage-trail-bloom,
.voyage-wave {
  transform-origin: 0 0;
  transform-box: view-box;
}
.voyage-trail-line {
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
}
.voyage-dock-dissolve,
.voyage-dock-tint {
  opacity: 0;
}
.voyage-wake {
  opacity: 0;
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
}
.voyage-silhouette {
  position: absolute;
  top: 0;
  left: 0;
  width: clamp(66px, 8vw, 112px);
  opacity: 0;
  transform-origin: 50% 90%;
  color: #f5e9ce;
}
.voyage-silhouette svg {
  display: block;
  width: 100%;
  height: auto;
  transform: scaleX(-1);
}
.voyage-vessel {
  transform-origin: 50% 90%;
}
.voyage-fold {
  transform-box: view-box;
  transform-origin: 50% 75%;
}
.voyage-orb {
  position: absolute;
  left: 50%;
  top: 90%;
  width: 32px;
  height: 32px;
  margin: -16px 0 0 -16px;
  border-radius: 50%;
  opacity: 0;
  background: radial-gradient(
    circle at 30% 25%,
    #fff6dc 0%,
    #edca89 30%,
    #c2aa77 55%,
    #557b85 78%,
    #19394f 100%
  );
  box-shadow: inset -2px -3px 5px #102b3c40;
}
.voyage-acm-marks {
  color: #e4c88d;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.14;
}
.voyage-acm-canvas {
  overflow: visible;
}
.voyage-acm-wordmark {
  fill: currentColor;
  stroke: none;
  font:
    400 36px Georgia,
    "Times New Roman",
    serif;
  letter-spacing: 2px;
}
.voyage-acm-note {
  fill: currentColor;
  stroke: none;
  font:
    400 8px ui-monospace,
    monospace;
  letter-spacing: 1.2px;
}
.voyage-ac-flag {
  fill: currentColor;
  stroke: none;
  font:
    500 8px ui-monospace,
    monospace;
  letter-spacing: 1px;
}
.voyage-chart-caption {
  fill: currentColor;
  stroke: none;
  font:
    400 10px "Songti SC",
    "SimSun",
    serif;
  letter-spacing: 1px;
}
.voyage-sail-ink {
  fill: currentColor;
  stroke: #0b2437;
  stroke-width: 1.2;
  stroke-linejoin: round;
  paint-order: stroke fill;
}
.voyage-silhouette .voyage-reflection {
  position: absolute;
  top: 87%;
  left: 0;
  opacity: 0.2;
}
.voyage-caption {
  position: absolute;
  bottom: max(28px, 6dvh);
  left: clamp(24px, 6vw, 100px);
  width: fit-content;
  padding: 10px 16px;
  border-radius: 12px;
  background: #102b3cf2;
  box-shadow: 0 5px 18px #09213840;
  opacity: 0;
  pointer-events: none;
}
.voyage-caption p {
  margin: 0 0 8px;
  font:
    400 clamp(21px, 2vw, 30px)/1.5 Georgia,
    "Songti SC",
    "SimSun",
    serif;
  letter-spacing: 0.04em;
}
.voyage-caption span {
  font-size: 12px;
  color: #d7d7c9;
}
.voyage-skip {
  position: absolute;
  right: clamp(20px, 4vw, 64px);
  bottom: max(28px, 6dvh);
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: 18px;
  border: 1px solid #8b9eaa;
  border-radius: 99px;
  padding: 10px 18px;
  background: #102b3c;
  color: #fff1d5;
  font-size: 13px;
}
.voyage-skip:focus-visible {
  outline: 3px solid #efcc92;
  outline-offset: 4px;
}
@media (hover: hover) and (pointer: fine) {
  .voyage-skip:hover {
    background: #1b3c4c;
  }
}
[data-phase="reduced"] {
  background: #102b3c;
}
@media (max-width: 600px) and (orientation: portrait) {
  .voyage-caption {
    left: 24px;
    right: 24px;
    bottom: max(140px, 17dvh);
    margin-inline: auto;
    text-align: center;
  }
  .voyage-skip {
    right: 50%;
    transform: translateX(50%);
    bottom: max(40px, 6dvh);
  }
}
</style>
