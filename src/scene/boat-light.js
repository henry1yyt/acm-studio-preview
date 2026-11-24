// Local sky reflections; no HDR download or runtime third-party requests.
export function lightBoat(T, renderer, scene, compact) {
  const faces = Array.from({ length: 6 }, (_, face) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    const gradient = ctx.createLinearGradient(0, 0, 0, 128);
    gradient.addColorStop(0, face === 3 ? "#183c49" : "#80a9bc");
    gradient.addColorStop(0.39, "#cbdad9");
    gradient.addColorStop(0.49, "#b0c8ca");
    gradient.addColorStop(0.58, "#658995");
    gradient.addColorStop(1, "#183c49");
    ctx.fillStyle = face === 2 ? "#b7d0d5" : gradient;
    ctx.fillRect(0, 0, 128, 128);
    return canvas;
  });
  const cube = new T.CubeTexture(faces);
  cube.colorSpace = T.SRGBColorSpace;
  cube.needsUpdate = true;
  const pmrem = new T.PMREMGenerator(renderer);
  const target = pmrem.fromCubemap(cube);
  cube.dispose();
  pmrem.dispose();
  scene.environment = target.texture;
  scene.userData.environmentTarget = target;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const hemi = new T.HemisphereLight(0xfff9eb, 0x316d83, 1.4);
  const sun = new T.DirectionalLight(0xfff9db, 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(compact ? 512 : 1024);
  Object.assign(sun.shadow.camera, {
    left: -30,
    right: 30,
    top: 38,
    bottom: -26,
    near: 1,
    far: 180,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.04;
  scene.add(hemi, sun, sun.target);
  scene.userData.sunLight = sun;
  scene.userData.hemiLight = hemi;
}
