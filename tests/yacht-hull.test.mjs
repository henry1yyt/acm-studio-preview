import * as T from "../node_modules/three/build/three.module.js";
import { createYachtCabin, createYachtHull } from "../src/scene/yacht-hull.js";
import { test } from "node:test";
import assert from "node:assert/strict";

function vertex(attribute, index) {
  return new T.Vector3().fromBufferAttribute(attribute, index);
}

test("cambered deck joins the hull and both raked ends face outward", () => {
  const { hull, deck, stations } = createYachtHull(T);
  const hullPosition = hull.getAttribute("position");
  const deckPosition = deck.getAttribute("position");
  const deckNormal = deck.getAttribute("normal");
  const hullWidth = (hullPosition.count - 2) / stations.length;
  const deckWidth = deckPosition.count / stations.length;
  for (let row = 0; row < stations.length; row++) {
    const keelRow = row * hullWidth,
      deckRow = row * deckWidth;
    assert.ok(
      vertex(hullPosition, keelRow).distanceTo(
        vertex(deckPosition, deckRow + deckWidth - 1),
      ) < 1e-6,
    );
    assert.ok(
      vertex(hullPosition, keelRow + hullWidth - 1).distanceTo(
        vertex(deckPosition, deckRow),
      ) < 1e-6,
    );
    assert.ok(deckNormal.getY(deckRow) > 0.9);
  }

  const firstCap = (stations.length - 1) * (hullWidth - 1) * 6;
  for (const [start, direction] of [
    [firstCap, -1],
    [firstCap + hullWidth * 3, 1],
  ]) {
    const a = vertex(hullPosition, hull.index.getX(start));
    const b = vertex(hullPosition, hull.index.getX(start + 1));
    const c = vertex(hullPosition, hull.index.getX(start + 2));
    assert.ok(
      b.sub(a).cross(c.sub(a)).z * direction > 0,
      "cap faces away from the hull",
    );
  }
});

test("cockpit floor sits below the teak deck and closes before the transom", () => {
  const { deck, stations } = createYachtHull(T);
  const { position, color } = deck.attributes;
  const lanes = position.count / stations.length;
  const centerLane = Math.floor(lanes / 2);
  const centerAt = (row) => row * lanes + centerLane;
  const cockpit = stations.findIndex(([z]) => z > 3.3);
  const floor = centerAt(cockpit);
  const rim = floor + 3;
  assert.ok(position.getY(rim) - position.getY(floor) > 0.25);
  assert.ok(position.getY(floor) > 0.5);
  assert.ok(color.getX(floor) < 0.6);
  assert.equal(color.getX(rim), 1);

  for (const z of [2.5, 4.67]) {
    const row = stations.findIndex(([stationZ]) => stationZ >= z);
    assert.ok(position.getY(centerAt(row)) >= position.getY(row * lanes));
    assert.equal(color.getX(centerAt(row)), 1);
  }
  for (let vertex = 0; vertex < position.count; vertex++) {
    assert.ok(deck.attributes.normal.getY(vertex) > 0);
  }
});

test("coachroof and glazing share a continuous mesh with outward normals", () => {
  const cabin = createYachtCabin(T);
  const positions = cabin.getAttribute("position");
  assert.equal(cabin.groups.length, 2);
  const [paint, glass] = cabin.groups;
  assert.equal(paint.start + paint.count, glass.start);
  assert.equal(glass.start + glass.count, cabin.index.count);
  for (let i = glass.start; i < cabin.index.count; i += 3) {
    const a = vertex(positions, cabin.index.getX(i));
    const b = vertex(positions, cabin.index.getX(i + 1));
    const c = vertex(positions, cabin.index.getX(i + 2));
    const normal = b.sub(a).cross(c.sub(a));
    assert.ok(a.y > 1.1 && a.y < 1.5);
    assert.ok(normal.dot(new T.Vector3(a.x, 0, a.z - 1.5)) > 0);
  }
});
