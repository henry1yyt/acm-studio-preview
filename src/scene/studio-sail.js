// A broad square-head main sail with planar UVs: artwork retains its proportions.
export const mainSailBounds = {
  left: -4.45,
  right: -0.08,
  bottom: 1.9,
  top: 10.05,
};
export const sailBadge = { x: -1.65, y: 5.1, radius: 1.15 };

function mainSailPoint(chord, height) {
  const mix = (low, high, t) => low + (high - low) * t;
  const rise = Math.sin(Math.PI * height);
  const luff = mix(-0.08, -0.1, height);
  const leech = mix(-4.45, -1.1, height) - 0.29 * rise;
  const x = mix(luff, leech, chord);
  const y = mix(mix(1.98, 10.05, height), mix(1.9, 9.6, height), chord);
  // The deepest part of the draft sits forward, with a gradual exit toward the leech.
  const draft = 0.72 * rise * 6.75 * chord * (1 - chord) ** 2;
  const z =
    mix(mix(-0.42, -0.56, height), mix(-0.45, -0.5, height), chord) + draft;
  return [x, y, z];
}

export function createStudioSailGeometry(T) {
  const columns = 28,
    rows = 36,
    positions = [],
    uvs = [],
    flex = [],
    indices = [];
  const bounds = mainSailBounds;
  for (let row = 0; row <= rows; row++) {
    const v = row / rows;
    for (let col = 0; col <= columns; col++) {
      const u = col / columns;
      const [x, y, z] = mainSailPoint(u, v);
      positions.push(x, y, z);
      uvs.push(
        (x - bounds.left) / (bounds.right - bounds.left),
        (y - bounds.bottom) / (bounds.top - bounds.bottom),
      );
      flex.push(Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 12));
      if (row < rows && col < columns) {
        const a = row * (columns + 1) + col,
          b = a + 1,
          c = a + columns + 1,
          d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("aFlex", new T.Float32BufferAttribute(flex, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createStudioSailTexture(T, artwork, cloth, reverse = false) {
  const density = 100,
    bounds = mainSailBounds;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((bounds.right - bounds.left) * density);
  canvas.height = Math.round((bounds.top - bounds.bottom) * density);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(cloth, 0, 0, canvas.width, canvas.height);
  function trace(fromChord, fromHeight, toChord, toHeight) {
    for (let step = 0; step <= 24; step++) {
      const t = step / 24;
      const [x, y] = mainSailPoint(
        fromChord + (toChord - fromChord) * t,
        fromHeight + (toHeight - fromHeight) * t,
      );
      const px = (x - bounds.left) * density;
      const py = (bounds.top - y) * density;
      if (step === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }
  // Seams and tape are drawn in the same physical coordinates as the cut of the sail.
  const panelHeights = [0.19, 0.36, 0.53, 0.7, 0.84];
  ctx.beginPath();
  for (const height of panelHeights) {
    trace(0, height - 0.026, 1, height + 0.037);
  }
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "rgba(133, 121, 97, .34)";
  ctx.stroke();
  ctx.beginPath();
  for (const height of panelHeights) {
    trace(0, height - 0.031, 1, height + 0.032);
  }
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = "rgba(255, 251, 237, .74)";
  ctx.stroke();
  ctx.beginPath();
  trace(0.025, 0.012, 0.025, 0.988);
  trace(0.975, 0.012, 0.975, 0.988);
  trace(0.025, 0.012, 0.975, 0.012);
  trace(0.025, 0.988, 0.975, 0.988);
  ctx.lineCap = "round";
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(145, 127, 101, .54)";
  ctx.stroke();

  const x = (sailBadge.x - bounds.left) * density;
  const y = (bounds.top - sailBadge.y) * density;
  const r = sailBadge.radius * density;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  if (reverse) {
    ctx.translate(2 * x, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(artwork, x - r, y - r, r * 2, r * 2);
  ctx.restore();
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
