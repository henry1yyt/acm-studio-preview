export const deckY = 0.91;
const bowZ = -5.15;
export const sternZ = 4.9;
const cockpitFore = 2.68;
const cockpitAft = 4.58;
const cockpitBevel = 0.24;

export function sheerHeight(z) {
  const bow = Math.max(0, z / bowZ);
  return deckY + 0.12 * (z / bowZ) ** 2 + 0.15 * bow ** 4;
}

function surface(T, positions, uvs, indices) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createYachtHull(T) {
  const outline = new T.CatmullRomCurve3(
    [
      [bowZ, 0.018],
      [-4.8, 0.22],
      [-4.25, 0.59],
      [-3.5, 1.12],
      [-2.45, 1.6],
      [-1.15, 1.84],
      [0.15, 1.9],
      [1.4, 1.78],
      [2.65, 1.47],
      [3.6, 1.14],
      [4.26, 0.97],
      [4.7, 0.93],
      [sternZ, 0.9],
    ].map(([z, width]) => new T.Vector3(z, width, 0)),
    false,
    "centripetal",
  );
  const stations = outline.getPoints(58).map(({ x, y }) => [x, y]);
  // Align the bevel ends with stations so the recess stays defined as the hull tapers.
  for (const z of [
    cockpitFore,
    cockpitFore + cockpitBevel,
    cockpitAft - cockpitBevel,
    cockpitAft,
  ]) {
    const next = stations.findIndex(([point]) => point >= z);
    const [before, after] = [stations[next - 1], stations[next]];
    if (after[0] === z) continue;
    const u = (z - before[0]) / (after[0] - before[0]);
    stations.splice(next, 0, [z, before[1] + u * (after[1] - before[1])]);
  }
  const sectionSteps = 28;
  const hullPositions = [],
    hullUV = [],
    hullIndices = [];
  const deckPositions = [],
    deckUV = [],
    deckIndices = [];
  const deckColors = [];
  const deckWhite = new T.Color(0xffffff);
  const cockpitTrim = new T.Color(0xc8bba7);
  const cockpitWall = new T.Color(0x8f7d69);
  const cockpitSole = new T.Color(0xa99a87);
  const deckColor = new T.Color();
  const cockpitAmount = (z) =>
    T.MathUtils.smoothstep(z, cockpitFore, cockpitFore + cockpitBevel) *
    (1 - T.MathUtils.smoothstep(z, cockpitAft - cockpitBevel, cockpitAft));

  stations.forEach(([z, width], i) => {
    const length = (z - bowZ) / (sternZ - bowZ);
    const bow = Math.max(0, z / bowZ),
      stern = Math.max(0, z / sternZ);
    const aft = stern ** 4;
    const depth =
      1.49 * (0.74 + 0.26 * Math.sin(Math.PI * length)) * (1 - 0.1 * aft);
    const camber = 0.063 * Math.sin(Math.PI * length);
    for (let j = 0; j <= sectionSteps; j++) {
      const angle = (Math.PI * j) / sectionSteps;
      const sink = Math.sin(angle) ** (1.13 + 0.64 * aft);
      const across = Math.cos(angle);
      const x =
        width *
        Math.sign(across) *
        Math.abs(across) ** (1 - 0.24 * aft) *
        (1 - 0.06 * sink);
      const y = sheerHeight(z) - depth * sink;
      const rake = (0.61 * bow ** 4 - 0.34 * stern ** 6) * sink;
      hullPositions.push(x, y, z + rake);
      // World height keeps the painted boot stripe level around both sides.
      hullUV.push(length, (y + 0.72) / 2.02);
      if (i < stations.length - 1 && j < sectionSteps) {
        const a = i * (sectionSteps + 1) + j,
          b = a + sectionSteps + 1;
        hullIndices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const depthFactor = cockpitAmount(z);
    const opening = Math.min(width * 0.68, 0.76 - stern * 0.1);
    const bevel = Math.min(width * 0.14, 0.085);
    const deckLanes = [
      [-width, 0, deckWhite],
      [-opening - bevel, 0, deckWhite],
      [-opening, 0.075, cockpitTrim],
      [-opening + bevel, 0.34, cockpitWall],
      [0, 0.34, cockpitSole],
      [opening - bevel, 0.34, cockpitWall],
      [opening, 0.075, cockpitTrim],
      [opening + bevel, 0, deckWhite],
      [width, 0, deckWhite],
    ];
    deckLanes.forEach(([x, recess, color], j) => {
      const top = sheerHeight(z) + camber * (1 - (x / width) ** 2);
      deckPositions.push(x, top - depthFactor * recess, z);
      deckUV.push(0.5 + x / 4, length);
      deckColor.copy(deckWhite).lerp(color, depthFactor);
      deckColors.push(deckColor.r, deckColor.g, deckColor.b);
      if (i < stations.length - 1 && j < deckLanes.length - 1) {
        const a = i * deckLanes.length + j,
          b = a + deckLanes.length;
        deckIndices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    });
  });

  // Close both ends with the actual raked sections so the paint continues onto the transom.
  for (const station of [0, stations.length - 1]) {
    const start = station * (sectionSteps + 1);
    const center = hullPositions.length / 3;
    const z = stations[station][0],
      aft = station !== 0;
    const y = sheerHeight(z) - 0.45;
    hullPositions.push(0, y, z + (aft ? -0.14 : 0.25));
    hullUV.push(aft ? 1 : 0, (y + 0.72) / 2.02);
    for (let j = 0; j < sectionSteps; j++) {
      const edge = start + j;
      if (aft) hullIndices.push(center, edge + 1, edge);
      else hullIndices.push(center, edge, edge + 1);
    }
    if (aft) hullIndices.push(center, start, start + sectionSteps);
    else hullIndices.push(center, start + sectionSteps, start);
  }

  const deck = surface(T, deckPositions, deckUV, deckIndices);
  deck.setAttribute("color", new T.Float32BufferAttribute(deckColors, 3));
  return {
    stations,
    hull: surface(T, hullPositions, hullUV, hullIndices),
    deck,
  };
}

export function createYachtCabin(T) {
  const sections = [
    // Height, half beam, forward edge, aft edge.
    [0.94, 1.07, 0.2, 2.64],
    [1.04, 1.11, 0.24, 2.62],
    [1.16, 1.04, 0.43, 2.59],
    [1.41, 0.99, 0.72, 2.48],
    [1.47, 1.0, 0.75, 2.5],
    [1.56, 0.94, 0.79, 2.43],
    [1.6, 0.78, 0.92, 2.29],
    [1.62, 0.4, 1.27, 1.92],
  ];
  const steps = 40;
  const positions = [],
    uvs = [],
    painted = [],
    glazed = [];
  const round = (n) => Math.sign(n) * Math.abs(n) ** 0.58;
  sections.forEach(([y, width, forward, aft], row) => {
    for (let j = 0; j < steps; j++) {
      const angle = (2 * Math.PI * j) / steps;
      const x = width * round(Math.cos(angle));
      const z =
        (forward + aft) / 2 + ((aft - forward) / 2) * round(Math.sin(angle));
      positions.push(x, y, z);
      uvs.push(j / steps, row / (sections.length - 1));
      if (row === sections.length - 1) continue;
      const mid = angle + Math.PI / steps;
      const side = Math.abs(Math.cos(mid));
      // Glazing wraps the coachroof, with painted pillars and an aft mullion.
      const longitudinal = Math.sin(mid);
      const glass =
        row === 2 &&
        (longitudinal < -0.83 ||
          (side > 0.72 && side < 0.991) ||
          (longitudinal > 0.81 && side > 0.11 && side < 0.58));
      const indices = glass ? glazed : painted;
      const a = row * steps + j,
        b = row * steps + ((j + 1) % steps);
      indices.push(a, a + steps, b, b, a + steps, b + steps);
    }
  });
  const crown = positions.length / 3;
  positions.push(0, 1.625, 1.595);
  uvs.push(0.5, 1);
  for (let j = 0; j < steps; j++)
    painted.push(crown, crown - steps + ((j + 1) % steps), crown - steps + j);

  const geometry = surface(T, positions, uvs, [...painted, ...glazed]);
  geometry.addGroup(0, painted.length, 0);
  geometry.addGroup(painted.length, glazed.length, 1);
  return geometry;
}
