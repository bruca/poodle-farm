import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera.js";
import { Camera } from "@babylonjs/core/Cameras/camera.js";
import "@babylonjs/core/Culling/ray.js";
import { Engine } from "@babylonjs/core/Engines/engine.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { PointLight } from "@babylonjs/core/Lights/pointLight.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.pure.js";
import { CreateCapsule } from "@babylonjs/core/Meshes/Builders/capsuleBuilder.pure.js";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder.pure.js";
import { CreateDisc } from "@babylonjs/core/Meshes/Builders/discBuilder.pure.js";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder.pure.js";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder.pure.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Scene } from "@babylonjs/core/scene.js";
import { DOG_ROAM_REGION, createFarmNavigator } from "./navigation.mjs";

const COLORS = Object.freeze({
  sky: "#b9dce5",
  grass: "#688f50",
  grassDark: "#3f613b",
  soil: "#806047",
  soilDark: "#533d30",
  path: "#d8c49f",
  wood: "#9f6744",
  woodLight: "#c99567",
  red: "#e94f4a",
  blue: "#3b8fd1",
  navy: "#243653",
  cream: "#fff1cf",
  leaf: "#3f7546",
  leafLight: "#68925a",
  water: "#5599a9",
  blackFur: "#202328",
  grayFur: "#686d70",
  silverFur: "#c9c8c2",
  whiteFur: "#eee9df",
  corn: "#f5bf38",
  cornLight: "#ffe06a",
});
const DOG_SLEEP_AFTER_MS = 45_000;
const DOG_ANGRY_AFTER_MS = 90_000;

function makeMaterial(scene, name, color, options = {}) {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = Color3.FromHexString(color);
  material.specularColor = options.specular
    ? Color3.FromHexString(options.specular)
    : Color3.Black();
  if (options.specularPower !== undefined) {
    material.specularPower = options.specularPower;
  }
  if (options.roughness !== undefined) material.roughness = options.roughness;
  if (options.ambient) {
    material.ambientColor = Color3.FromHexString(options.ambient);
  }
  if (options.emissive) {
    material.emissiveColor = Color3.FromHexString(options.emissive);
  }
  if (options.alpha !== undefined) material.alpha = options.alpha;
  return material;
}

function createSeededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1_664_525 + 1_013_904_223) >>> 0;
    return value / 4_294_967_296;
  };
}

function createGrassTexture(scene) {
  const size = 384;
  const texture = new DynamicTexture(
    "natural-meadow-texture",
    { width: size, height: size },
    scene,
    true,
  );
  const context = texture.getContext();
  const random = createSeededRandom(7_513);
  context.fillStyle = COLORS.grass;
  context.fillRect(0, 0, size, size);

  const blades = ["#466b3f", "#557a45", "#789858", "#8aa466"];
  context.lineCap = "round";
  for (let index = 0; index < 1_350; index += 1) {
    const x = random() * size;
    const y = random() * size;
    const length = 2 + random() * 7;
    context.globalAlpha = 0.18 + random() * 0.3;
    context.strokeStyle = blades[Math.floor(random() * blades.length)];
    context.lineWidth = 0.65 + random() * 1.1;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + (random() - 0.5) * 3, y - length);
    context.stroke();
  }

  for (let index = 0; index < 90; index += 1) {
    context.globalAlpha = 0.08 + random() * 0.1;
    context.fillStyle = index % 2 ? "#d0bc75" : "#315c39";
    context.beginPath();
    context.arc(
      random() * size,
      random() * size,
      2 + random() * 8,
      0,
      Math.PI * 2,
    );
    context.fill();
  }

  context.globalAlpha = 1;
  texture.update(false);
  texture.uScale = 7;
  texture.vScale = 5;
  return texture;
}

function prepareMesh(mesh, material, position, scaling) {
  mesh.material = material;
  mesh.position.copyFrom(position);
  if (scaling) mesh.scaling.copyFrom(scaling);
  mesh.isPickable = false;
  return mesh;
}

function createBox(scene, name, size, position, material) {
  return prepareMesh(
    CreateBox(name, { width: size.x, height: size.y, depth: size.z }, scene),
    material,
    position,
  );
}

function createBlobShadow(scene, parent, size, material) {
  const shadow = prepareMesh(
    CreateDisc(
      nameFor(parent, "shadow"),
      { radius: 0.5, tessellation: 20 },
      scene,
    ),
    material,
    new Vector3(0, 0.075, 0),
    new Vector3(size.x, size.z, 1),
  );
  shadow.rotation.x = Math.PI / 2;
  shadow.parent = parent;
  return shadow;
}

function nameFor(node, suffix) {
  return `${node.name}-${suffix}`;
}

function tagActor(mesh, actor) {
  mesh.isPickable = true;
  mesh.metadata = { actor };
  return mesh;
}

function createFenceLine(scene, start, end, materials) {
  const direction = end.subtract(start);
  const length = direction.length();
  const center = start.add(end).scale(0.5);
  const angle = Math.atan2(direction.x, direction.z);

  for (const height of [0.42, 0.82]) {
    const rail = createBox(
      scene,
      "fence-rail",
      new Vector3(0.1, 0.1, length),
      new Vector3(center.x, height, center.z),
      materials.woodLight,
    );
    rail.rotation.y = angle;
  }

  const postCount = Math.max(1, Math.ceil(length / 1.25));
  for (let index = 0; index <= postCount; index += 1) {
    const progress = index / postCount;
    const position = Vector3.Lerp(start, end, progress);
    createBox(
      scene,
      "fence-post",
      new Vector3(0.2, 1.08, 0.2),
      new Vector3(position.x, 0.54, position.z),
      materials.wood,
    );
  }
}

function createTree(scene, position, scale, materials) {
  const root = new TransformNode("fruit-tree", scene);
  root.position.set(position.x, 0, position.z);
  root.scaling.setAll(scale * 0.86);

  const trunk = prepareMesh(
    CreateCylinder(
      "tree-trunk",
      {
        height: 2.15,
        diameterTop: 0.34,
        diameterBottom: 0.58,
        tessellation: 8,
      },
      scene,
    ),
    materials.trunk,
    new Vector3(0, 1.08, 0),
  );
  trunk.parent = root;

  for (const [index, x, y, z, size] of [
    [0, 0, 2.35, 0, 1.65],
    [1, -0.72, 2.45, 0.12, 1.35],
    [2, 0.67, 2.5, -0.1, 1.3],
    [3, -0.18, 3.05, 0.08, 1.4],
    [4, 0.15, 2.4, 0.62, 1.15],
  ]) {
    const crown = prepareMesh(
      CreateSphere(
        `tree-crown-${index}`,
        { diameter: size, segments: 6 },
        scene,
      ),
      index % 2 === 0 ? materials.leafLight : materials.leaf,
      new Vector3(x, y, z),
      new Vector3(1, 0.9, 1),
    );
    crown.rotation.y = position.x + index * 0.7;
    crown.parent = root;
  }

  for (const [x, y, z] of [
    [-0.48, 2.6, 0.72],
    [0.58, 2.75, 0.45],
    [0.1, 3.28, 0.4],
  ]) {
    const fruit = prepareMesh(
      CreateSphere("tree-apple", { diameter: 0.22, segments: 6 }, scene),
      materials.red,
      new Vector3(x, y, z),
    );
    fruit.parent = root;
  }
  return root;
}

function addRoofShingleRows(scene, roof, materials, name) {
  for (let index = 0; index < 7; index += 1) {
    const row = createBox(
      scene,
      `${name}-shingle-row-${index}`,
      new Vector3(0.055, 0.045, 4.58),
      new Vector3(-1.08 + index * 0.36, 0.13, 0),
      index % 2 ? materials.roofClay : materials.roofDark,
    );
    row.parent = roof;
  }
}

function createFarmhouseWindow(scene, z, materials) {
  createBox(
    scene,
    "farmhouse-window-trim",
    new Vector3(0.16, 1.18, 1.18),
    new Vector3(-6.28, 1.62, z),
    materials.trim,
  );
  createBox(
    scene,
    "farmhouse-window-glass",
    new Vector3(0.13, 0.89, 0.89),
    new Vector3(-6.17, 1.62, z),
    materials.windowGlow,
  );
  createBox(
    scene,
    "farmhouse-window-vertical",
    new Vector3(0.08, 0.91, 0.065),
    new Vector3(-6.08, 1.62, z),
    materials.trim,
  );
  createBox(
    scene,
    "farmhouse-window-horizontal",
    new Vector3(0.08, 0.065, 0.91),
    new Vector3(-6.08, 1.62, z),
    materials.trim,
  );
  for (const offset of [-0.65, 0.65]) {
    createBox(
      scene,
      "farmhouse-shutter",
      new Vector3(0.16, 1.02, 0.28),
      new Vector3(-6.18, 1.62, z + offset),
      materials.shutter,
    );
  }
  createBox(
    scene,
    "farmhouse-flower-box",
    new Vector3(0.32, 0.22, 1.04),
    new Vector3(-6.02, 1.05, z),
    materials.porchWood,
  );
  for (const [index, offset] of [-0.32, 0, 0.32].entries()) {
    prepareMesh(
      CreateSphere(
        `farmhouse-window-flower-${index}`,
        { diameter: 0.18, segments: 6 },
        scene,
      ),
      index % 2 ? materials.cream : materials.red,
      new Vector3(-5.98, 1.22, z + offset),
    );
  }
}

function createFarmhouse(scene, materials) {
  createBox(
    scene,
    "farmhouse-stone-foundation",
    new Vector3(3.78, 0.52, 4.34),
    new Vector3(-8.25, 0.26, 5),
    materials.stoneDark,
  );
  createBox(
    scene,
    "farmhouse-walls",
    new Vector3(3.6, 2.55, 4.2),
    new Vector3(-8.25, 1.62, 5),
    materials.farmWall,
  );

  for (let index = 0; index < 10; index += 1) {
    createBox(
      scene,
      `farmhouse-clapboard-${index}`,
      new Vector3(0.07, 0.035, 4.08),
      new Vector3(-6.41, 0.55 + index * 0.24, 5),
      index % 2 ? materials.farmWall : materials.farmWallShadow,
    );
  }

  for (let index = 0; index < 9; index += 1) {
    createBox(
      scene,
      `farmhouse-foundation-stone-${index}`,
      new Vector3(0.18, 0.3, 0.4),
      new Vector3(-6.35, 0.2, 3.25 + index * 0.43),
      index % 2 ? materials.stone : materials.stoneLight,
    );
  }

  const leftRoof = createBox(
    scene,
    "farmhouse-roof-left",
    new Vector3(2.75, 0.24, 4.72),
    new Vector3(-9.08, 3.18, 5),
    materials.roofClay,
  );
  leftRoof.rotation.z = -0.55;
  addRoofShingleRows(scene, leftRoof, materials, "left-roof");
  const rightRoof = createBox(
    scene,
    "farmhouse-roof-right",
    new Vector3(2.75, 0.24, 4.72),
    new Vector3(-7.42, 3.18, 5),
    materials.roofClay,
  );
  rightRoof.rotation.z = 0.55;
  addRoofShingleRows(scene, rightRoof, materials, "right-roof");
  const ridge = prepareMesh(
    CreateCylinder(
      "farmhouse-roof-ridge",
      { height: 4.78, diameter: 0.2, tessellation: 8 },
      scene,
    ),
    materials.roofDark,
    new Vector3(-8.25, 3.86, 5),
  );
  ridge.rotation.x = Math.PI / 2;

  createBox(
    scene,
    "farmhouse-porch-floor",
    new Vector3(1.55, 0.2, 2.75),
    new Vector3(-5.95, 0.14, 5),
    materials.porchWood,
  );
  for (let index = 0; index < 7; index += 1) {
    createBox(
      scene,
      `farmhouse-porch-board-${index}`,
      new Vector3(1.5, 0.035, 0.045),
      new Vector3(-5.95, 0.255, 3.78 + index * 0.4),
      materials.woodLight,
    );
  }
  for (const x of [-5.1, -4.82]) {
    createBox(
      scene,
      "farmhouse-step",
      new Vector3(0.4, x === -5.1 ? 0.18 : 0.1, 1.15),
      new Vector3(x, x === -5.1 ? 0.09 : 0.05, 5),
      materials.porchWood,
    );
  }
  for (const z of [3.82, 6.18]) {
    createBox(
      scene,
      "farmhouse-porch-post",
      new Vector3(0.13, 2.05, 0.13),
      new Vector3(-5.48, 1.18, z),
      materials.trim,
    );
  }
  const porchRoof = createBox(
    scene,
    "farmhouse-porch-roof",
    new Vector3(1.7, 0.14, 2.8),
    new Vector3(-5.92, 2.35, 5),
    materials.roofDark,
  );
  porchRoof.rotation.z = -0.14;

  createBox(
    scene,
    "farmhouse-door-trim",
    new Vector3(0.16, 1.95, 1.08),
    new Vector3(-6.27, 1.18, 5),
    materials.trim,
  );
  createBox(
    scene,
    "farmhouse-door",
    new Vector3(0.13, 1.7, 0.82),
    new Vector3(-6.14, 1.1, 5),
    materials.shutter,
  );
  for (const y of [0.72, 1.36]) {
    createBox(
      scene,
      "farmhouse-door-panel",
      new Vector3(0.07, 0.42, 0.58),
      new Vector3(-6.06, y, 5),
      materials.shutterDark,
    );
  }
  prepareMesh(
    CreateSphere("farmhouse-door-knob", { diameter: 0.12, segments: 8 }, scene),
    materials.brass,
    new Vector3(-5.98, 1.1, 4.7),
  );

  createFarmhouseWindow(scene, 3.45, materials);
  createFarmhouseWindow(scene, 6.55, materials);

  createBox(
    scene,
    "farmhouse-chimney",
    new Vector3(0.58, 1.45, 0.68),
    new Vector3(-8.65, 3.64, 6.15),
    materials.brick,
  );
  for (const y of [3.15, 3.52, 3.89, 4.22]) {
    createBox(
      scene,
      "farmhouse-chimney-course",
      new Vector3(0.63, 0.055, 0.73),
      new Vector3(-8.65, y, 6.15),
      materials.brickDark,
    );
  }

  const lantern = prepareMesh(
    CreateSphere(
      "farmhouse-porch-lantern",
      { diameter: 0.22, segments: 8 },
      scene,
    ),
    materials.lanternGlow,
    new Vector3(-5.93, 1.82, 4.3),
    new Vector3(0.72, 1.15, 0.72),
  );
  const porchLight = new PointLight(
    "farmhouse-warm-porch-light",
    lantern.position.clone(),
    scene,
  );
  porchLight.diffuse = Color3.FromHexString("#ffd49a");
  porchLight.intensity = 0.34;
  porchLight.range = 4.8;
}

function createMarket(scene, materials) {
  const root = new TransformNode("storybook-puppy-market", scene);
  root.position.set(-3.85, 0, 6);

  const counter = createBox(
    scene,
    "market-counter",
    new Vector3(2.5, 0.9, 1.45),
    new Vector3(0, 0.5, 0),
    materials.marketWood,
  );
  counter.parent = root;
  const counterTop = createBox(
    scene,
    "market-counter-top",
    new Vector3(2.72, 0.18, 1.65),
    new Vector3(0, 1.02, 0),
    materials.porchWood,
  );
  counterTop.parent = root;

  for (let index = 0; index < 6; index += 1) {
    const plank = createBox(
      scene,
      `market-counter-plank-${index}`,
      new Vector3(0.36, 0.72, 0.06),
      new Vector3(-1.02 + index * 0.41, 0.54, -0.76),
      index % 2 ? materials.marketWood : materials.wood,
    );
    plank.parent = root;
  }

  for (const x of [-1.12, 1.12]) {
    const post = createBox(
      scene,
      "market-post",
      new Vector3(0.16, 2.15, 0.16),
      new Vector3(x, 1.18, 0.48),
      materials.porchWood,
    );
    post.parent = root;
  }

  const canopy = new TransformNode("market-canopy", scene);
  canopy.position.set(0, 2.28, 0);
  canopy.rotation.z = 0.03;
  canopy.parent = root;
  const canopyRoof = createBox(
    scene,
    "market-canvas-roof",
    new Vector3(2.85, 0.18, 1.92),
    Vector3.Zero(),
    materials.marketCanvas,
  );
  canopyRoof.parent = canopy;
  for (const [index, x] of [-1.1, -0.55, 0, 0.55, 1.1].entries()) {
    const stripe = createBox(
      scene,
      "market-canvas-stripe",
      new Vector3(0.36, 0.055, 1.94),
      new Vector3(x, 0.12, 0),
      index % 2 ? materials.marketCanvas : materials.roofClay,
    );
    stripe.parent = canopy;
  }
  for (let index = 0; index < 6; index += 1) {
    const valance = createBox(
      scene,
      "market-scalloped-valance",
      new Vector3(0.42, 0.28, 0.08),
      new Vector3(-1.05 + index * 0.42, -0.2, -0.96),
      index % 2 ? materials.marketCanvas : materials.roofClay,
    );
    valance.parent = canopy;
  }

  const sign = createBox(
    scene,
    "market-sign",
    new Vector3(1.3, 0.52, 0.1),
    new Vector3(0, 1.68, -0.82),
    materials.trim,
  );
  sign.parent = root;
  const pawPad = prepareMesh(
    CreateSphere("market-sign-paw-pad", { diameter: 0.24, segments: 7 }, scene),
    materials.roofClay,
    new Vector3(0, 1.68, -0.9),
    new Vector3(1.2, 0.85, 0.4),
  );
  pawPad.parent = root;
  for (const x of [-0.2, -0.07, 0.07, 0.2]) {
    const toe = prepareMesh(
      CreateSphere(
        "market-sign-paw-toe",
        { diameter: 0.1, segments: 6 },
        scene,
      ),
      materials.roofClay,
      new Vector3(x, 1.88 - Math.abs(x) * 0.35, -0.91),
      new Vector3(0.8, 1.05, 0.4),
    );
    toe.parent = root;
  }

  for (const [index, x, material] of [
    [0, -0.72, materials.red],
    [1, -0.22, materials.gold],
    [2, 0.28, materials.leafLight],
    [3, 0.75, materials.red],
  ]) {
    const produce = prepareMesh(
      CreateSphere(
        `market-produce-${index}`,
        { diameter: 0.3, segments: 7 },
        scene,
      ),
      material,
      new Vector3(x, 1.2, -0.26),
    );
    produce.parent = root;
  }
  for (const x of [-0.65, 0.65]) {
    const crate = createBox(
      scene,
      "market-produce-crate",
      new Vector3(0.78, 0.36, 0.64),
      new Vector3(x, 0.24, -0.88),
      materials.porchWood,
    );
    crate.parent = root;
  }
  return canopy;
}

function createFeedMill(scene, materials) {
  const root = new TransformNode("storybook-feed-mill", scene);
  root.position.set(0.05, 0, 6);
  const foundation = createBox(
    scene,
    "feed-mill-foundation",
    new Vector3(2.5, 0.38, 2.05),
    new Vector3(0, 0.19, 0),
    materials.stoneDark,
  );
  foundation.parent = root;
  const millBody = createBox(
    scene,
    "feed-mill-body",
    new Vector3(2.3, 1.48, 1.9),
    new Vector3(0, 1, 0),
    materials.millWood,
  );
  millBody.parent = root;
  for (let index = 0; index < 6; index += 1) {
    const siding = createBox(
      scene,
      `feed-mill-siding-${index}`,
      new Vector3(2.18, 0.045, 0.07),
      new Vector3(0, 0.48 + index * 0.24, -0.98),
      index % 2 ? materials.millWood : materials.marketWood,
    );
    siding.parent = root;
  }
  for (const x of [-0.96, 0.96]) {
    const brace = createBox(
      scene,
      "feed-mill-frame-post",
      new Vector3(0.13, 1.55, 0.13),
      new Vector3(x, 1.02, -1.03),
      materials.porchWood,
    );
    brace.parent = root;
  }
  const roofLeft = createBox(
    scene,
    "feed-mill-roof-left",
    new Vector3(1.72, 0.18, 2.18),
    new Vector3(-0.52, 1.98, 0),
    materials.roofDark,
  );
  roofLeft.rotation.z = -0.48;
  roofLeft.parent = root;
  const roofRight = createBox(
    scene,
    "feed-mill-roof-right",
    new Vector3(1.72, 0.18, 2.18),
    new Vector3(0.52, 1.98, 0),
    materials.roofClay,
  );
  roofRight.rotation.z = 0.48;
  roofRight.parent = root;

  const hopper = prepareMesh(
    CreateCylinder(
      "feed-hopper",
      {
        height: 1.08,
        diameterTop: 0.72,
        diameterBottom: 1.12,
        tessellation: 10,
      },
      scene,
    ),
    materials.metal,
    new Vector3(0, 2.62, 0.18),
  );
  hopper.parent = root;
  const hopperRim = prepareMesh(
    CreateTorus(
      "feed-hopper-rim",
      { diameter: 0.74, thickness: 0.08, tessellation: 14 },
      scene,
    ),
    materials.metalDark,
    new Vector3(0, 3.16, 0.18),
  );
  hopperRim.parent = root;

  const mixer = new TransformNode("feed-mill-wheel", scene);
  mixer.position.set(0, 1.04, -1.08);
  mixer.parent = root;
  const wheel = prepareMesh(
    CreateTorus(
      "feed-mill-wheel-rim",
      { diameter: 0.82, thickness: 0.1, tessellation: 16 },
      scene,
    ),
    materials.metalDark,
    Vector3.Zero(),
  );
  wheel.rotation.x = Math.PI / 2;
  wheel.parent = mixer;
  for (const angle of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    const spoke = createBox(
      scene,
      "feed-mill-wheel-spoke",
      new Vector3(0.07, 0.67, 0.06),
      Vector3.Zero(),
      materials.brass,
    );
    spoke.rotation.z = angle;
    spoke.parent = mixer;
  }
  const hub = prepareMesh(
    CreateCylinder(
      "feed-mill-wheel-hub",
      { height: 0.18, diameter: 0.22, tessellation: 10 },
      scene,
    ),
    materials.brass,
    Vector3.Zero(),
  );
  hub.rotation.x = Math.PI / 2;
  hub.parent = mixer;

  const chute = createBox(
    scene,
    "mill-chute",
    new Vector3(0.5, 0.38, 1.18),
    new Vector3(0.58, 0.7, -1.25),
    materials.metal,
  );
  chute.rotation.x = -0.3;
  chute.parent = root;
  const panel = createBox(
    scene,
    "mill-panel",
    new Vector3(0.62, 0.5, 0.11),
    new Vector3(-0.66, 0.7, -1.04),
    materials.metalDark,
  );
  panel.parent = root;
  for (const [x, material] of [
    [-0.77, materials.red],
    [-0.56, materials.lanternGlow],
  ]) {
    const light = prepareMesh(
      CreateSphere("mill-panel-light", { diameter: 0.13, segments: 7 }, scene),
      material,
      new Vector3(x, 0.75, -1.13),
      new Vector3(1, 1, 0.6),
    );
    light.parent = root;
  }
  for (const [index, x] of [-0.72, 0, 0.72].entries()) {
    const sack = prepareMesh(
      CreateCapsule(
        `feed-sack-${index}`,
        { height: 0.68, radius: 0.25, tessellation: 8 },
        scene,
      ),
      materials.sack,
      new Vector3(x, 0.4, 1.12 + (index % 2) * 0.12),
      new Vector3(1, 0.9, 0.72),
    );
    sack.rotation.z = (index - 1) * 0.08;
    sack.parent = root;
  }
  return { hopper, mixer, root };
}

function createCornPlant(scene, position, materials, plotId) {
  const root = new TransformNode("corn-plant", scene);
  root.position.copyFrom(position);

  const stalk = prepareMesh(
    CreateCylinder(
      "corn-stalk",
      { height: 0.9, diameterTop: 0.08, diameterBottom: 0.13, tessellation: 7 },
      scene,
    ),
    materials.leaf,
    new Vector3(0, 0.45, 0),
  );
  stalk.parent = root;

  for (const [height, rotation, tilt] of [
    [0.24, 0, 0.95],
    [0.4, Math.PI, -0.88],
    [0.58, Math.PI / 2, 0.76],
    [0.72, -Math.PI / 2, -0.62],
  ]) {
    const leaf = prepareMesh(
      CreateCylinder(
        "corn-leaf",
        {
          height: 0.58,
          diameterTop: 0,
          diameterBottom: 0.16,
          tessellation: 5,
        },
        scene,
      ),
      height > 0.5 ? materials.leafLight : materials.leaf,
      new Vector3(0, height, 0),
    );
    leaf.rotation.y = rotation;
    leaf.rotation.z = tilt;
    leaf.parent = root;
  }

  const cob = prepareMesh(
    CreateCapsule(
      "corn-cob",
      { height: 0.46, radius: 0.12, tessellation: 7 },
      scene,
    ),
    materials.corn,
    new Vector3(0.12, 0.64, 0.06),
    new Vector3(0.9, 1, 0.9),
  );
  cob.rotation.z = -0.24;
  cob.parent = root;
  const hitTarget = prepareMesh(
    CreateCylinder(
      "corn-hit-target",
      { height: 1.5, diameter: 1.18, tessellation: 10 },
      scene,
    ),
    materials.leaf,
    new Vector3(0, 0.68, 0),
  );
  hitTarget.visibility = 0.001;
  hitTarget.parent = root;
  root.metadata = {
    plantedY: position.y,
    plantedAt: null,
    plotId,
    readyAt: null,
    status: "ready",
  };
  for (const mesh of root.getChildMeshes()) {
    mesh.isPickable = true;
    mesh.metadata = { actor: "crop", plotId };
  }
  return root;
}

function createGarden(scene, materials) {
  const gardenGround = createBox(
    scene,
    "garden-ground",
    new Vector3(7, 0.08, 10),
    new Vector3(7.2, 0.06, 0),
    materials.soilDark,
  );
  gardenGround.isPickable = false;

  const cropPlants = [];
  for (const x of [5.55, 7.55, 9.55]) {
    createBox(
      scene,
      "crop-bed",
      new Vector3(1.05, 0.18, 8.4),
      new Vector3(x, 0.18, 0),
      materials.soil,
    );
    for (let z = -3.4; z <= 3.4; z += 1.35) {
      const plotId = `plot-${cropPlants.length + 1}`;
      cropPlants.push(
        createCornPlant(scene, new Vector3(x, 0.28, z), materials, plotId),
      );
    }
  }

  createFenceLine(
    scene,
    new Vector3(3.9, 0, -5.3),
    new Vector3(3.9, 0, -1.1),
    materials,
  );
  createFenceLine(
    scene,
    new Vector3(3.9, 0, 1.1),
    new Vector3(3.9, 0, 5.3),
    materials,
  );
  createFenceLine(
    scene,
    new Vector3(3.9, 0, -5.3),
    new Vector3(10.5, 0, -5.3),
    materials,
  );
  createFenceLine(
    scene,
    new Vector3(3.9, 0, 5.3),
    new Vector3(10.5, 0, 5.3),
    materials,
  );
  createFenceLine(
    scene,
    new Vector3(10.5, 0, -5.3),
    new Vector3(10.5, 0, 5.3),
    materials,
  );

  const leftGate = createBox(
    scene,
    "gate-left",
    new Vector3(0.18, 1.15, 0.18),
    new Vector3(3.9, 0.58, -1.1),
    materials.woodLight,
  );
  const rightGate = createBox(
    scene,
    "gate-right",
    new Vector3(0.18, 1.15, 0.18),
    new Vector3(3.9, 0.58, 1.1),
    materials.woodLight,
  );
  leftGate.rotation.y = rightGate.rotation.y = Math.PI / 2;
  return cropPlants;
}

function createGrassTuft(scene, position, scale, materials, index) {
  const root = new TransformNode(`meadow-grass-tuft-${index}`, scene);
  root.position.set(position.x, -0.04, position.z);
  root.rotation.y = (index * 1.37) % (Math.PI * 2);

  for (let bladeIndex = 0; bladeIndex < 3; bladeIndex += 1) {
    const height = (0.28 + bladeIndex * 0.055) * scale;
    const blade = prepareMesh(
      CreateCylinder(
        `meadow-grass-blade-${index}-${bladeIndex}`,
        {
          height,
          diameterTop: 0.008,
          diameterBottom: 0.07 * scale,
          tessellation: 3,
        },
        scene,
      ),
      bladeIndex === 1 ? materials.grassLight : materials.grassDark,
      new Vector3((bladeIndex - 1) * 0.08 * scale, height / 2, 0),
    );
    blade.rotation.z = (bladeIndex - 1) * 0.16;
    blade.rotation.x = bladeIndex === 1 ? -0.08 : 0.06;
    blade.parent = root;
  }
  return root;
}

function createMeadowDetails(scene, materials) {
  const tufts = [
    [-11, -7, 1.05],
    [-9.6, -7.8, 0.86],
    [-7.6, -7.75, 1.12],
    [-3, -7.8, 0.9],
    [-0.8, -8, 1.15],
    [3.4, -7.7, 0.82],
    [5.7, -7.65, 1],
    [8.2, -7.5, 1.18],
    [10.9, -6.3, 0.9],
    [11, -4, 1.08],
    [11, -1.5, 0.84],
    [11, 2, 1.14],
    [11, 4.7, 0.92],
    [8.7, 7.8, 1.05],
    [6.4, 7.75, 0.86],
    [4.1, 7.8, 1.14],
    [1.5, 7.75, 0.92],
    [-1.1, 7.8, 1.08],
    [-4.2, 7.7, 0.82],
    [-6.6, 7.65, 1.16],
    [-9.8, 7.5, 0.96],
    [-11, 5, 1.08],
    [-11, 2.1, 0.86],
    [-11, -2.1, 1.12],
  ];
  tufts.forEach(([x, z, scale], index) => {
    createGrassTuft(scene, { x, z }, scale, materials, index);
  });
  return tufts.length;
}

function createFarmEnvironment(scene, materials) {
  const ground = createBox(
    scene,
    "walkable-ground",
    new Vector3(24, 0.2, 18),
    new Vector3(0, -0.14, 0),
    materials.grass,
  );
  ground.isPickable = true;
  ground.metadata = { walkable: true };
  const grassTuftCount = createMeadowDetails(scene, materials);

  createBox(
    scene,
    "farmyard",
    new Vector3(10.5, 0.07, 11.5),
    new Vector3(-0.65, 0.015, 0),
    materials.path,
  );
  createBox(
    scene,
    "garden-path",
    new Vector3(0.82, 0.045, 9.35),
    new Vector3(6.55, 0.132, 0),
    materials.path,
  );
  createBox(
    scene,
    "garden-path-two",
    new Vector3(0.82, 0.045, 9.35),
    new Vector3(8.55, 0.132, 0),
    materials.path,
  );

  createFarmhouse(scene, materials);
  const marketAwning = createMarket(scene, materials);
  const feedMill = createFeedMill(scene, materials);
  const cropPlants = createGarden(scene, materials);

  const pond = prepareMesh(
    CreateCylinder(
      "pond",
      { height: 0.05, diameter: 3, tessellation: 24 },
      scene,
    ),
    materials.water,
    new Vector3(-8.35, 0.06, -5),
    new Vector3(1.2, 1, 0.82),
  );
  pond.rotation.y = 0.2;

  const pondRim = prepareMesh(
    CreateTorus(
      "pond-stone-rim",
      { diameter: 3.08, thickness: 0.16, tessellation: 24 },
      scene,
    ),
    materials.stone,
    new Vector3(-8.35, 0.08, -5),
    new Vector3(1.2, 1, 0.82),
  );
  pondRim.rotation.x = Math.PI / 2;
  pondRim.rotation.z = 0.2;

  for (let index = 0; index < 7; index += 1) {
    const stone = prepareMesh(
      CreateCylinder(
        "path-stone",
        { height: 0.08, diameter: 0.72, tessellation: 8 },
        scene,
      ),
      index % 2 ? materials.stone : materials.stoneLight,
      new Vector3(-5.9 + index * 0.82, 0.105, 1.35 - index * 0.08),
      new Vector3(1, 1, 0.7),
    );
    stone.rotation.y = index * 0.47;
  }

  for (const tree of [
    { x: -10.1, z: -0.8, scale: 1 },
    { x: -5.7, z: -6.6, scale: 0.9 },
    { x: 1.5, z: -6.8, scale: 0.82 },
    { x: 10.3, z: 7, scale: 0.8 },
  ]) {
    createTree(scene, tree, tree.scale, materials);
  }

  for (const position of [
    [-5.5, -3.6],
    [-4.9, -3.9],
    [-5.2, -4.4],
    [2.4, 3.6],
    [2.8, 3.15],
  ]) {
    const flower = prepareMesh(
      CreateSphere("flower", { diameter: 0.26, segments: 5 }, scene),
      position[0] > 0 ? materials.red : materials.gold,
      new Vector3(position[0], 0.28, position[1]),
    );
    prepareMesh(
      CreateCylinder(
        "flower-stem",
        { height: 0.45, diameter: 0.06, tessellation: 5 },
        scene,
      ),
      materials.leaf,
      new Vector3(position[0], 0.13, position[1]),
    );
    flower.rotation.y = position[1];
  }

  return { cropPlants, feedMill, grassTuftCount, ground, marketAwning };
}

function createFarmer(scene, materials, shadowMaterial) {
  const root = new TransformNode("farmer", scene);
  root.position.set(0, 0, 1.5);
  root.scaling.setAll(0.8);
  createBlobShadow(scene, root, { x: 1.05, z: 0.62 }, shadowMaterial);

  const visual = new TransformNode("farmer-visual", scene);
  visual.parent = root;
  const body = tagActor(
    prepareMesh(
      CreateCapsule(
        "farmer-body",
        { height: 1.35, radius: 0.42, tessellation: 8 },
        scene,
      ),
      materials.blue,
      new Vector3(0, 1.05, 0),
    ),
    "player",
  );
  body.parent = visual;
  const overallBib = tagActor(
    createBox(
      scene,
      "farmer-overall-bib",
      new Vector3(0.58, 0.72, 0.12),
      new Vector3(0, 1.15, 0.39),
      materials.denimLight,
    ),
    "player",
  );
  overallBib.parent = visual;
  const head = tagActor(
    prepareMesh(
      CreateSphere("farmer-head", { diameter: 0.78, segments: 8 }, scene),
      materials.skin,
      new Vector3(0, 1.95, 0.04),
    ),
    "player",
  );
  head.parent = visual;
  const hair = tagActor(
    prepareMesh(
      CreateSphere("farmer-hair", { diameter: 0.83, segments: 7 }, scene),
      materials.navy,
      new Vector3(0, 2.06, -0.08),
      new Vector3(1, 0.65, 1),
    ),
    "player",
  );
  hair.parent = visual;
  const hat = tagActor(
    prepareMesh(
      CreateCylinder(
        "farmer-hat",
        { height: 0.34, diameter: 0.9, tessellation: 12 },
        scene,
      ),
      materials.red,
      new Vector3(0, 2.31, 0),
    ),
    "player",
  );
  hat.parent = visual;
  const brim = tagActor(
    prepareMesh(
      CreateCylinder(
        "farmer-hat-brim",
        { height: 0.1, diameter: 1.05, tessellation: 12 },
        scene,
      ),
      materials.red,
      new Vector3(0, 2.17, 0.18),
    ),
    "player",
  );
  brim.parent = visual;

  const neckerchief = tagActor(
    prepareMesh(
      CreateTorus(
        "farmer-neckerchief",
        { diameter: 0.54, thickness: 0.09, tessellation: 12 },
        scene,
      ),
      materials.corn,
      new Vector3(0, 1.66, 0.02),
    ),
    "player",
  );
  neckerchief.rotation.x = Math.PI / 2;
  neckerchief.parent = visual;

  const limbs = [];
  for (const [name, x, z, material, y, length] of [
    ["left-arm", -0.48, 0, materials.cream, 1.35, 0.9],
    ["right-arm", 0.48, 0, materials.cream, 1.35, 0.9],
    ["left-leg", -0.22, 0, materials.navy, 0.55, 0.95],
    ["right-leg", 0.22, 0, materials.navy, 0.55, 0.95],
  ]) {
    const joint = new TransformNode(nameFor(root, name), scene);
    joint.parent = visual;
    joint.position.set(x, y, z);
    const limb = tagActor(
      prepareMesh(
        CreateCapsule(
          name,
          { height: length, radius: 0.13, tessellation: 7 },
          scene,
        ),
        material,
        new Vector3(0, -length * 0.42, 0),
      ),
      "player",
    );
    limb.parent = joint;
    limbs.push(joint);
  }

  for (const [x, z] of [
    [-0.22, 0.08],
    [0.22, 0.08],
  ]) {
    const boot = tagActor(
      prepareMesh(
        CreateCapsule(
          "farmer-boot",
          { height: 0.42, radius: 0.16, tessellation: 7 },
          scene,
        ),
        materials.boot,
        new Vector3(x, 0.1, z),
      ),
      "player",
    );
    boot.rotation.x = Math.PI / 2;
    boot.parent = visual;
  }

  const basket = new TransformNode("farmer-corn-basket", scene);
  basket.parent = visual;
  basket.position.set(0, 1.23, -0.48);
  const basketBody = createBox(
    scene,
    "basket-body",
    new Vector3(0.76, 0.65, 0.42),
    Vector3.Zero(),
    materials.basket,
  );
  basketBody.parent = basket;
  for (const y of [-0.24, 0, 0.24]) {
    const weave = createBox(
      scene,
      "basket-weave",
      new Vector3(0.8, 0.05, 0.45),
      new Vector3(0, y, -0.02),
      materials.woodLight,
    );
    weave.parent = basket;
  }
  const cornLoad = [];
  for (let index = 0; index < 5; index += 1) {
    const corn = prepareMesh(
      CreateCapsule(
        "carried-corn",
        { height: 0.52, radius: 0.1, tessellation: 7 },
        scene,
      ),
      index % 2 ? materials.cornLight : materials.corn,
      new Vector3(
        -0.26 + (index % 3) * 0.26,
        0.37 + Math.floor(index / 3) * 0.2,
        0,
      ),
    );
    corn.rotation.z = -0.2 + index * 0.12;
    corn.parent = basket;
    corn.setEnabled(false);
    cornLoad.push(corn);
  }

  let carriedCorn = 0;

  return {
    root,
    get carriedCorn() {
      return carriedCorn;
    },
    setCornLoad(count) {
      carriedCorn = Math.max(0, Math.min(cornLoad.length, count));
      cornLoad.forEach((corn, index) => corn.setEnabled(index < carriedCorn));
    },
    basketWorldPosition() {
      return basket.getAbsolutePosition().add(new Vector3(0, 0.45, 0));
    },
    update(time, moving, reducedMotion) {
      const pace = moving ? 9 : 2.2;
      const amount = reducedMotion ? 0 : moving ? 0.62 : 0.04;
      visual.position.y = reducedMotion
        ? 0
        : Math.sin(time * pace) * (moving ? 0.035 : 0.018);
      limbs.forEach((limb, index) => {
        const phase = index % 2 === 0 ? 0 : Math.PI;
        limb.rotation.x = Math.sin(time * pace + phase) * amount;
      });
    },
  };
}

function createPoodle(scene, materials, shadowMaterial, animal, position) {
  const root = new TransformNode(`poodle-${animal.id}`, scene);
  root.position.set(position.x, 0, position.z);
  const coatMaterials = {
    "black-silver": [materials.blackFur, materials.silverFur],
    apricot: [materials.apricotFur, materials.apricotLight],
    white: [materials.whiteFur, materials.creamFur],
    chocolate: [materials.chocolateFur, materials.chocolateLight],
  };
  const coatColors = animal.coatColors?.length
    ? animal.coatColors
    : [animal.coat];
  const baseCoat = coatMaterials[coatColors[0]] || [
    materials.blackFur,
    materials.grayFur,
  ];
  const accentCoat = coatMaterials[coatColors[1]] || baseCoat;
  const primaryFur = baseCoat[0];
  const secondaryFur = coatColors.length > 1 ? accentCoat[0] : baseCoat[1];
  const isHybrid = coatColors.length > 1;
  const noseMaterial =
    coatColors.includes("chocolate") && !coatColors.includes("black-silver")
      ? materials.chocolateNose
      : materials.nose;
  let targetScale = 0.29 + Math.min(1, animal.ageMonths / 12) * 0.31;
  let currentScale = targetScale;
  root.scaling.setAll(currentScale);
  createBlobShadow(scene, root, { x: 1.38, z: 1 }, shadowMaterial);

  const visual = new TransformNode("poodle-visual", scene);
  visual.parent = root;
  const body = tagActor(
    prepareMesh(
      CreateSphere("poodle-body", { diameter: 1.2, segments: 9 }, scene),
      primaryFur,
      new Vector3(0, 0.86, -0.02),
      new Vector3(0.78, 0.72, 1.25),
    ),
    "dog",
  );
  body.parent = visual;
  for (const [index, x, y, z, size] of [
    [0, -0.32, 1.06, -0.42, 0.38],
    [1, 0.31, 1.05, -0.4, 0.4],
    [2, -0.36, 0.86, -0.12, 0.4],
    [3, 0.36, 0.87, -0.1, 0.38],
    [4, -0.33, 0.99, 0.2, 0.4],
    [5, 0.34, 0.98, 0.22, 0.39],
    [6, -0.27, 0.73, 0.42, 0.35],
    [7, 0.28, 0.74, 0.43, 0.36],
    [8, 0, 1.16, 0.04, 0.42],
    [9, 0, 0.68, -0.25, 0.35],
  ]) {
    const curl = tagActor(
      prepareMesh(
        CreateSphere(
          `poodle-body-curl-${index}`,
          { diameter: size, segments: 7 },
          scene,
        ),
        isHybrid && (index === 2 || index === 7) ? secondaryFur : primaryFur,
        new Vector3(x, y, z),
      ),
      "dog",
    );
    curl.parent = visual;
  }
  const chest = tagActor(
    prepareMesh(
      CreateSphere("poodle-chest", { diameter: 0.68, segments: 8 }, scene),
      secondaryFur,
      new Vector3(0, 0.87, 0.58),
      new Vector3(0.72, 1.12, 0.48),
    ),
    "dog",
  );
  chest.parent = visual;

  const neck = tagActor(
    prepareMesh(
      CreateSphere("poodle-neck", { diameter: 0.72, segments: 8 }, scene),
      primaryFur,
      new Vector3(0, 1.2, 0.42),
      new Vector3(0.92, 1.05, 0.82),
    ),
    "dog",
  );
  neck.parent = visual;

  const headPivot = new TransformNode("poodle-head-pivot", scene);
  headPivot.parent = visual;
  headPivot.position.set(0, 1.48, 0.7);
  const head = tagActor(
    prepareMesh(
      CreateSphere("poodle-head", { diameter: 0.98, segments: 9 }, scene),
      primaryFur,
      Vector3.Zero(),
      new Vector3(1, 1.02, 0.88),
    ),
    "dog",
  );
  head.parent = headPivot;

  for (const [index, x, y, z, size] of [
    [0, -0.3, 0.29, -0.02, 0.35],
    [1, 0, 0.4, -0.02, 0.39],
    [2, 0.3, 0.3, -0.03, 0.36],
    [3, -0.38, 0.05, 0, 0.34],
    [4, 0.38, 0.06, 0, 0.35],
    [5, -0.22, 0.38, 0.2, 0.33],
    [6, 0.22, 0.39, 0.2, 0.34],
    [7, 0, 0.46, 0.18, 0.34],
  ]) {
    const curl = tagActor(
      prepareMesh(
        CreateSphere(
          `poodle-head-curl-${index}`,
          { diameter: size, segments: 7 },
          scene,
        ),
        primaryFur,
        new Vector3(x, y, z),
      ),
      "dog",
    );
    curl.parent = headPivot;
  }

  for (const x of [-0.48, 0.48]) {
    const ear = tagActor(
      prepareMesh(
        CreateSphere("poodle-ear", { diameter: 0.65, segments: 8 }, scene),
        primaryFur,
        new Vector3(x, -0.12, -0.03),
        new Vector3(0.62, 1.35, 0.58),
      ),
      "dog",
    );
    ear.parent = headPivot;
  }

  const muzzle = tagActor(
    prepareMesh(
      CreateSphere("poodle-muzzle", { diameter: 0.6, segments: 9 }, scene),
      secondaryFur,
      new Vector3(0, -0.16, 0.43),
      new Vector3(1.08, 0.72, 0.92),
    ),
    "dog",
  );
  muzzle.parent = headPivot;
  const chin = tagActor(
    prepareMesh(
      CreateSphere("poodle-chin", { diameter: 0.38, segments: 8 }, scene),
      secondaryFur,
      new Vector3(0, -0.36, 0.43),
      new Vector3(1, 0.72, 0.9),
    ),
    "dog",
  );
  chin.parent = headPivot;
  const nose = tagActor(
    prepareMesh(
      CreateSphere("poodle-nose", { diameter: 0.22, segments: 10 }, scene),
      noseMaterial,
      new Vector3(0, -0.13, 0.71),
      new Vector3(1.2, 0.8, 0.78),
    ),
    "dog",
  );
  nose.parent = headPivot;

  const mouth = tagActor(
    prepareMesh(
      CreateCapsule(
        "poodle-mouth",
        { height: 0.2, radius: 0.018, tessellation: 6 },
        scene,
      ),
      noseMaterial,
      new Vector3(0, -0.34, 0.62),
    ),
    "dog",
  );
  mouth.rotation.z = Math.PI / 2;
  mouth.parent = headPivot;

  const tongue = tagActor(
    prepareMesh(
      CreateCapsule(
        "poodle-tongue",
        { height: 0.3, radius: 0.09, tessellation: 8 },
        scene,
      ),
      materials.pink,
      new Vector3(0, -0.42, 0.59),
    ),
    "dog",
  );
  tongue.rotation.x = Math.PI / 2;
  tongue.parent = headPivot;
  tongue.setEnabled(false);

  for (const x of [-0.2, 0.2]) {
    const brow = tagActor(
      prepareMesh(
        CreateSphere("poodle-brow", { diameter: 0.22, segments: 7 }, scene),
        primaryFur,
        new Vector3(x, 0.2, 0.4),
        new Vector3(1.25, 0.56, 0.72),
      ),
      "dog",
    );
    brow.rotation.z = x < 0 ? -0.18 : 0.18;
    brow.parent = headPivot;
    const eye = tagActor(
      prepareMesh(
        CreateSphere("poodle-eye", { diameter: 0.15, segments: 9 }, scene),
        materials.eye,
        new Vector3(x, 0.06, 0.43),
      ),
      "dog",
    );
    eye.parent = headPivot;
    const shine = tagActor(
      prepareMesh(
        CreateSphere(
          "poodle-eye-shine",
          { diameter: 0.055, segments: 6 },
          scene,
        ),
        materials.whiteFur,
        new Vector3(x - 0.02, 0.09, 0.49),
      ),
      "dog",
    );
    shine.parent = headPivot;
  }

  const collar = tagActor(
    prepareMesh(
      CreateTorus(
        "poodle-collar",
        { diameter: 0.72, thickness: 0.1, tessellation: 14 },
        scene,
      ),
      materials.red,
      new Vector3(0, 1.23, 0.4),
    ),
    "dog",
  );
  collar.rotation.x = Math.PI / 2;
  collar.parent = visual;
  const collarTag = tagActor(
    prepareMesh(
      CreateSphere("poodle-tag", { diameter: 0.2, segments: 7 }, scene),
      materials.cornLight,
      new Vector3(0, 1.1, 0.69),
      new Vector3(1, 1.15, 0.45),
    ),
    "dog",
  );
  collarTag.parent = visual;

  const legJoints = [];
  for (const [x, z, phase] of [
    [-0.32, 0.48, 0],
    [0.32, 0.48, Math.PI],
    [-0.32, -0.48, Math.PI],
    [0.32, -0.48, 0],
  ]) {
    const joint = new TransformNode("poodle-leg-joint", scene);
    joint.parent = visual;
    joint.position.set(x, 0.62, z);
    const leg = tagActor(
      prepareMesh(
        CreateCapsule(
          "poodle-leg",
          { height: 0.78, radius: 0.11, tessellation: 8 },
          scene,
        ),
        primaryFur,
        new Vector3(0, -0.31, 0),
        new Vector3(1, 1, 1),
      ),
      "dog",
    );
    leg.parent = joint;
    const cuff = tagActor(
      prepareMesh(
        CreateSphere("poodle-leg-cuff", { diameter: 0.31, segments: 8 }, scene),
        secondaryFur,
        new Vector3(0, -0.54, 0.02),
        new Vector3(0.9, 1.12, 0.92),
      ),
      "dog",
    );
    cuff.parent = joint;
    const paw = tagActor(
      prepareMesh(
        CreateSphere("poodle-paw", { diameter: 0.3, segments: 8 }, scene),
        secondaryFur,
        new Vector3(0, -0.7, 0.09),
        new Vector3(1.08, 0.66, 1.35),
      ),
      "dog",
    );
    paw.parent = joint;
    legJoints.push({ joint, phase, rear: z < 0 });
  }

  const tailPivot = new TransformNode("poodle-tail-pivot", scene);
  tailPivot.parent = visual;
  tailPivot.position.set(0, 1, -0.73);
  tailPivot.rotation.x = -0.75;
  const tail = tagActor(
    prepareMesh(
      CreateCapsule(
        "poodle-tail",
        { height: 0.64, radius: 0.08, tessellation: 8 },
        scene,
      ),
      primaryFur,
      new Vector3(0, 0.27, 0),
    ),
    "dog",
  );
  tail.parent = tailPivot;
  const tailPuff = tagActor(
    prepareMesh(
      CreateSphere("poodle-tail-puff", { diameter: 0.4, segments: 8 }, scene),
      isHybrid ? secondaryFur : primaryFur,
      new Vector3(0, 0.57, 0),
    ),
    "dog",
  );
  tailPuff.parent = tailPivot;

  const bowl = new TransformNode("poppy-feed-bowl", scene);
  bowl.parent = root;
  bowl.position.set(0, 0.14, 1.8);
  const bowlBase = prepareMesh(
    CreateCylinder(
      "feed-bowl",
      {
        height: 0.24,
        diameterTop: 0.92,
        diameterBottom: 0.66,
        tessellation: 16,
      },
      scene,
    ),
    materials.blue,
    Vector3.Zero(),
  );
  bowlBase.parent = bowl;
  const bowlFood = prepareMesh(
    CreateCylinder(
      "bowl-corn-feed",
      { height: 0.08, diameter: 0.68, tessellation: 16 },
      scene,
    ),
    materials.corn,
    new Vector3(0, 0.15, 0),
  );
  bowlFood.parent = bowl;
  bowl.setEnabled(false);

  const hitTarget = tagActor(
    prepareMesh(
      CreateCylinder(
        "poodle-hit-target",
        { height: 2, diameter: 1.35, tessellation: 8 },
        scene,
      ),
      primaryFur,
      new Vector3(0, 1, 0),
    ),
    "dog",
  );
  hitTarget.visibility = 0.001;
  hitTarget.parent = root;
  hitTarget.scaling.setAll(1 / currentScale);

  for (const mesh of root.getChildMeshes()) {
    if (mesh.metadata?.actor === "dog") {
      mesh.metadata = { actor: "dog", animalId: animal.id };
    }
  }

  let activity = "curious";
  return {
    animalId: animal.id,
    root,
    syncAnimal(nextAnimal) {
      targetScale = 0.29 + Math.min(1, nextAnimal.ageMonths / 12) * 0.31;
    },
    mouthWorldPosition() {
      return headPivot.getAbsolutePosition().add(new Vector3(0, -0.18, 0.44));
    },
    bowlWorldPosition() {
      return bowl.getAbsolutePosition().add(new Vector3(0, 0.2, 0));
    },
    setBowlVisible(visible) {
      bowl.setEnabled(visible);
    },
    setActivity(nextActivity) {
      activity = nextActivity;
    },
    update(time, moving, reducedMotion) {
      currentScale += (targetScale - currentScale) * (reducedMotion ? 1 : 0.08);
      root.scaling.setAll(currentScale);
      hitTarget.scaling.setAll(1 / currentScale);
      const pace = moving ? 10 : 2.4;
      const stride = reducedMotion ? 0 : moving ? 0.5 : 0.025;
      const sitting = activity === "sitting" && !moving;
      const dancing = activity === "dancing" && !moving;
      const sleeping = activity === "sleeping" && !moving;
      const angry = activity === "angry" && !moving;
      tongue.setEnabled(
        activity === "happy" || activity === "eating" || activity === "dancing",
      );
      visual.position.y = sleeping
        ? -0.18
        : dancing
          ? reducedMotion
            ? 0.18
            : 0.22 + Math.abs(Math.sin(time * 8)) * 0.16
          : sitting
            ? -0.16
            : reducedMotion
              ? 0
              : Math.sin(time * pace) * 0.022;
      visual.rotation.z = sleeping ? -0.82 : 0;
      visual.rotation.x = dancing ? -0.28 : 0;
      visual.rotation.y =
        dancing && !reducedMotion ? Math.sin(time * 7) * 0.72 : 0;
      body.scaling.y = sitting ? 0.64 : 0.72;
      legJoints.forEach(({ joint, phase, rear }) => {
        joint.rotation.x = sleeping
          ? rear
            ? -0.8
            : 0.65
          : dancing
            ? rear
              ? reducedMotion
                ? 0.18
                : Math.sin(time * 8 + phase) * 0.24
              : -1.05 + (reducedMotion ? 0 : Math.sin(time * 8 + phase) * 0.2)
            : angry
              ? Math.abs(Math.sin(time * 7 + phase)) * 0.38
              : sitting && rear
                ? -0.72
                : Math.sin(time * pace + phase) * stride;
      });
      const tailSpeed = activity === "happy" || dancing ? 14 : moving ? 10 : 5;
      const tailAmount = reducedMotion
        ? 0.12
        : activity === "happy" || dancing
          ? 0.82
          : sleeping
            ? 0.08
            : 0.42;
      tailPivot.rotation.z = Math.sin(time * tailSpeed) * tailAmount;
      headPivot.rotation.y =
        reducedMotion || moving ? 0 : Math.sin(time * 1.25) * 0.16;
      headPivot.rotation.x = sleeping
        ? -0.22
        : angry
          ? -0.16 + Math.sin(time * 9) * 0.04
          : activity === "eating" && !moving
            ? 0.62 + Math.sin(time * 6) * 0.08
            : activity === "sniffing" && !moving
              ? 0.28 + Math.sin(time * 3) * 0.08
              : 0;
    },
  };
}

function turnToward(current, target, amount) {
  let difference = target - current;
  while (difference > Math.PI) difference -= Math.PI * 2;
  while (difference < -Math.PI) difference += Math.PI * 2;
  return current + difference * Math.min(1, amount);
}

function createPoopPile(scene, materials) {
  const root = new TransformNode("collectible-puppy-poop", scene);
  for (const [index, y, size] of [
    [0, 0.12, 0.42],
    [1, 0.32, 0.3],
    [2, 0.49, 0.18],
  ]) {
    const piece = tagActor(
      prepareMesh(
        CreateSphere(
          `poop-piece-${index}`,
          { diameter: size, segments: 7 },
          scene,
        ),
        materials.soilDark,
        new Vector3(0, y, 0),
      ),
      "poop",
    );
    piece.parent = root;
  }
  const hitTarget = tagActor(
    prepareMesh(
      CreateCylinder(
        "poop-hit-target",
        { height: 1.1, diameter: 1.45, tessellation: 8 },
        scene,
      ),
      materials.soilDark,
      new Vector3(0, 0.5, 0),
    ),
    "poop",
  );
  hitTarget.visibility = 0.001;
  hitTarget.parent = root;
  root.setEnabled(false);
  return root;
}

class PathAgent {
  constructor({ model, navigator, profile, speed, onStart, onArrive }) {
    this.model = model;
    this.navigator = navigator;
    this.profile = profile;
    this.speed = speed;
    this.onStart = onStart;
    this.onArrive = onArrive;
    this.path = [];
    this.moving = false;
  }

  destination(point) {
    const start = {
      x: this.model.root.position.x,
      z: this.model.root.position.z,
    };
    const path = this.navigator.findPath(start, point, this.profile);
    // The first grid waypoint represents the cell containing the actor, not a
    // destination. Always discard it so off-center actors never step backward
    // to the cell center before moving toward the requested point.
    if (path.length > 0) path.shift();
    this.path = path;
    if (this.path.length > 0) {
      this.moving = true;
      this.onStart?.(this.path.at(-1));
    }
    return (
      this.path.at(-1) || this.navigator.closestWalkable(start, this.profile)
    );
  }

  update(deltaSeconds, time, reducedMotion) {
    const target = this.path[0];
    if (!target) {
      if (this.moving) {
        this.moving = false;
        this.onArrive?.({
          x: this.model.root.position.x,
          z: this.model.root.position.z,
        });
      }
      this.model.update(time, false, reducedMotion);
      return;
    }

    const offsetX = target.x - this.model.root.position.x;
    const offsetZ = target.z - this.model.root.position.z;
    const distance = Math.hypot(offsetX, offsetZ);
    const travel = this.speed * deltaSeconds;
    if (distance <= travel || distance < 0.025) {
      this.model.root.position.x = target.x;
      this.model.root.position.z = target.z;
      this.path.shift();
    } else {
      this.model.root.position.x += (offsetX / distance) * travel;
      this.model.root.position.z += (offsetZ / distance) * travel;
    }
    const targetRotation = Math.atan2(offsetX, offsetZ);
    this.model.root.rotation.y = turnToward(
      this.model.root.rotation.y,
      targetRotation,
      deltaSeconds * 10,
    );
    this.model.update(time, true, reducedMotion);
  }
}

class DogBrain {
  constructor({ agent, model, navigator, onActivity, random = Math.random }) {
    this.agent = agent;
    this.model = model;
    this.navigator = navigator;
    this.onActivity = onActivity;
    this.random = random;
    this.wait = 1.2;
    this.activity = "curious";
    this.dragging = false;
    this.lastFedAt = Date.now();
    this.model.setActivity(this.activity);
  }

  setActivity(activity) {
    if (activity === this.activity) return;
    this.activity = activity;
    this.model.setActivity(activity);
    this.onActivity?.(activity);
  }

  pet() {
    this.agent.path = [];
    this.agent.moving = false;
    this.wait = 2.2;
    this.setActivity("happy");
  }

  startEating() {
    this.agent.path = [];
    this.agent.moving = false;
    this.wait = 2.8;
    this.lastFedAt = Date.now();
    this.setActivity("eating");
  }

  celebrateMeal() {
    this.wait = 2.8;
    this.setActivity("dancing");
  }

  syncAnimal(animal) {
    this.lastFedAt = animal.lastFedAt;
  }

  beginDrag() {
    this.dragging = true;
    this.agent.path = [];
    this.agent.moving = false;
    this.setActivity("curious");
  }

  endDrag() {
    this.dragging = false;
    this.wait = 1.2;
  }

  update(deltaSeconds, time, reducedMotion) {
    if (this.dragging) {
      this.model.update(time, false, reducedMotion);
      return;
    }
    const hungryFor = Date.now() - this.lastFedAt;
    if (hungryFor >= DOG_ANGRY_AFTER_MS) {
      this.agent.path = [];
      this.agent.moving = false;
      this.setActivity("angry");
      this.model.update(time, false, reducedMotion);
      return;
    }
    if (hungryFor >= DOG_SLEEP_AFTER_MS) {
      this.agent.path = [];
      this.agent.moving = false;
      this.setActivity("sleeping");
      this.model.update(time, false, reducedMotion);
      return;
    }
    this.agent.update(deltaSeconds, time, reducedMotion);
    if (this.agent.moving || this.agent.path.length > 0) {
      this.setActivity("exploring");
      return;
    }

    this.wait -= deltaSeconds;
    if (this.wait > 0) {
      this.model.update(time, false, reducedMotion);
      return;
    }

    const choice = this.random();
    if (choice < 0.28) {
      this.setActivity(choice < 0.14 ? "sitting" : "sniffing");
      this.wait = 1.8 + this.random() * 2.2;
      return;
    }

    const target = this.navigator.randomWalkablePoint(
      "dog",
      DOG_ROAM_REGION,
      this.random,
    );
    this.agent.destination(target);
    this.setActivity("exploring");
  }
}

function createTargetMarker(scene) {
  const root = new TransformNode("target-marker", scene);
  root.setEnabled(false);
  return {
    root,
    show() {},
    hide() {
      root.setEnabled(false);
    },
    update() {},
  };
}

function createMaterials(scene) {
  const shadow = makeMaterial(scene, "blob-shadow", "#1f2b27", { alpha: 0.2 });
  shadow.disableLighting = true;
  const terrainOptions = { roughness: 0.95, ambient: "#202c1b" };
  const furOptions = {
    roughness: 0.78,
    specular: "#5f6263",
    specularPower: 14,
    ambient: "#17191a",
  };
  const grass = makeMaterial(scene, "grass", COLORS.grass, terrainOptions);
  grass.diffuseTexture = createGrassTexture(scene);
  return {
    grass,
    grassDark: makeMaterial(scene, "grass-dark", "#456b3d", terrainOptions),
    grassLight: makeMaterial(scene, "grass-light", "#78965a", terrainOptions),
    path: makeMaterial(scene, "path", COLORS.path, { roughness: 0.92 }),
    soil: makeMaterial(scene, "soil", COLORS.soil, { roughness: 1 }),
    soilDark: makeMaterial(scene, "soil-dark", COLORS.soilDark, {
      roughness: 1,
    }),
    farmWall: makeMaterial(scene, "farmhouse-plaster", "#dfd1b4", {
      roughness: 0.92,
    }),
    farmWallShadow: makeMaterial(
      scene,
      "farmhouse-clapboard-shadow",
      "#bda98a",
      {
        roughness: 0.96,
      },
    ),
    roofClay: makeMaterial(scene, "weathered-clay-roof", "#a7503f", {
      roughness: 0.88,
    }),
    roofDark: makeMaterial(scene, "weathered-roof-shadow", "#713a32", {
      roughness: 0.92,
    }),
    trim: makeMaterial(scene, "painted-house-trim", "#f1e8d5", {
      roughness: 0.76,
    }),
    shutter: makeMaterial(scene, "farmhouse-shutter", "#486552", {
      roughness: 0.86,
    }),
    shutterDark: makeMaterial(scene, "farmhouse-door-panel", "#304b3d", {
      roughness: 0.9,
    }),
    porchWood: makeMaterial(scene, "weathered-porch-wood", "#9a6c48", {
      roughness: 0.9,
    }),
    marketWood: makeMaterial(scene, "market-plank-wood", "#765139", {
      roughness: 0.94,
    }),
    marketCanvas: makeMaterial(scene, "market-linen", "#ead8b8", {
      roughness: 0.98,
    }),
    millWood: makeMaterial(scene, "feed-mill-wood", "#6f5945", {
      roughness: 0.96,
    }),
    metal: makeMaterial(scene, "aged-feed-mill-metal", "#788481", {
      roughness: 0.5,
      specular: "#afb8b4",
      specularPower: 32,
    }),
    metalDark: makeMaterial(scene, "aged-feed-mill-metal-dark", "#465456", {
      roughness: 0.46,
      specular: "#8e9a99",
      specularPower: 38,
    }),
    brass: makeMaterial(scene, "warm-brass", "#b88438", {
      roughness: 0.35,
      specular: "#f8d482",
      specularPower: 48,
    }),
    lanternGlow: makeMaterial(scene, "lantern-glow", "#ffc86c", {
      emissive: "#d98527",
      roughness: 0.2,
    }),
    windowGlow: makeMaterial(scene, "warm-window-glass", "#86aeba", {
      emissive: "#80643f",
      roughness: 0.18,
      specular: "#d9f3f3",
      specularPower: 64,
    }),
    sack: makeMaterial(scene, "canvas-feed-sack", "#bca982", {
      roughness: 1,
    }),
    wood: makeMaterial(scene, "wood", COLORS.wood),
    woodLight: makeMaterial(scene, "wood-light", COLORS.woodLight),
    red: makeMaterial(scene, "red", COLORS.red),
    blue: makeMaterial(scene, "blue", COLORS.blue),
    denimLight: makeMaterial(scene, "denim-light", "#70b9e8"),
    navy: makeMaterial(scene, "navy", COLORS.navy),
    cream: makeMaterial(scene, "cream", COLORS.cream),
    skin: makeMaterial(scene, "skin", "#9a6246"),
    leaf: makeMaterial(scene, "leaf", COLORS.leaf),
    leafLight: makeMaterial(scene, "leaf-light", COLORS.leafLight),
    trunk: makeMaterial(scene, "trunk", "#795138"),
    basket: makeMaterial(scene, "basket", "#9b5d34"),
    boot: makeMaterial(scene, "boot", "#493729"),
    brick: makeMaterial(scene, "brick", "#b95c48"),
    brickDark: makeMaterial(scene, "brick-mortar-shadow", "#713f36", {
      roughness: 1,
    }),
    stone: makeMaterial(scene, "stone", "#8e9b91"),
    stoneLight: makeMaterial(scene, "stone-light", "#bdc8bb"),
    stoneDark: makeMaterial(scene, "stone-dark", "#69746d", {
      roughness: 1,
    }),
    water: makeMaterial(scene, "water", COLORS.water, { emissive: "#173d4d" }),
    gold: makeMaterial(scene, "gold", "#f6b73c"),
    corn: makeMaterial(scene, "corn", COLORS.corn),
    cornLight: makeMaterial(scene, "corn-light", COLORS.cornLight),
    goldGlow: makeMaterial(scene, "gold-glow", "#ffd34e", {
      emissive: "#a36700",
    }),
    blackFur: makeMaterial(scene, "black-fur", COLORS.blackFur, furOptions),
    grayFur: makeMaterial(scene, "gray-fur", COLORS.grayFur, furOptions),
    apricotFur: makeMaterial(scene, "apricot-fur", "#b86f43", furOptions),
    apricotLight: makeMaterial(scene, "apricot-light", "#d9a06c", furOptions),
    creamFur: makeMaterial(scene, "cream-fur", "#ddd1b7", furOptions),
    chocolateFur: makeMaterial(scene, "chocolate-fur", "#513832", furOptions),
    chocolateLight: makeMaterial(
      scene,
      "chocolate-fur-light",
      "#846056",
      furOptions,
    ),
    silverFur: makeMaterial(scene, "silver-fur", COLORS.silverFur, furOptions),
    whiteFur: makeMaterial(scene, "white-fur", COLORS.whiteFur, furOptions),
    nose: makeMaterial(scene, "nose", "#101216", {
      roughness: 0.12,
      specular: "#d8e0e5",
      specularPower: 96,
    }),
    chocolateNose: makeMaterial(scene, "chocolate-nose", "#321f1b", {
      roughness: 0.16,
      specular: "#d4b5a8",
      specularPower: 72,
    }),
    eye: makeMaterial(scene, "eye", "#21150f", {
      emissive: "#070403",
      roughness: 0.08,
      specular: "#ffffff",
      specularPower: 112,
    }),
    pink: makeMaterial(scene, "pink", "#f58a9d"),
    shadow,
  };
}

function createCelebration(scene, position, material, effects, onComplete) {
  const pieces = [];
  for (let index = 0; index < 8; index += 1) {
    const angle = (index / 8) * Math.PI * 2;
    const mesh = prepareMesh(
      CreateSphere("celebration", { diameter: 0.18, segments: 5 }, scene),
      material,
      position.add(new Vector3(0, 1.15, 0)),
    );
    pieces.push({
      mesh,
      velocity: new Vector3(
        Math.cos(angle) * 1.4,
        1.8 + (index % 3) * 0.2,
        Math.sin(angle) * 1.4,
      ),
    });
  }
  effects.push({ age: 0, pieces, onComplete });
}

function createLooseCorn(scene, position, materials, index = 0) {
  const corn = prepareMesh(
    CreateCapsule(
      "flying-corn",
      { height: 0.48, radius: 0.11, tessellation: 7 },
      scene,
    ),
    index % 2 ? materials.cornLight : materials.corn,
    position,
  );
  corn.rotation.z = 0.7 + index * 0.3;
  return corn;
}

function smoothStep(progress) {
  return progress * progress * (3 - 2 * progress);
}

function addAnimation(animations, duration, update, onComplete) {
  animations.push({ age: 0, duration, update, onComplete });
}

function animateArc(mesh, from, to, progress, arcHeight = 1.7) {
  const eased = smoothStep(progress);
  mesh.position.copyFrom(Vector3.Lerp(from, to, eased));
  mesh.position.y += Math.sin(progress * Math.PI) * arcHeight;
  mesh.rotation.y += 0.2;
  mesh.rotation.z += 0.13;
}

export async function createFarmGame(canvas, options = {}) {
  const reducedMotionQuery = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );
  let reducedMotion = reducedMotionQuery.matches;
  const engine = new Engine(canvas, true, {
    antialias: true,
    doNotHandleContextLost: false,
    preserveDrawingBuffer: false,
    stencil: false,
  });
  engine.setHardwareScalingLevel(Math.max(1, window.devicePixelRatio / 1.5));

  const scene = new Scene(engine);
  scene.clearColor = Color4.FromHexString(`${COLORS.sky}ff`);
  scene.skipPointerMovePicking = true;
  const materials = createMaterials(scene);
  const navigator = createFarmNavigator();

  const ambient = new HemisphericLight(
    "ambient",
    new Vector3(0.25, 1, -0.4),
    scene,
  );
  ambient.intensity = 0.82;
  ambient.diffuse = Color3.FromHexString("#eef3e7");
  ambient.groundColor = Color3.FromHexString("#536b4b");
  const sunlight = new DirectionalLight(
    "warm-sunlight",
    new Vector3(-0.48, -1, 0.4),
    scene,
  );
  sunlight.intensity = 0.9;
  sunlight.diffuse = Color3.FromHexString("#fff0d4");
  sunlight.specular = Color3.FromHexString("#ddd6c9");

  const camera = new ArcRotateCamera(
    "isometric-camera",
    -Math.PI / 4,
    Math.PI / 3.15,
    26,
    new Vector3(0, 0.6, 0),
    scene,
  );
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
  camera.inputs.clear();
  scene.activeCamera = camera;

  const environment = createFarmEnvironment(scene, materials);
  const playerModel = createFarmer(scene, materials, materials.shadow);
  const poopPile = createPoopPile(scene, materials);
  const targetMarker = createTargetMarker(scene);
  const effects = [];
  const animations = [];
  const dogs = new Map();
  let selectedAnimalId = "poppy";
  let arrivalTask;
  let interactionLocked = false;
  let draggedDog;
  const playerAgent = new PathAgent({
    model: playerModel,
    navigator,
    profile: "player",
    speed: 3.25,
    onStart(destination) {
      targetMarker.show(destination);
      options.onPlayerMovement?.("walking", destination);
    },
    onArrive(position) {
      targetMarker.hide();
      options.onPlayerMovement?.("arrived", position);
      const task = arrivalTask;
      arrivalTask = undefined;
      task?.();
    },
  });

  const dogStartPositions = [
    { x: -3.4, z: 0.3 },
    { x: -2.2, z: -1.6 },
    { x: -4.7, z: 1.8 },
    { x: -1.2, z: 2.7 },
    { x: -5.2, z: -2.4 },
    { x: 0.8, z: -2.8 },
  ];

  function addDog(animal, index) {
    const desired = dogStartPositions[index % dogStartPositions.length];
    const position = navigator.closestWalkable(
      {
        x: desired.x + Math.floor(index / dogStartPositions.length) * 0.55,
        z: desired.z,
      },
      "dog",
    );
    const model = createPoodle(
      scene,
      materials,
      materials.shadow,
      animal,
      position,
    );
    const agent = new PathAgent({
      model,
      navigator,
      profile: "dog",
      speed: 2.25,
    });
    const brain = new DogBrain({
      agent,
      model,
      navigator,
      onActivity(activity) {
        if (animal.id === selectedAnimalId) {
          options.onDogActivity?.(animal.id, activity);
        }
      },
    });
    brain.syncAnimal(animal);
    const entry = { agent, animal, brain, model };
    dogs.set(animal.id, entry);
    return entry;
  }

  function syncFarmState(nextState) {
    const ownedIds = new Set(nextState.animals.map((animal) => animal.id));
    for (const [animalId, entry] of dogs) {
      if (!ownedIds.has(animalId)) {
        entry.model.root.dispose(false, false);
        dogs.delete(animalId);
      }
    }
    nextState.animals.forEach((animal, index) => {
      const entry = dogs.get(animal.id) || addDog(animal, index);
      entry.animal = animal;
      entry.model.syncAnimal(animal);
      entry.brain.syncAnimal(animal);
    });
    if (!ownedIds.has(selectedAnimalId)) {
      selectedAnimalId = nextState.animals[0]?.id;
    }

    const plots = new Map(nextState.plots.map((plot) => [plot.id, plot]));
    for (const plant of environment.cropPlants) {
      const plot = plots.get(plant.metadata.plotId);
      if (!plot) continue;
      Object.assign(plant.metadata, {
        fertilized: plot.fertilized,
        plantedAt: plot.plantedAt,
        readyAt: plot.readyAt,
        status: plot.status,
      });
      plant.setEnabled(plot.status !== "empty");
      if (plot.status === "ready" && !plant.metadata.dropAnimating) {
        plant.position.y = plant.metadata.plantedY;
        plant.scaling.setAll(1);
      }
    }

    poopPile.setEnabled(nextState.poop > 0);
    if (nextState.poop > 0) {
      const dog = dogs.get(selectedAnimalId) || dogs.values().next().value;
      if (dog) {
        poopPile.position.set(
          dog.model.root.position.x - 0.55,
          0.08,
          dog.model.root.position.z - 0.55,
        );
      }
    }
    canvas.dataset.dogCount = String(dogs.size);
    canvas.dataset.selectedDog = selectedAnimalId || "";
    canvas.dataset.poopCount = String(nextState.poop);
  }

  function afterAnimations(count, onComplete) {
    let remaining = count;
    return () => {
      remaining -= 1;
      if (remaining === 0) onComplete();
    };
  }

  function playPlantDrop(plotIds = []) {
    return new Promise((resolve) => {
      const plants = plotIds
        .map((plotId, index) => ({
          delay: index * 0.13,
          plant: environment.cropPlants.find(
            (candidate) => candidate.metadata.plotId === plotId,
          ),
        }))
        .filter(({ plant }) => plant);
      if (plants.length === 0) {
        resolve();
        return;
      }
      const finish = afterAnimations(plants.length, resolve);

      for (const { plant, delay } of plants) {
        const groundY = plant.metadata.plantedY;
        plant.metadata.dropAnimating = true;
        plant.setEnabled(true);
        plant.position.y = groundY + (reducedMotion ? 0 : 4.2);
        plant.scaling.setAll(reducedMotion ? 1 : 0.18);
        addAnimation(
          animations,
          reducedMotion ? 0.01 : 0.95 + delay,
          (progress, age) => {
            const local = Math.max(0, Math.min(1, (age - delay) / 0.82));
            if (local === 0) return;
            const fall = 1 - (1 - Math.min(1, local / 0.72)) ** 3;
            plant.position.y = groundY + (1 - fall) * 4.2;
            const grow = Math.min(1, local / 0.72);
            const bounce =
              local > 0.72
                ? Math.sin(((local - 0.72) / 0.28) * Math.PI) * 0.16
                : 0;
            plant.scaling.setAll(0.18 + grow * 0.82 + bounce);
          },
          () => {
            plant.position.y = groundY;
            plant.scaling.setAll(0.22);
            plant.metadata.dropAnimating = false;
            finish();
          },
        );
      }
    });
  }

  function playCornPickup(plotId) {
    return new Promise((resolve) => {
      const count = 4;
      const finish = afterAnimations(count, () => {
        playerModel.setCornLoad(playerModel.carriedCorn + 2);
        canvas.dataset.carriedCorn = String(playerModel.carriedCorn);
        environment.feedMill.mixer.rotation.z += Math.PI;
        resolve();
      });
      const consumedPlant = environment.cropPlants.find(
        (plant) => plant.metadata.plotId === plotId,
      );
      const sourcePlants = environment.cropPlants.filter(
        (plant) => plant.metadata.status === "ready",
      );
      for (let index = 0; index < count; index += 1) {
        const sourcePlant =
          consumedPlant ||
          sourcePlants[index % Math.max(1, sourcePlants.length)] ||
          environment.cropPlants[index % environment.cropPlants.length];
        const from = sourcePlant.position.add(new Vector3(0, 0.65, 0));
        const to = playerModel.basketWorldPosition();
        const corn = createLooseCorn(scene, from.clone(), materials, index);
        const delay = index * 0.1;
        addAnimation(
          animations,
          reducedMotion ? 0.01 : 0.72 + delay,
          (progress, age) => {
            const local = Math.max(0, Math.min(1, (age - delay) / 0.62));
            animateArc(corn, from, to, local, 1.2 + index * 0.1);
          },
          () => {
            corn.dispose();
            finish();
          },
        );
      }
    });
  }

  function playDogFeeding(dog) {
    return new Promise((resolve) => {
      dog.model.setBowlVisible(true);
      const count = 3;
      const finish = afterAnimations(count, () => {
        playerModel.setCornLoad(playerModel.carriedCorn - 1);
        canvas.dataset.carriedCorn = String(playerModel.carriedCorn);
        dog.brain.startEating();
        addAnimation(
          animations,
          reducedMotion ? 0.01 : 0.9,
          () => {},
          () => {
            dog.model.setBowlVisible(false);
            dog.brain.celebrateMeal();
            addAnimation(
              animations,
              reducedMotion ? 0.01 : 1.25,
              () => {},
              resolve,
            );
          },
        );
      });
      const from = playerModel.basketWorldPosition();
      const to = dog.model.bowlWorldPosition();
      for (let index = 0; index < count; index += 1) {
        const corn = createLooseCorn(scene, from.clone(), materials, index);
        const delay = index * 0.12;
        addAnimation(
          animations,
          reducedMotion ? 0.01 : 0.68 + delay,
          (progress, age) => {
            const local = Math.max(0, Math.min(1, (age - delay) / 0.56));
            animateArc(corn, from, to, local, 0.9);
            corn.scaling.setAll(1 - local * 0.28);
          },
          () => {
            corn.dispose();
            finish();
          },
        );
      }
    });
  }

  function walkForAction(point, action) {
    interactionLocked = true;
    return new Promise((resolve) => {
      arrivalTask = () => {
        Promise.resolve(action()).finally(() => {
          interactionLocked = false;
          resolve();
        });
      };
      playerAgent.destination(point);
      if (!playerAgent.moving) {
        const task = arrivalTask;
        arrivalTask = undefined;
        task?.();
      }
    });
  }

  function playBurst(material, position = playerModel.root.position) {
    return new Promise((resolve) => {
      createCelebration(scene, position.clone(), material, effects, resolve);
    });
  }

  function frameCamera() {
    const width = Math.max(1, engine.getRenderWidth());
    const height = Math.max(1, engine.getRenderHeight());
    const aspect = width / height;
    const halfHeight = aspect < 0.7 ? 8.6 : aspect < 1 ? 7.7 : 6.7;
    camera.orthoTop = halfHeight;
    camera.orthoBottom = -halfHeight;
    camera.orthoLeft = -halfHeight * aspect;
    camera.orthoRight = halfHeight * aspect;
  }

  function resize() {
    engine.resize();
    engine.setHardwareScalingLevel(Math.max(1, window.devicePixelRatio / 1.5));
    frameCamera();
  }

  function movePlayerTo(point) {
    return playerAgent.destination(point);
  }

  function pickAtPointer(event, predicate) {
    const bounds = canvas.getBoundingClientRect();
    return scene.pick(
      event.clientX - bounds.left,
      event.clientY - bounds.top,
      predicate,
    );
  }

  const handlePointerDown = (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    const farmItem = pickAtPointer(
      event,
      (mesh) =>
        mesh.metadata?.actor === "crop" || mesh.metadata?.actor === "poop",
    );
    if (farmItem?.hit) return;
    const pick = pickAtPointer(event, (mesh) => mesh.metadata?.actor === "dog");
    const animalId = pick?.pickedMesh?.metadata?.animalId;
    const dog = dogs.get(animalId);
    if (!dog) return;
    selectedAnimalId = animalId;
    canvas.dataset.selectedDog = animalId;
    options.onDogSelected?.(animalId);
    for (const candidate of dogs.values()) candidate.brain.beginDrag();
    draggedDog = {
      dog,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    canvas.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event) => {
    if (!draggedDog || draggedDog.pointerId !== event.pointerId) return;
    if (
      Math.hypot(
        event.clientX - draggedDog.startX,
        event.clientY - draggedDog.startY,
      ) > 6
    ) {
      draggedDog.moved = true;
    }
    if (!draggedDog.moved) return;
    const pick = pickAtPointer(event, (mesh) => mesh.metadata?.walkable);
    if (!pick?.pickedPoint) return;
    const point = navigator.closestWalkable(
      { x: pick.pickedPoint.x, z: pick.pickedPoint.z },
      "dog",
    );
    draggedDog.dog.model.root.position.x = point.x;
    draggedDog.dog.model.root.position.z = point.z;
  };

  const handlePointerUp = (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    canvas.focus({ preventScroll: true });
    if (draggedDog?.pointerId === event.pointerId) {
      const released = draggedDog;
      draggedDog = undefined;
      canvas.releasePointerCapture?.(event.pointerId);
      for (const candidate of dogs.values()) candidate.brain.endDrag();
      if (!released.moved) {
        released.dog.brain.pet();
        options.onDogActivity?.(released.dog.animal.id, "happy");
        return;
      }
      const droppedOn = pickAtPointer(
        event,
        (mesh) =>
          mesh.metadata?.actor === "dog" &&
          mesh.metadata?.animalId !== released.dog.animal.id,
      );
      const partner =
        dogs.get(droppedOn?.pickedMesh?.metadata?.animalId) ||
        [...dogs.values()].find(
          (candidate) =>
            candidate !== released.dog &&
            Vector3.Distance(
              candidate.model.root.position,
              released.dog.model.root.position,
            ) < 2.1,
        );
      if (partner) {
        options.onBreedPair?.([released.dog.animal.id, partner.animal.id]);
      } else {
        options.onDogDragMiss?.(released.dog.animal.id);
      }
      return;
    }
    if (interactionLocked) return;
    const farmItem = pickAtPointer(
      event,
      (mesh) =>
        mesh.metadata?.actor === "crop" || mesh.metadata?.actor === "poop",
    );
    const pick = farmItem?.hit
      ? farmItem
      : pickAtPointer(
          event,
          (mesh) =>
            mesh.metadata?.walkable ||
            ["crop", "dog", "poop"].includes(mesh.metadata?.actor),
        );
    if (!pick?.hit) return;
    const metadata = pick.pickedMesh?.metadata;
    if (metadata?.actor === "crop") {
      const plant = environment.cropPlants.find(
        (candidate) => candidate.metadata.plotId === metadata.plotId,
      );
      const cropAction =
        plant?.metadata.status === "ready" ? "harvest" : "fertilize";
      options.onCropInteract?.(cropAction, metadata.plotId);
      return;
    }
    if (metadata?.actor === "poop") {
      options.onPoopCollect?.();
      return;
    }
    if (metadata?.actor === "dog") {
      const dog = dogs.get(metadata.animalId);
      if (dog) {
        selectedAnimalId = metadata.animalId;
        dog.brain.pet();
        options.onDogSelected?.(metadata.animalId);
      }
      return;
    }
    if (pick.pickedPoint) {
      movePlayerTo({ x: pick.pickedPoint.x, z: pick.pickedPoint.z });
    }
  };
  const handlePointerCancel = (event) => {
    if (draggedDog?.pointerId !== event.pointerId) return;
    draggedDog = undefined;
    for (const candidate of dogs.values()) candidate.brain.endDrag();
  };
  canvas.addEventListener("pointerdown", handlePointerDown);
  canvas.addEventListener("pointermove", handlePointerMove);
  canvas.addEventListener("pointerup", handlePointerUp);
  canvas.addEventListener("pointercancel", handlePointerCancel);

  canvas.addEventListener("keydown", (event) => {
    const directions = {
      ArrowUp: { x: 0, z: 1 },
      w: { x: 0, z: 1 },
      ArrowDown: { x: 0, z: -1 },
      s: { x: 0, z: -1 },
      ArrowLeft: { x: -1, z: 0 },
      a: { x: -1, z: 0 },
      ArrowRight: { x: 1, z: 0 },
      d: { x: 1, z: 0 },
    };
    const direction = directions[event.key];
    if (!direction || interactionLocked) return;
    event.preventDefault();
    movePlayerTo({
      x: playerModel.root.position.x + direction.x * 1.5,
      z: playerModel.root.position.z + direction.z * 1.5,
    });
  });

  const handleMotionPreference = (event) => {
    reducedMotion = event.matches;
  };
  reducedMotionQuery.addEventListener("change", handleMotionPreference);
  window.addEventListener("resize", resize);
  resize();

  let elapsed = 0;
  let telemetryElapsed = 0;
  engine.runRenderLoop(() => {
    const deltaSeconds = Math.min(engine.getDeltaTime() / 1000, 0.05);
    elapsed += deltaSeconds;
    telemetryElapsed += deltaSeconds;
    playerAgent.update(deltaSeconds, elapsed, reducedMotion);
    for (const dog of dogs.values()) {
      dog.brain.update(deltaSeconds, elapsed, reducedMotion);
    }
    for (const dog of dogs.values()) {
      if (dog.brain.dragging) continue;
      const offsetX = dog.model.root.position.x - playerModel.root.position.x;
      const offsetZ = dog.model.root.position.z - playerModel.root.position.z;
      const distance = Math.hypot(offsetX, offsetZ);
      const minimumDistance = 0.78;
      if (distance < minimumDistance) {
        const directionX = distance > 0.001 ? offsetX / distance : 1;
        const directionZ = distance > 0.001 ? offsetZ / distance : 0;
        const separated = navigator.closestWalkable(
          {
            x: playerModel.root.position.x + directionX * minimumDistance,
            z: playerModel.root.position.z + directionZ * minimumDistance,
          },
          "dog",
        );
        dog.model.root.position.x = separated.x;
        dog.model.root.position.z = separated.z;
        dog.agent.path = [];
        dog.agent.moving = false;
      }
    }
    targetMarker.update(elapsed, reducedMotion);

    const now = Date.now();
    for (const plant of environment.cropPlants) {
      if (plant.metadata.status !== "growing" || plant.metadata.dropAnimating) {
        continue;
      }
      const duration = Math.max(
        1,
        plant.metadata.readyAt - plant.metadata.plantedAt,
      );
      const progress = Math.max(
        0,
        Math.min(1, (now - plant.metadata.plantedAt) / duration),
      );
      plant.scaling.setAll(0.2 + progress * 0.8);
      if (progress >= 1) plant.metadata.status = "ready";
    }

    const desiredCameraTarget = new Vector3(
      playerModel.root.position.x + 0.5,
      0.65,
      playerModel.root.position.z,
    );
    camera.target = reducedMotion
      ? desiredCameraTarget
      : Vector3.Lerp(
          camera.target,
          desiredCameraTarget,
          Math.min(1, deltaSeconds * 3.5),
        );

    for (const effect of effects) {
      effect.age += deltaSeconds;
      for (const piece of effect.pieces) {
        piece.velocity.y -= 4.8 * deltaSeconds;
        piece.mesh.position.addInPlace(piece.velocity.scale(deltaSeconds));
        piece.mesh.scaling.setAll(Math.max(0.01, 1 - effect.age));
      }
    }
    for (let index = effects.length - 1; index >= 0; index -= 1) {
      if (effects[index].age > 1) {
        effects[index].pieces.forEach(({ mesh }) => mesh.dispose());
        effects[index].onComplete?.();
        effects.splice(index, 1);
      }
    }

    for (const animation of animations) {
      animation.age += deltaSeconds;
      animation.update(
        Math.min(1, animation.age / animation.duration),
        animation.age,
      );
    }
    for (let index = animations.length - 1; index >= 0; index -= 1) {
      const animation = animations[index];
      if (animation.age >= animation.duration) {
        animations.splice(index, 1);
        animation.onComplete?.();
      }
    }

    if (telemetryElapsed >= 0.2) {
      telemetryElapsed = 0;
      canvas.dataset.playerX = playerModel.root.position.x.toFixed(2);
      canvas.dataset.playerZ = playerModel.root.position.z.toFixed(2);
      canvas.dataset.playerMoving = String(playerAgent.moving);
      const primaryDog = dogs.get("poppy") || dogs.values().next().value;
      canvas.dataset.dogX = primaryDog?.model.root.position.x.toFixed(2) || "0";
      canvas.dataset.dogZ = primaryDog?.model.root.position.z.toFixed(2) || "0";
      canvas.dataset.dogInGarden = String(
        primaryDog
          ? primaryDog.model.root.position.x >= 3.35 &&
              primaryDog.model.root.position.z >= -5.8 &&
              primaryDog.model.root.position.z <= 5.8
          : false,
      );
      canvas.dataset.readyCrops = String(
        environment.cropPlants.filter(
          (plant) => plant.metadata.status === "ready",
        ).length,
      );
      const viewport = camera.viewport.toGlobal(
        engine.getRenderWidth(),
        engine.getRenderHeight(),
      );
      const bounds = canvas.getBoundingClientRect();
      const toCssPoint = (point) => {
        const projected = Vector3.Project(
          point,
          Matrix.Identity(),
          scene.getTransformMatrix(),
          viewport,
        );
        return {
          x: (projected.x / engine.getRenderWidth()) * bounds.width,
          y: (projected.y / engine.getRenderHeight()) * bounds.height,
        };
      };
      canvas.dataset.playerScreenPosition = JSON.stringify(
        toCssPoint(playerModel.root.position),
      );
      canvas.dataset.dogScreenPositions = JSON.stringify(
        [...dogs.values()].map((dog) => {
          const hit = toCssPoint(
            dog.model.root.position.add(new Vector3(0, 0.75, 0)),
          );
          const ground = toCssPoint(dog.model.root.position);
          return {
            id: dog.animal.id,
            x: hit.x,
            y: hit.y,
            groundX: ground.x,
            groundY: ground.y,
          };
        }),
      );
      canvas.dataset.dogActivities = JSON.stringify(
        [...dogs.values()].map((dog) => ({
          id: dog.animal.id,
          activity: dog.brain.activity,
        })),
      );
      const readyPlants = environment.cropPlants.filter(
        (plant) => plant.metadata.status === "ready",
      );
      const readyPlant = readyPlants[0];
      canvas.dataset.readyCropScreenPosition = readyPlant
        ? JSON.stringify({
            plotId: readyPlant.metadata.plotId,
            ...toCssPoint(readyPlant.position.add(new Vector3(0, 0.65, 0))),
          })
        : "";
      canvas.dataset.readyCropScreenPositions = JSON.stringify(
        readyPlants.map((plant) => ({
          plotId: plant.metadata.plotId,
          ...toCssPoint(plant.position.add(new Vector3(0, 0.65, 0))),
        })),
      );
      const growingPlants = environment.cropPlants.filter(
        (plant) => plant.metadata.status === "growing",
      );
      const growingPlant = growingPlants[0];
      canvas.dataset.growingCropScreenPosition = growingPlant
        ? JSON.stringify({
            plotId: growingPlant.metadata.plotId,
            ...toCssPoint(growingPlant.position.add(new Vector3(0, 0.35, 0))),
          })
        : "";
      canvas.dataset.growingCropScreenPositions = JSON.stringify(
        growingPlants.map((plant) => ({
          plotId: plant.metadata.plotId,
          ...toCssPoint(plant.position.add(new Vector3(0, 0.35, 0))),
        })),
      );
      canvas.dataset.poopScreenPosition = poopPile.isEnabled()
        ? JSON.stringify(
            toCssPoint(poopPile.position.add(new Vector3(0, 0.3, 0))),
          )
        : "";
      canvas.dataset.interaction = interactionLocked ? "busy" : "idle";
      canvas.dataset.carriedCorn = String(playerModel.carriedCorn);
    }
    scene.render();
  });

  await scene.whenReadyAsync();
  canvas.dataset.buildingStyle = "cinematic-storybook";
  canvas.dataset.sceneStyle = "natural-low-poly";
  canvas.dataset.grassTuftCount = String(environment.grassTuftCount);
  canvas.dataset.poodleCoatStyle = "curly-breed-aware";
  canvas.dataset.gameReady = "true";
  options.onReady?.();

  return {
    async celebrate(action, context = {}) {
      canvas.dataset.actionAnimation = action;
      try {
        if (action === "plant") {
          await Promise.all([
            playPlantDrop(context.plotIds),
            playBurst(materials.leafLight),
          ]);
          return;
        }
        if (action === "harvest" || action === "fertilize") {
          const plant = environment.cropPlants.find(
            (candidate) => candidate.metadata.plotId === context.plotId,
          );
          await playBurst(
            action === "harvest" ? materials.corn : materials.leafLight,
            plant?.position || playerModel.root.position,
          );
          return;
        }
        if (action === "process") {
          await walkForAction({ x: 4.5, z: 0 }, () =>
            playCornPickup(context.plotId),
          );
          return;
        }
        if (action === "feed") {
          const dog = dogs.get(context.animalId || selectedAnimalId);
          if (!dog) return;
          dog.brain.pet();
          const dogPosition = dog.model.root.position;
          const target = navigator.closestWalkable(
            { x: dogPosition.x + 1.15, z: dogPosition.z + 0.25 },
            "player",
          );
          await walkForAction(target, () => playDogFeeding(dog));
          return;
        }
        if (action === "collectPoop") {
          await playBurst(materials.soil, poopPile.position);
          return;
        }
        if (action === "buy" || action === "breed") {
          const newDogs = (context.newAnimalIds || [])
            .map((animalId) => dogs.get(animalId))
            .filter(Boolean);
          newDogs.forEach((dog) => dog.brain.pet());
          await playBurst(
            action === "breed" ? materials.red : materials.corn,
            newDogs[0]?.model.root.position || playerModel.root.position,
          );
          return;
        }
        if (action === "sell") environment.marketAwning.rotation.z *= -1;
        await playBurst(materials.gold);
      } finally {
        canvas.dataset.actionAnimation = "idle";
      }
    },
    syncFarmState,
    selectDog(animalId) {
      if (!dogs.has(animalId)) return;
      selectedAnimalId = animalId;
      canvas.dataset.selectedDog = animalId;
      options.onDogSelected?.(animalId);
    },
    centerPlayer() {
      camera.target.set(
        playerModel.root.position.x + 0.5,
        0.65,
        playerModel.root.position.z,
      );
    },
    movePlayerTo,
    getSnapshot() {
      return {
        player: {
          x: playerModel.root.position.x,
          z: playerModel.root.position.z,
          moving: playerAgent.moving,
        },
        dogs: [...dogs.values()].map((dog) => ({
          id: dog.animal.id,
          x: dog.model.root.position.x,
          z: dog.model.root.position.z,
          activity: dog.brain.activity,
          inGarden:
            dog.model.root.position.x >= 3.35 &&
            dog.model.root.position.z >= -5.8 &&
            dog.model.root.position.z <= 5.8,
        })),
      };
    },
    dispose() {
      reducedMotionQuery.removeEventListener("change", handleMotionPreference);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", handlePointerDown);
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerup", handlePointerUp);
      canvas.removeEventListener("pointercancel", handlePointerCancel);
      engine.stopRenderLoop();
      scene.dispose();
      engine.dispose();
    },
  };
}
