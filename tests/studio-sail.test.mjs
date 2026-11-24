import * as T from "../node_modules/three/build/three.module.js";
import {
  createStudioSailGeometry,
  mainSailBounds,
  sailBadge,
} from "../src/scene/studio-sail.js";
import { test } from "node:test";
import assert from "node:assert/strict";

test("printed badge fits wholly inside the main sail with physical planar UVs", () => {
  const geometry = createStudioSailGeometry(T);
  const position = geometry.attributes.position,
    uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i++) {
    assert.ok(
      Math.abs(
        position.getX(i) -
          (mainSailBounds.left +
            uv.getX(i) * (mainSailBounds.right - mainSailBounds.left)),
      ) < 1e-5,
    );
    assert.ok(
      Math.abs(
        position.getY(i) -
          (mainSailBounds.bottom +
            uv.getY(i) * (mainSailBounds.top - mainSailBounds.bottom)),
      ) < 1e-5,
    );
  }
  // Check the complete circle against the actual tessellated fabric, rather
  // than just its bounding rectangle (which could hide clipping at the leech).
  const indices = geometry.index.array;
  for (let angle = 0; angle < Math.PI * 2; angle += 0.04) {
    const p = new T.Vector3(
      sailBadge.x + Math.cos(angle) * sailBadge.radius,
      sailBadge.y + Math.sin(angle) * sailBadge.radius,
      0,
    );
    let covered = false;
    for (let i = 0; i < indices.length; i += 3) {
      const points = [0, 1, 2].map(
        (j) =>
          new T.Vector3(
            position.getX(indices[i + j]),
            position.getY(indices[i + j]),
            0,
          ),
      );
      if (new T.Triangle(...points).containsPoint(p)) {
        covered = true;
        break;
      }
    }
    assert.ok(covered, "a badge edge falls outside the fabric");
  }
  assert.ok(geometry.attributes.normal.getZ(300) > 0);
  assert.equal(geometry.attributes.aFlex.getX(0), 0);
  geometry.dispose();
});

test("main sail draft stays forward while all four cloth edges stay pinned", () => {
  const geometry = createStudioSailGeometry(T);
  const { position, aFlex } = geometry.attributes;
  const bounds = mainSailBounds;
  const midHeight = (bounds.bottom + bounds.top) / 2;
  const row = Array.from({ length: position.count }, (_, i) => i).filter(
    (i) => Math.abs(position.getY(i) - midHeight) < 0.35,
  );
  const luff = row.reduce((a, b) =>
    position.getX(a) > position.getX(b) ? a : b,
  );
  const leech = row.reduce((a, b) =>
    position.getX(a) < position.getX(b) ? a : b,
  );
  const deepest = row.reduce((a, b) =>
    position.getZ(a) > position.getZ(b) ? a : b,
  );
  const chord =
    (position.getX(luff) - position.getX(deepest)) /
    (position.getX(luff) - position.getX(leech));
  assert.ok(chord > 0.25 && chord < 0.45);
  assert.ok(position.getZ(deepest) - position.getZ(luff) > 0.55);
  const hem = [luff, leech, 14, position.count - 15];
  for (const vertex of hem) assert.equal(aFlex.getX(vertex), 0);
  geometry.dispose();
});
