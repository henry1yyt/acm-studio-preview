import * as T from "../node_modules/three/build/three.module.js";
import { createSternWake } from "../src/scene/wake.js";
import { sternZ } from "../src/scene/yacht-hull.js";
import { lightBoat } from "../src/scene/boat-light.js";
import { test } from "node:test";
import assert from "node:assert/strict";

test("boat shadow frustum includes the sail and cabin instead of the default five-unit box", () => {
  const previousDocument = globalThis.document;
  // Canvas painting and PMREM compilation need a GPU in production; the camera
  // projection itself is real Three math and can be checked independently.
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({
        createLinearGradient: () => ({ addColorStop() {} }),
        fillRect() {},
        beginPath() {},
        ellipse() {},
        fill() {},
      }),
    }),
  };
  try {
    const fakeT = {
      ...T,
      PMREMGenerator: class {
        fromCubemap() {
          return { texture: new T.Texture() };
        }
        dispose() {}
      },
    };
    const scene = new T.Scene(),
      renderer = { shadowMap: {} };
    lightBoat(fakeT, renderer, scene, false);
    const camera = scene.userData.sunLight.shadow.camera;
    for (const [x, y, z] of [
      [20, 25, -50],
      [-20, -20, -120],
    ]) {
      const projected = new T.Vector3(x, y, z).applyMatrix4(
        camera.projectionMatrix,
      );
      assert.ok(
        [projected.x, projected.y, projected.z].every(
          (v) => Number.isFinite(v) && Math.abs(v) <= 1,
        ),
      );
    }
    assert.equal(scene.userData.sunLight.shadow.mapSize.x, 1024);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});

test("stern wake stays in the travelled water through turns with bounded history", () => {
  const boat = new T.Group();
  boat.scale.setScalar(2.36);
  const wake = createSternWake(T);
  const voyage = { distance: 0, yaw: 0 };
  const samples = wake.path.slice();
  const travel = 5.6 / 30;
  for (let frame = 0; frame < 9000; frame++) {
    voyage.yaw = frame * 0.001;
    voyage.distance = frame * travel;
    boat.position.x -= Math.sin(voyage.yaw) * travel;
    boat.position.z -= Math.cos(voyage.yaw) * travel;
    boat.rotation.set(0.09 * Math.sin(frame * 0.06), voyage.yaw, 0, "YXZ");
    wake.update(boat, voyage);
    assert.ok(wake.sampleCount <= 46);
  }
  const stern = boat.localToWorld(new T.Vector3(0, 0, sternZ));
  assert.equal(wake.pose.x, stern.x);
  assert.equal(wake.pose.y, stern.z);
  wake.path.forEach((sample, i) => assert.equal(sample, samples[i]));
  assert.deepEqual(wake.path[0].toArray(), [0, 0, 0]);
  assert.ok(
    wake.path
      .slice(1)
      .every((sample) => sample.toArray().every(Number.isFinite)),
  );
  const tail = wake.path.at(-1);
  const distanceFromStraightHeading = Math.abs(
    tail.x * wake.pose.w - tail.y * wake.pose.z,
  );
  assert.ok(
    distanceFromStraightHeading > 5,
    "the far wake should retain the previous turn",
  );
});

test("a discontinuity or boat resize starts a new wake on the current stern", () => {
  const boat = new T.Group();
  const wake = createSternWake(T);
  const voyage = { distance: 0, yaw: 0 };
  wake.update(boat, voyage);
  assert.deepEqual(wake.path[1].toArray(), [0, 8, 8]);

  voyage.distance = 140;
  voyage.yaw = Math.PI / 2;
  boat.rotation.y = voyage.yaw;
  boat.position.set(24, 0, -27);
  wake.update(boat, voyage);
  assert.equal(wake.sampleCount, wake.path.length);
  assert.ok(Math.abs(wake.path.at(-1).x - 64) < 1e-6);
  assert.ok(Math.abs(wake.path.at(-1).y) < 1e-6);

  boat.scale.setScalar(1.3);
  wake.update(boat, voyage);
  assert.ok(Math.abs(wake.pose.x - (24 + sternZ * 1.3)) < 1e-6);
  assert.ok(Math.abs(wake.path.at(-1).x - 64) < 1e-6);
});
