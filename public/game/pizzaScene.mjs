import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera.js";
import "@babylonjs/core/Culling/ray.js";
import { Engine } from "@babylonjs/core/Engines/engine.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { PointLight } from "@babylonjs/core/Lights/pointLight.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.pure.js";
import { CreateCapsule } from "@babylonjs/core/Meshes/Builders/capsuleBuilder.pure.js";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder.pure.js";
import { CreateDisc } from "@babylonjs/core/Meshes/Builders/discBuilder.pure.js";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder.pure.js";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder.pure.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Scene } from "@babylonjs/core/scene.js";
import { createPointAgent } from "./engine/pointAgent.mjs";
import { createWorld } from "./engine/world.mjs";

const COLORS = Object.freeze({
  blue: "#287fc1",
  cheese: "#ffd34d",
  coral: "#ed654f",
  cream: "#fff3d6",
  dark: "#332e39",
  dough: "#dea25f",
  floor: "#e9ca9d",
  gold: "#f4ad31",
  green: "#52a96b",
  mint: "#d5f0d5",
  navy: "#29415f",
  oven: "#3d5261",
  red: "#d9422f",
  tomato: "#d84532",
  white: "#fffdf5",
  wood: "#8d5638",
});

const STATIONS = Object.freeze({
  supply: Object.freeze({
    action: "collect",
    label: "SUPPLIES",
    point: Object.freeze({ x: -4.7, z: -2.2 }),
    position: Object.freeze({ x: -4.7, z: -4.2 }),
  }),
  prep: Object.freeze({
    action: "prep",
    label: "MAKE",
    point: Object.freeze({ x: -1.8, z: -2.2 }),
    position: Object.freeze({ x: -1.8, z: -4.2 }),
  }),
  oven: Object.freeze({
    action: "bake",
    label: "BAKE",
    point: Object.freeze({ x: 1.4, z: -2.2 }),
    position: Object.freeze({ x: 1.4, z: -4.3 }),
  }),
  serve: Object.freeze({
    action: "serve",
    label: "SERVE",
    point: Object.freeze({ x: 3.8, z: -0.5 }),
    position: Object.freeze({ x: 5.1, z: -0.5 }),
  }),
  register: Object.freeze({
    action: "collectTips",
    label: "CASH",
    point: Object.freeze({ x: 3.8, z: 2.2 }),
    position: Object.freeze({ x: 5.1, z: 2.2 }),
  }),
  upgrades: Object.freeze({
    action: "openUpgrades",
    label: "UPGRADE",
    point: Object.freeze({ x: -4.5, z: 3.1 }),
    position: Object.freeze({ x: -4.5, z: 4.1 }),
  }),
});

function material(scene, name, color, options = {}) {
  const result = new StandardMaterial(name, scene);
  result.diffuseColor = Color3.FromHexString(color);
  result.specularColor = options.shiny
    ? new Color3(0.3, 0.3, 0.3)
    : Color3.Black();
  if (options.emissive) {
    result.emissiveColor = Color3.FromHexString(options.emissive);
  }
  if (options.alpha !== undefined) result.alpha = options.alpha;
  return result;
}

function box(scene, name, dimensions, position, surface, parent) {
  const mesh = CreateBox(
    name,
    {
      depth: dimensions.z,
      height: dimensions.y,
      width: dimensions.x,
    },
    scene,
  );
  mesh.position.copyFromFloats(position.x, position.y, position.z);
  mesh.material = surface;
  if (parent) mesh.parent = parent;
  return mesh;
}

function cylinder(scene, name, dimensions, position, surface, parent) {
  const mesh = CreateCylinder(
    name,
    {
      diameter: dimensions.diameter,
      height: dimensions.height,
      tessellation: dimensions.tessellation || 20,
    },
    scene,
  );
  mesh.position.copyFromFloats(position.x, position.y, position.z);
  mesh.material = surface;
  if (parent) mesh.parent = parent;
  return mesh;
}

function sphere(scene, name, diameter, position, surface, parent) {
  const mesh = CreateSphere(name, { diameter, segments: 18 }, scene);
  mesh.position.copyFromFloats(position.x, position.y, position.z);
  mesh.material = surface;
  if (parent) mesh.parent = parent;
  return mesh;
}

function markInteractive(node, intent, details = {}) {
  for (const mesh of node.getChildMeshes(false)) {
    mesh.isPickable = true;
    mesh.metadata = { details, intent };
  }
}

function createTextMaterial(scene, name, text, background, foreground) {
  const texture = new DynamicTexture(
    `${name}-texture`,
    { height: 192, width: 512 },
    scene,
    true,
  );
  const context = texture.getContext();
  context.fillStyle = background;
  context.fillRect(0, 0, 512, 192);
  context.fillStyle = foreground;
  context.font = "900 58px Arial";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, 256, 98);
  texture.update(false);
  const result = new StandardMaterial(`${name}-material`, scene);
  result.diffuseTexture = texture;
  result.emissiveColor = new Color3(0.18, 0.18, 0.18);
  result.specularColor = Color3.Black();
  return result;
}

function createSign(scene, name, text, position, background, foreground) {
  const sign = CreatePlane(name, { height: 0.62, width: 1.62 }, scene);
  sign.position.copyFromFloats(position.x, position.y, position.z);
  sign.rotation.x = Math.PI / 2;
  sign.material = createTextMaterial(scene, name, text, background, foreground);
  sign.material.diffuseTexture.uScale = -1;
  sign.material.diffuseTexture.uOffset = 1;
  return sign;
}

function createPizza(scene, name, parent, y = 0) {
  const root = new TransformNode(name, scene);
  root.parent = parent;
  root.position.y = y;
  cylinder(
    scene,
    `${name}-crust`,
    { diameter: 0.82, height: 0.12, tessellation: 28 },
    { x: 0, y: 0, z: 0 },
    material(scene, `${name}-dough`, COLORS.dough),
    root,
  );
  cylinder(
    scene,
    `${name}-sauce`,
    { diameter: 0.68, height: 0.13, tessellation: 28 },
    { x: 0, y: 0.035, z: 0 },
    material(scene, `${name}-sauce-material`, COLORS.tomato),
    root,
  );
  cylinder(
    scene,
    `${name}-cheese`,
    { diameter: 0.58, height: 0.14, tessellation: 28 },
    { x: 0, y: 0.07, z: 0 },
    material(scene, `${name}-cheese-material`, COLORS.cheese),
    root,
  );
  for (let index = 0; index < 5; index += 1) {
    const angle = (index / 5) * Math.PI * 2;
    cylinder(
      scene,
      `${name}-topping-${index}`,
      { diameter: 0.1, height: 0.15, tessellation: 12 },
      { x: Math.cos(angle) * 0.2, y: 0.105, z: Math.sin(angle) * 0.2 },
      material(scene, `${name}-topping-material-${index}`, COLORS.red),
      root,
    );
  }
  return root;
}

function createPerson(scene, name, colors, scale = 1) {
  const root = new TransformNode(name, scene);
  root.scaling.copyFromFloats(scale, scale, scale);
  const skin = material(scene, `${name}-skin`, colors.skin || "#925f43");
  const shirt = material(scene, `${name}-shirt`, colors.shirt);
  const pants = material(scene, `${name}-pants`, colors.pants || COLORS.navy);
  const hair = material(scene, `${name}-hair`, colors.hair || COLORS.dark);
  const body = CreateCapsule(
    `${name}-body`,
    { height: 1.15, radius: 0.34, tessellation: 16 },
    scene,
  );
  body.position.y = 1.22;
  body.material = shirt;
  body.parent = root;
  sphere(scene, `${name}-head`, 0.58, { x: 0, y: 2.02, z: 0 }, skin, root);
  const hairTop = sphere(
    scene,
    `${name}-hair-top`,
    0.6,
    { x: 0, y: 2.14, z: -0.04 },
    hair,
    root,
  );
  hairTop.scaling.y = 0.48;
  const leftLeg = box(
    scene,
    `${name}-left-leg`,
    { x: 0.22, y: 0.76, z: 0.24 },
    { x: -0.18, y: 0.43, z: 0 },
    pants,
    root,
  );
  const rightLeg = box(
    scene,
    `${name}-right-leg`,
    { x: 0.22, y: 0.76, z: 0.24 },
    { x: 0.18, y: 0.43, z: 0 },
    pants,
    root,
  );
  const leftArm = CreateCapsule(
    `${name}-left-arm`,
    { height: 0.72, radius: 0.1, tessellation: 12 },
    scene,
  );
  leftArm.position.copyFromFloats(-0.43, 1.25, 0);
  leftArm.material = skin;
  leftArm.parent = root;
  const rightArm = leftArm.clone(`${name}-right-arm`);
  rightArm.position.x = 0.43;
  return { leftArm, leftLeg, rightArm, rightLeg, root };
}

function createPlayer(scene) {
  const model = createPerson(
    scene,
    "pizza-player",
    {
      hair: "#3a241e",
      pants: COLORS.dark,
      shirt: COLORS.coral,
      skin: "#b97955",
    },
    0.86,
  );
  model.root.position.copyFromFloats(0, 0, 3.4);
  const apron = box(
    scene,
    "player-apron",
    { x: 0.56, y: 0.73, z: 0.08 },
    { x: 0, y: 1.18, z: -0.3 },
    material(scene, "apron", COLORS.cream),
    model.root,
  );
  apron.rotation.x = -0.08;
  const hat = cylinder(
    scene,
    "chef-hat-base",
    { diameter: 0.52, height: 0.22 },
    { x: 0, y: 2.35, z: 0 },
    material(scene, "chef-hat", COLORS.white),
    model.root,
  );
  hat.scaling.y = 0.75;
  const carry = new TransformNode("player-carry-stack", scene);
  carry.parent = model.root;
  carry.position.copyFromFloats(0, 1.25, 0.38);
  return { ...model, carry };
}

function createCustomer(scene, customer, index) {
  const colorMap = {
    blue: COLORS.blue,
    coral: COLORS.coral,
    gold: COLORS.gold,
    green: COLORS.green,
  };
  const model = createPerson(
    scene,
    customer.id,
    {
      hair: index % 2 ? "#6c412e" : "#2e2630",
      pants: index % 2 ? COLORS.navy : COLORS.dark,
      shirt: colorMap[customer.color] || COLORS.green,
      skin: index % 3 ? "#bc805b" : "#754a38",
    },
    0.74,
  );
  model.root.position.copyFromFloats(6.1, 0, -0.5 + index * 1.45);
  model.root.rotation.y = -Math.PI / 2;
  return model;
}

function createRestaurant(scene, surfaces, world) {
  const floor = box(
    scene,
    "restaurant-floor",
    { x: 15, y: 0.28, z: 13 },
    { x: 0, y: -0.16, z: 0 },
    surfaces.floor,
  );
  floor.isPickable = true;
  floor.metadata = { intent: "move" };

  for (let x = -6.8; x <= 6.8; x += 1.15) {
    box(
      scene,
      `floor-inlay-${x}`,
      { x: 0.025, y: 0.018, z: 12.5 },
      { x, y: 0.001, z: 0 },
      surfaces.grout,
    ).isPickable = false;
  }
  for (let z = -5.8; z <= 5.8; z += 1.15) {
    box(
      scene,
      `floor-row-${z}`,
      { x: 14.6, y: 0.018, z: 0.025 },
      { x: 0, y: 0.002, z },
      surfaces.grout,
    ).isPickable = false;
  }

  box(
    scene,
    "back-wall",
    { x: 15, y: 3.8, z: 0.34 },
    { x: 0, y: 1.75, z: -6.35 },
    surfaces.cream,
  );
  box(
    scene,
    "left-wall",
    { x: 0.34, y: 3.8, z: 12.4 },
    { x: -7.35, y: 1.75, z: 0 },
    surfaces.mint,
  );
  box(
    scene,
    "wall-trim",
    { x: 14.7, y: 0.32, z: 0.38 },
    { x: 0, y: 1.05, z: -6.15 },
    surfaces.red,
  );

  const logo = CreatePlane("pizza-logo", { height: 1.35, width: 4.8 }, scene);
  logo.position.copyFromFloats(0, 2.62, -6.12);
  logo.material = createTextMaterial(
    scene,
    "pizza-logo",
    "POPPY'S PIZZA",
    COLORS.red,
    COLORS.white,
  );

  const counter = box(
    scene,
    "service-counter",
    { x: 1.15, y: 1.05, z: 6.2 },
    { x: 5.25, y: 0.52, z: 0.4 },
    surfaces.wood,
  );
  box(
    scene,
    "counter-top",
    { x: 1.35, y: 0.16, z: 6.45 },
    { x: 5.25, y: 1.1, z: 0.4 },
    surfaces.cream,
  );
  counter.isPickable = false;

  const stationRoots = new Map();
  for (const [id, station] of Object.entries(STATIONS)) {
    const root = new TransformNode(`${id}-station`, scene);
    root.position.copyFromFloats(station.position.x, 0, station.position.z);
    stationRoots.set(id, root);
    world.add({ id: `station-${id}`, root, station });
  }

  const supply = stationRoots.get("supply");
  box(
    scene,
    "supply-rack",
    { x: 2.15, y: 1.8, z: 1.2 },
    { x: 0, y: 0.9, z: 0 },
    surfaces.wood,
    supply,
  );
  for (let row = 0; row < 2; row += 1) {
    for (let column = -1; column <= 1; column += 1) {
      const colors = [surfaces.dough, surfaces.tomato, surfaces.cheese];
      box(
        scene,
        `supply-bin-${row}-${column}`,
        { x: 0.54, y: 0.45, z: 0.62 },
        { x: column * 0.65, y: 0.48 + row * 0.68, z: 0.64 },
        colors[column + 1],
        supply,
      );
    }
  }

  const prep = stationRoots.get("prep");
  box(
    scene,
    "prep-base",
    { x: 2.15, y: 0.92, z: 1.25 },
    { x: 0, y: 0.46, z: 0 },
    surfaces.blue,
    prep,
  );
  box(
    scene,
    "prep-top",
    { x: 2.35, y: 0.15, z: 1.42 },
    { x: 0, y: 0.98, z: 0 },
    surfaces.cream,
    prep,
  );
  createPizza(scene, "prep-example-pizza", prep, 1.12);

  const oven = stationRoots.get("oven");
  box(
    scene,
    "oven-body",
    { x: 2.1, y: 2.15, z: 1.35 },
    { x: 0, y: 1.08, z: 0 },
    surfaces.oven,
    oven,
  );
  box(
    scene,
    "oven-mouth",
    { x: 1.45, y: 0.7, z: 0.08 },
    { x: 0, y: 0.82, z: 0.72 },
    surfaces.dark,
    oven,
  );
  box(
    scene,
    "oven-glow",
    { x: 1.18, y: 0.42, z: 0.09 },
    { x: 0, y: 0.82, z: 0.78 },
    surfaces.ovenGlow,
    oven,
  );
  for (let index = -1; index <= 1; index += 1) {
    cylinder(
      scene,
      `oven-knob-${index}`,
      { diameter: 0.18, height: 0.1 },
      { x: index * 0.48, y: 1.56, z: 0.73 },
      surfaces.gold,
      oven,
    ).rotation.x = Math.PI / 2;
  }

  const serve = stationRoots.get("serve");
  createPizza(scene, "serve-example", serve, 1.28);
  const register = stationRoots.get("register");
  box(
    scene,
    "register-body",
    { x: 0.76, y: 0.62, z: 0.78 },
    { x: 0, y: 1.48, z: 0 },
    surfaces.navy,
    register,
  );
  box(
    scene,
    "register-screen",
    { x: 0.52, y: 0.26, z: 0.06 },
    { x: -0.41, y: 1.57, z: 0 },
    surfaces.greenGlow,
    register,
  ).rotation.y = Math.PI / 2;

  const upgrade = stationRoots.get("upgrades");
  const pad = CreateDisc(
    "upgrade-pad",
    { radius: 1.18, tessellation: 40 },
    scene,
  );
  pad.rotation.x = Math.PI / 2;
  pad.position.y = 0.025;
  pad.material = surfaces.upgrade;
  pad.parent = upgrade;
  const arrowStem = box(
    scene,
    "upgrade-arrow-stem",
    { x: 0.34, y: 0.05, z: 0.82 },
    { x: 0, y: 0.06, z: 0.05 },
    surfaces.white,
    upgrade,
  );
  arrowStem.rotation.y = 0;

  for (const [id, station] of Object.entries(STATIONS)) {
    const root = stationRoots.get(id);
    createSign(
      scene,
      `${id}-sign`,
      station.label,
      { x: station.position.x, y: 0.035, z: station.position.z + 1.04 },
      id === "upgrades" ? COLORS.green : COLORS.red,
      COLORS.white,
    ).metadata = { details: { stationId: id }, intent: station.action };
    markInteractive(root, station.action, { stationId: id });
  }

  for (let index = 0; index < 3; index += 1) {
    const table = cylinder(
      scene,
      `dining-table-${index}`,
      { diameter: 1.28, height: 0.12 },
      { x: -4.5 + index * 2.35, y: 0.78, z: 1.15 },
      surfaces.wood,
    );
    cylinder(
      scene,
      `dining-table-leg-${index}`,
      { diameter: 0.22, height: 0.76 },
      { x: -4.5 + index * 2.35, y: 0.38, z: 1.15 },
      surfaces.navy,
    );
    table.isPickable = false;
  }

  return stationRoots;
}

function rebuildStack(scene, root, count, kind, surfaces) {
  const signature = `${kind}:${Math.min(6, count)}`;
  if (root.metadata?.stackSignature === signature) return;
  root.metadata = { ...(root.metadata || {}), stackSignature: signature };
  for (const child of root.getChildren()) child.dispose(false, false);
  const visible = Math.min(6, count);
  for (let index = 0; index < visible; index += 1) {
    if (kind === "pizza") {
      const pizza = createPizza(
        scene,
        `carry-pizza-${index}`,
        root,
        index * 0.14,
      );
      pizza.scaling.copyFromFloats(0.58, 0.58, 0.58);
    } else {
      box(
        scene,
        `carry-box-${index}`,
        { x: 0.6, y: 0.15, z: 0.42 },
        { x: 0, y: index * 0.17, z: 0 },
        index % 3 === 0
          ? surfaces.dough
          : index % 3 === 1
            ? surfaces.tomato
            : surfaces.cheese,
        root,
      );
    }
  }
}

export async function createPizzaGame(canvas, options = {}) {
  const reducedMotionQuery = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );
  let reducedMotion = reducedMotionQuery.matches;
  const engine = new Engine(canvas, true, {
    adaptToDeviceRatio: false,
    antialias: true,
    preserveDrawingBuffer: false,
    stencil: true,
  });
  engine.setHardwareScalingLevel(
    1 / Math.min(window.devicePixelRatio || 1, 1.5),
  );
  const scene = new Scene(engine);
  scene.clearColor = Color4.FromHexString("#b9e3f2ff");
  scene.ambientColor = new Color3(0.32, 0.31, 0.28);

  const camera = new ArcRotateCamera(
    "pizza-camera",
    Math.PI / 4,
    1.03,
    19,
    new Vector3(0, 0.9, -0.2),
    scene,
  );
  camera.mode = ArcRotateCamera.ORTHOGRAPHIC_CAMERA;
  camera.inputs.clear();

  function resizeCamera() {
    const aspect = Math.max(
      0.5,
      engine.getRenderWidth() / engine.getRenderHeight(),
    );
    const height = aspect < 0.8 ? 15.5 : 11.5;
    camera.orthoTop = height / 2;
    camera.orthoBottom = -height / 2;
    camera.orthoLeft = (-height * aspect) / 2;
    camera.orthoRight = (height * aspect) / 2;
  }
  resizeCamera();

  const hemi = new HemisphericLight(
    "restaurant-sky",
    new Vector3(0, 1, 0),
    scene,
  );
  hemi.intensity = 0.88;
  hemi.groundColor = Color3.FromHexString("#806959");
  const sun = new DirectionalLight(
    "restaurant-sun",
    new Vector3(-0.45, -1, 0.32),
    scene,
  );
  sun.position.copyFromFloats(7, 13, -8);
  sun.intensity = 1.25;
  const ovenLight = new PointLight(
    "oven-warmth",
    new Vector3(1.4, 1.5, -3.5),
    scene,
  );
  ovenLight.diffuse = Color3.FromHexString("#ff9b4a");
  ovenLight.intensity = 0.36;
  ovenLight.range = 7;

  const surfaces = {
    blue: material(scene, "surface-blue", COLORS.blue),
    cheese: material(scene, "surface-cheese", COLORS.cheese),
    cream: material(scene, "surface-cream", COLORS.cream),
    dark: material(scene, "surface-dark", COLORS.dark),
    dough: material(scene, "surface-dough", COLORS.dough),
    floor: material(scene, "surface-floor", COLORS.floor, { shiny: true }),
    gold: material(scene, "surface-gold", COLORS.gold),
    greenGlow: material(scene, "surface-green-glow", COLORS.green, {
      emissive: "#194f2a",
    }),
    grout: material(scene, "surface-grout", "#d5ae7f"),
    mint: material(scene, "surface-mint", COLORS.mint),
    navy: material(scene, "surface-navy", COLORS.navy),
    oven: material(scene, "surface-oven", COLORS.oven, { shiny: true }),
    ovenGlow: material(scene, "surface-oven-glow", "#f26a34", {
      emissive: "#a72f14",
    }),
    red: material(scene, "surface-red", COLORS.red),
    tomato: material(scene, "surface-tomato", COLORS.tomato),
    upgrade: material(scene, "surface-upgrade", COLORS.green, {
      alpha: 0.88,
      emissive: "#174828",
    }),
    white: material(scene, "surface-white", COLORS.white),
    wood: material(scene, "surface-wood", COLORS.wood),
  };

  const world = createWorld();
  const stations = createRestaurant(scene, surfaces, world);
  const player = createPlayer(scene);
  const playerShadow = CreateDisc(
    "player-shadow",
    { radius: 0.48, tessellation: 28 },
    scene,
  );
  playerShadow.rotation.x = Math.PI / 2;
  playerShadow.position.y = 0.015;
  playerShadow.material = material(scene, "shadow", "#4d3f38", { alpha: 0.22 });

  let pendingIntent = null;
  let walking = false;
  let walkClock = 0;
  const agent = createPointAgent({
    boundary: { maximumX: 4.2, maximumZ: 4.8, minimumX: -6.2, minimumZ: -2.1 },
    onArrive() {
      walking = false;
      options.onMovement?.("arrived");
      if (pendingIntent) {
        const intent = pendingIntent;
        pendingIntent = null;
        options.onIntent?.(intent.action, intent.details);
      }
    },
    onMove() {
      walking = true;
    },
    onStart(target) {
      walking = true;
      options.onMovement?.("walking", target);
    },
    position: player.root.position,
    speed: 4.4,
  });

  function moveTo(point, intent = null) {
    pendingIntent = intent;
    agent.moveTo(point);
  }

  function handlePointer(event) {
    if (event.button !== 0) return;
    const pick = scene.pick(scene.pointerX, scene.pointerY);
    if (!pick?.hit || !pick.pickedPoint) return;
    const metadata = pick.pickedMesh?.metadata;
    if (metadata?.intent && metadata.intent !== "move") {
      const station = STATIONS[metadata.details?.stationId];
      if (station) {
        moveTo(station.point, {
          action: metadata.intent,
          details: metadata.details || {},
        });
      }
      return;
    }
    moveTo(pick.pickedPoint);
  }

  function handleKey(event) {
    if (!canvas.matches(":focus")) return;
    const directions = {
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      a: [-1, 0],
      d: [1, 0],
      s: [0, 1],
      w: [0, -1],
    };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    moveTo({
      x: player.root.position.x + direction[0] * 1.2,
      z: player.root.position.z + direction[1] * 1.2,
    });
  }

  canvas.addEventListener("pointerup", handlePointer);
  document.addEventListener("keydown", handleKey);

  const customerModels = new Map();
  let currentState;
  let workerModel;

  function syncCustomers(customers) {
    const ids = new Set(customers.map((customer) => customer.id));
    for (const [id, model] of customerModels) {
      if (!ids.has(id)) {
        model.root.dispose(false, true);
        customerModels.delete(id);
        world.remove(id);
      }
    }
    customers.forEach((customer, index) => {
      let model = customerModels.get(customer.id);
      if (!model) {
        model = createCustomer(scene, customer, index);
        customerModels.set(customer.id, model);
        world.add({ customer, id: customer.id, model, queuePosition: index });
      }
      model.root.position.copyFromFloats(6.1, 0, -0.5 + index * 1.45);
    });
  }

  function syncWorker(count) {
    if (count > 0 && !workerModel) {
      workerModel = createPerson(
        scene,
        "hired-chef",
        {
          hair: "#572d24",
          pants: COLORS.navy,
          shirt: COLORS.green,
          skin: "#d79a70",
        },
        0.72,
      );
      workerModel.root.position.copyFromFloats(-0.2, 0, -3.1);
      const hat = cylinder(
        scene,
        "worker-hat",
        { diameter: 0.48, height: 0.22 },
        { x: 0, y: 2.35, z: 0 },
        surfaces.white,
        workerModel.root,
      );
      hat.scaling.y = 0.75;
      world.add({ id: "hired-chef", model: workerModel, worker: true });
    } else if (count === 0 && workerModel) {
      workerModel.root.dispose(false, true);
      workerModel = undefined;
      world.remove("hired-chef");
    }
  }

  function syncState(state) {
    currentState = state;
    syncCustomers(state.customers);
    syncWorker(state.workerCount);
    const ingredientSets = Math.min(...Object.values(state.ingredients));
    const carriedPizzas = state.prepared + state.readyPizzas;
    rebuildStack(
      scene,
      player.carry,
      carriedPizzas || ingredientSets,
      carriedPizzas ? "pizza" : "ingredients",
      surfaces,
    );
    rebuildStack(
      scene,
      stations.get("serve"),
      state.readyPizzas,
      "pizza",
      surfaces,
    );
    markInteractive(stations.get("serve"), "serve", { stationId: "serve" });
    canvas.dataset.customerCount = String(state.customers.length);
    canvas.dataset.readyPizzas = String(state.readyPizzas);
    canvas.dataset.workerCount = String(state.workerCount);
    canvas.dataset.bakingCount = String(state.baking.length);
  }

  function moveToStation(stationId) {
    const station = STATIONS[stationId];
    if (!station) return false;
    moveTo(station.point, {
      action: station.action,
      details: { stationId },
    });
    canvas.focus({ preventScroll: true });
    return true;
  }

  const resize = () => {
    engine.resize();
    resizeCamera();
  };
  window.addEventListener("resize", resize);
  const handleMotionPreference = (event) => {
    reducedMotion = event.matches;
  };
  reducedMotionQuery.addEventListener("change", handleMotionPreference);

  engine.runRenderLoop(() => {
    const deltaSeconds = Math.min(engine.getDeltaTime() / 1_000, 0.05);
    const wasWalking = walking;
    agent.update(deltaSeconds);
    playerShadow.position.x = player.root.position.x;
    playerShadow.position.z = player.root.position.z;
    if (walking) {
      walkClock += deltaSeconds * 9;
      const swing = reducedMotion ? 0 : Math.sin(walkClock) * 0.42;
      player.leftLeg.rotation.x = swing;
      player.rightLeg.rotation.x = -swing;
      player.leftArm.rotation.x = -swing * 0.7;
      player.rightArm.rotation.x = swing * 0.7;
      const target = agent.target;
      if (target) {
        player.root.rotation.y = Math.atan2(
          target.x - player.root.position.x,
          target.z - player.root.position.z,
        );
      }
    } else if (wasWalking || !reducedMotion) {
      player.leftLeg.rotation.x *= 0.78;
      player.rightLeg.rotation.x *= 0.78;
      player.leftArm.rotation.x *= 0.78;
      player.rightArm.rotation.x *= 0.78;
    }
    if (workerModel && !reducedMotion) {
      const time = performance.now() / 1_000;
      workerModel.root.position.x = -0.4 + Math.sin(time * 0.75) * 1.25;
      workerModel.leftArm.rotation.x = Math.sin(time * 4) * 0.25;
      workerModel.rightArm.rotation.x = -workerModel.leftArm.rotation.x;
    }
    currentState?.customers.forEach((customer, index) => {
      const model = customerModels.get(customer.id);
      if (model && !reducedMotion) {
        model.root.position.y =
          Math.sin(performance.now() / 420 + index) * 0.025;
      }
    });
    canvas.dataset.playerX = player.root.position.x.toFixed(2);
    canvas.dataset.playerZ = player.root.position.z.toFixed(2);
    canvas.dataset.movement = walking ? "walking" : "idle";
    scene.render();
  });

  canvas.dataset.gameReady = "true";
  canvas.dataset.sceneStyle = "sunny-pizzeria";
  canvas.dataset.stationIds = JSON.stringify(Object.keys(STATIONS));
  canvas.dataset.actionAnimation = "idle";
  options.onReady?.();

  return Object.freeze({
    centerPlayer() {
      camera.target.copyFromFloats(
        player.root.position.x,
        0.9,
        player.root.position.z,
      );
      canvas.focus({ preventScroll: true });
    },
    async celebrate(action) {
      canvas.dataset.actionAnimation = action;
      if (!reducedMotion) {
        const originalY = player.root.position.y;
        const started = performance.now();
        await new Promise((resolve) => {
          function frame(now) {
            const progress = Math.min(1, (now - started) / 420);
            player.root.position.y =
              originalY + Math.sin(progress * Math.PI) * 0.2;
            if (progress < 1) requestAnimationFrame(frame);
            else {
              player.root.position.y = originalY;
              resolve();
            }
          }
          requestAnimationFrame(frame);
        });
      }
      canvas.dataset.actionAnimation = "idle";
    },
    dispose() {
      canvas.removeEventListener("pointerup", handlePointer);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", resize);
      reducedMotionQuery.removeEventListener("change", handleMotionPreference);
      world.clear();
      engine.dispose();
    },
    moveToStation,
    syncState,
  });
}
