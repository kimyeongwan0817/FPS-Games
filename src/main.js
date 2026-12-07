import * as THREE from "three";

const categories = [
  { id: "rifle", label: "돌격소총", hud: "ASSAULT RIFLE", names: ["AK-47", "M4A1", "SCAR-L", "HK416", "FAMAS", "AUG", "G36C", "QBZ-95", "FN FAL", "M16A4"], base: { damage: 24, rate: 0.105, mag: 30, reserve: 120, reload: 1.8, spread: 0.012, pellets: 1, color: 0x86927d } },
  { id: "smg", label: "기관단총", hud: "SUBMACHINE GUN", names: ["MP5", "UMP45", "P90", "KRISS Vector", "MP7", "Uzi", "MAC-10", "PP-19 Bizon", "SIG MPX", "vz. 61 Skorpion"], base: { damage: 17, rate: 0.065, mag: 35, reserve: 140, reload: 1.55, spread: 0.022, pellets: 1, color: 0x687d78 } },
  { id: "shotgun", label: "산탄총", hud: "SHOTGUN", names: ["Remington 870", "M1014", "SPAS-12", "AA-12", "Kel-Tec KSG", "Saiga-12", "Benelli M3", "Ithaca 37", "Origin-12", "KS-23"], base: { damage: 10, rate: 0.72, mag: 8, reserve: 40, reload: 2.2, spread: 0.085, pellets: 8, color: 0x9b805f } },
  { id: "sniper", label: "저격소총", hud: "SNIPER RIFLE", names: ["AWP", "M24", "Barrett M82", "Dragunov SVD", "Kar98k", "Mosin-Nagant", "L96A1", "Remington 700", "Arctic Warfare", "CheyTac M200"], base: { damage: 88, rate: 0.92, mag: 5, reserve: 30, reload: 2.4, spread: 0.0015, pellets: 1, color: 0x747f8a } },
  { id: "pistol", label: "권총", hud: "SIDEARM", names: ["Glock 17", "Glock 18C", "USP-S", "Desert Eagle", "Beretta 92FS", "SIG P226", "Five-seveN", "CZ 75", "M1911", "SIG P320"], base: { damage: 28, rate: 0.24, mag: 15, reserve: 75, reload: 1.25, spread: 0.016, pellets: 1, color: 0x888d86 } },
];

const weapons = categories.flatMap((category, categoryIndex) => category.names.map((name, index) => {
  const variation = ((index % 5) - 2);
  return {
    id: `${category.id}-${index}`,
    name,
    category,
    damage: Math.max(8, category.base.damage + variation * (category.id === "sniper" ? 3 : 2)),
    rate: Math.max(0.055, category.base.rate * (1 + variation * 0.035)),
    mag: Math.max(4, category.base.mag + (category.id === "shotgun" ? 0 : (index % 3) * (category.id === "sniper" ? -1 : 2))),
    reserve: category.base.reserve,
    reload: category.base.reload,
    spread: category.base.spread * (1 + Math.max(0, variation) * 0.12),
    pellets: category.base.pellets,
    color: category.base.color,
  };
}));

const ui = {
  category: document.querySelector("#category-select"),
  weapon: document.querySelector("#weapon-select"),
  startCategory: document.querySelector("#start-category-select"),
  startWeapon: document.querySelector("#start-weapon-select"),
  weaponName: document.querySelector("#weapon-name"),
  weaponCategory: document.querySelector("#weapon-category"),
  ammo: document.querySelector("#ammo-value"),
  reserve: document.querySelector("#reserve-value"),
  mag: document.querySelector("#mag-value"),
  reserveCaption: document.querySelector("#reserve-caption"),
  damage: document.querySelector("#damage-stat"),
  rate: document.querySelector("#rate-stat"),
  health: document.querySelector("#health-value"),
  healthMeter: document.querySelector("#health-meter"),
  armor: document.querySelector("#armor-value"),
  score: document.querySelector("#score-value"),
  blueScore: document.querySelector("#blue-score"),
  redScore: document.querySelector("#red-score"),
  start: document.querySelector("#start-screen"),
  pause: document.querySelector("#pause-screen"),
  hit: document.querySelector("#hit-marker"),
  status: document.querySelector("#status-message"),
  damageFlash: document.querySelector("#damage-flash"),
};

for (const category of categories) {
  const option = document.createElement("option");
  option.value = category.id;
  option.textContent = category.label;
  ui.category.append(option);
}

let activeWeapon = weapons.find((weapon) => weapon.id === "rifle-1");
let magazine = activeWeapon.mag;
let reserveAmmo = activeWeapon.reserve;
let health = 100;
let armor = 50;
let kills = 0;
const teamScores = { blue: 0, red: 0 };
let playing = false;
let playerDead = false;
let playerRespawnTimer = 0;
let matchEnded = false;
let crouching = false;
let crouchBlend = 0;
let sprinting = false;
let lastDamageAt = -Infinity;
let playerAnimTime = 0;
let reloading = false;
let lastShot = 0;
let reloadTimeout;
let hitTimeout;
let messageTimeout;
let damageTimeout;
let playerVelocityY = 0;
let isGrounded = true;
let yaw = 0;
let pitch = 0;
const keys = new Set();
const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
const playerPosition = new THREE.Vector3(0, 1.7, 11);
const enemies = [];
const enemyTargets = [];
const colliders = [];
const effects = [];
const arenaBounds = 19;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x75837d);
scene.fog = new THREE.Fog(0x75837d, 32, 90);

const camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.08, 130);
camera.position.copy(playerPosition);
scene.add(camera);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
document.querySelector("#viewport").append(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xc8d7ce, 0x333832, 2.0));
const sun = new THREE.DirectionalLight(0xffe6bf, 3.4);
sun.position.set(-15, 24, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -28;
sun.shadow.camera.right = 28;
sun.shadow.camera.top = 28;
sun.shadow.camera.bottom = -28;
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(48, 48),
  new THREE.MeshStandardMaterial({ color: 0x68736b, roughness: 0.94 }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(48, 48, 0x9aa48d, 0x7d897d);
grid.position.y = 0.012;
grid.material.transparent = true;
grid.material.opacity = 0.19;
scene.add(grid);

function addBox(name, x, y, z, width, height, depth, color, solid = true) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color, roughness: 0.88 }),
  );
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  if (solid) colliders.push({ minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2, mesh });
  return mesh;
}

function addCylinder(x, z, radius, height, color) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, 12),
    new THREE.MeshStandardMaterial({ color, roughness: 0.8 }),
  );
  mesh.position.set(x, height / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  colliders.push({ minX: x - radius, maxX: x + radius, minZ: z - radius, maxZ: z + radius, mesh });
}

for (const [x, z, width, depth] of [
  [0, -23.5, 48, 1], [0, 23.5, 48, 1], [-23.5, 0, 1, 48], [23.5, 0, 1, 48],
]) addBox("perimeter wall", x, 2, z, width, 4, depth, 0x39443e);

// Low cover, shipping containers, and central structures create several combat lanes.
addBox("container", -10, 1.15, -8, 8, 2.3, 3.4, 0x65746b);
addBox("container", 10, 1.15, 8, 8, 2.3, 3.4, 0x776b57);
addBox("container", 8.5, 1.15, -10, 5, 2.3, 3.4, 0x596c67);
addBox("central barrier", 0, 0.8, 0, 7.5, 1.6, 1.2, 0x858272);
addBox("north cover", -1, 0.62, -8.5, 5.2, 1.24, 1.2, 0x837b65);
addBox("south cover", 1, 0.62, 8.5, 5.2, 1.24, 1.2, 0x837b65);
addBox("west barricade", -14, 0.55, 3, 1.3, 1.1, 5.5, 0x8c8774);
addBox("east barricade", 14, 0.55, -3, 1.3, 1.1, 5.5, 0x8c8774);
addBox("crate", -16, 0.7, -13, 2.2, 1.4, 2.2, 0x786d57);
addBox("crate", 16, 0.7, 13, 2.2, 1.4, 2.2, 0x786d57);
addBox("crate", 15, 0.6, -15, 2, 1.2, 2, 0x6a715f);
addBox("crate", -15, 0.6, 15, 2, 1.2, 2, 0x6a715f);
for (const [x, z] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) addCylinder(x, z, 0.6, 3.4, 0x505c55);

const weaponRig = new THREE.Group();
camera.add(weaponRig);
const gunMaterial = new THREE.MeshStandardMaterial({ color: 0x303a36, roughness: 0.42, metalness: 0.62 });
const accentMaterial = new THREE.MeshStandardMaterial({ color: activeWeapon.color, roughness: 0.52, metalness: 0.36 });
function makeGunModel() {
  weaponRig.clear();
  const sleeveMaterial = new THREE.MeshStandardMaterial({ color: 0x334857, roughness: 0.9 });
  const gloveMaterial = new THREE.MeshStandardMaterial({ color: 0x202728, roughness: 0.9 });
  const leftSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.3, 4, 8), sleeveMaterial);
  leftSleeve.position.set(-0.2, -0.22, -0.16);
  leftSleeve.rotation.z = -0.62;
  const rightSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.3, 4, 8), sleeveMaterial);
  rightSleeve.position.set(0.17, -0.22, -0.08);
  rightSleeve.rotation.z = 0.58;
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), gloveMaterial);
  leftHand.position.set(-0.075, -0.09, -0.35);
  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), gloveMaterial);
  rightHand.position.set(0.08, -0.1, -0.24);
  weaponRig.add(leftSleeve, rightSleeve, leftHand, rightHand);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.16, 0.48), gunMaterial);
  body.position.set(0, 0, -0.02);
  weaponRig.add(body);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.36, 8), gunMaterial);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.025, -0.39);
  weaponRig.add(barrel);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.21), accentMaterial);
  top.position.set(0, 0.105, -0.09);
  weaponRig.add(top);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.19, 0.12), gunMaterial);
  grip.position.set(0, -0.15, 0.04);
  grip.rotation.x = -0.25;
  weaponRig.add(grip);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.2), accentMaterial);
  stock.position.set(0, 0, 0.3);
  weaponRig.add(stock);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffc867 }));
  muzzle.position.set(0, 0.025, -0.58);
  muzzle.visible = false;
  muzzle.name = "muzzle";
  weaponRig.add(muzzle);
  weaponRig.position.set(0.34, -0.29, -0.55);
  weaponRig.rotation.set(-0.02, -0.04, -0.02);
}
makeGunModel();

const playerLegRig = new THREE.Group();
playerLegRig.position.set(0, -0.62, -1.05);
camera.add(playerLegRig);
const playerPantsMaterial = new THREE.MeshStandardMaterial({ color: 0x29495d, roughness: 0.9 });
const playerKneeMaterial = new THREE.MeshStandardMaterial({ color: 0x1d303b, roughness: 0.85 });
const playerBootMaterial = new THREE.MeshStandardMaterial({ color: 0x151b1d, roughness: 0.92 });
const playerLegJoints = [];
for (const side of [-1, 1]) {
  const leg = new THREE.Group();
  leg.position.x = side * 0.16;
  const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.42, 4, 8), playerPantsMaterial);
  thigh.position.y = -0.2;
  const kneeJoint = new THREE.Group();
  kneeJoint.position.y = -0.47;
  const knee = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), playerKneeMaterial);
  const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.3, 4, 8), playerPantsMaterial);
  shin.position.y = -0.19;
  const boot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.3), playerBootMaterial);
  boot.position.set(0, -0.34, -0.055);
  kneeJoint.add(knee, shin, boot);
  leg.add(thigh, kneeJoint);
  for (const part of [thigh, knee, shin, boot]) {
    part.castShadow = true;
    part.receiveShadow = true;
  }
  playerLegRig.add(leg);
  playerLegJoints.push({ root: leg, knee: kneeJoint, phase: side === -1 ? 0 : Math.PI });
}

const fbiPatch = (() => {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  context.fillStyle = "#101925";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "#d4d8dc";
  context.lineWidth = 5;
  context.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  context.fillStyle = "#f4f5f2";
  context.font = "bold 74px Arial";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("FBI", canvas.width / 2, canvas.height / 2 + 3);
  return new THREE.CanvasTexture(canvas);
})();

function makeTeamLabel(text, fill, border) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 80;
  const context = canvas.getContext("2d");
  context.fillStyle = fill;
  context.fillRect(3, 3, 250, 74);
  context.strokeStyle = border;
  context.lineWidth = 6;
  context.strokeRect(4, 4, 248, 72);
  context.fillStyle = "#ffffff";
  context.font = "bold 34px Arial";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, 128, 41);
  return new THREE.CanvasTexture(canvas);
}

const teamMarkerTextures = {
  blue: makeTeamLabel("BLUE TEAM", "#0b3d73", "#66baff"),
  red: makeTeamLabel("FBI TEAM", "#681e26", "#ff786e"),
};

function makeEnemy(index, x, z, team) {
  const group = new THREE.Group();
  const upperBody = new THREE.Group();
  const isFbi = team === "red";
  const uniform = new THREE.MeshStandardMaterial({ color: isFbi ? 0x172231 : 0x276b9a, roughness: 0.86 });
  const armorMaterial = new THREE.MeshStandardMaterial({ color: isFbi ? 0x202c3a : 0x18517c, roughness: 0.78 });
  const skinMaterial = new THREE.MeshStandardMaterial({ color: [0xb87855, 0xd29a73, 0x8c5c46, 0xc38567][index % 4], roughness: 0.85 });
  const bootMaterial = new THREE.MeshStandardMaterial({ color: 0x171b1c, roughness: 0.92 });
  const teamColor = isFbi ? 0xf04448 : 0x28a8ff;
  const teamMaterial = new THREE.MeshStandardMaterial({ color: teamColor, emissive: teamColor, emissiveIntensity: 0.24, roughness: 0.55 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.62, 5, 10), uniform);
  torso.position.y = 1.17;
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.55, 0.25), armorMaterial);
  vest.position.set(0, 1.18, -0.075);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.15, 10), skinMaterial);
  neck.position.y = 1.68;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.215, 14, 12), skinMaterial);
  head.position.y = 1.85;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.235, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.57), armorMaterial);
  helmet.position.y = 1.94;
  const helmetBand = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.045, 0.28), isFbi
    ? new THREE.MeshStandardMaterial({ color: 0x273c58, roughness: 0.6 })
    : new THREE.MeshStandardMaterial({ color: 0x638da5, roughness: 0.6 }));
  helmetBand.position.set(0, 1.94, -0.105);
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.105), new THREE.MeshBasicMaterial({ map: fbiPatch }));
  patch.position.set(0.19, 1.31, -0.211);
  patch.rotation.y = Math.PI;
  patch.visible = isFbi;
  const teamMark = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.025), teamMaterial);
  teamMark.position.set(-0.2, 1.32, -0.205);

  const parts = [torso, vest, neck, head, helmet, helmetBand, patch, teamMark];
  const upperParts = [torso, vest, neck, head, helmet, helmetBand, patch, teamMark];
  const legs = [];
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.32, 1.38, 0);
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.32, 4, 8), uniform);
    upperArm.position.set(side * 0.045, -0.16, 0);
    upperArm.rotation.z = side * -0.12;
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.3, 4, 8), uniform);
    forearm.position.set(side * 0.12, -0.39, -0.12);
    forearm.rotation.x = -0.4;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), bootMaterial);
    hand.position.set(side * 0.14, -0.52, -0.23);
    const armband = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.085, 0.19), teamMaterial);
    armband.position.set(side * 0.055, -0.15, -0.018);
    arm.add(upperArm, forearm, hand, armband);
    upperParts.push(arm);
    parts.push(upperArm, forearm, hand, armband);
    arms.push(arm);

    const leg = new THREE.Group();
    leg.position.set(side * 0.17, 0.9, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.42, 4, 8), uniform);
    thigh.position.y = -0.2;
    const kneeJoint = new THREE.Group();
    kneeJoint.position.y = -0.48;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), armorMaterial);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.27, 4, 8), uniform);
    shin.position.y = -0.2;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.34), bootMaterial);
    boot.position.set(0, -0.35, -0.075);
    kneeJoint.add(knee, shin, boot);
    leg.add(thigh, kneeJoint);
    group.add(leg);
    legs.push({ root: leg, knee: kneeJoint, phase: side === -1 ? 0 : Math.PI });
    parts.push(thigh, knee, shin, boot);
  }
  for (const part of parts) {
    part.castShadow = true;
    part.receiveShadow = true;
  }
  upperBody.add(...upperParts);
  group.add(upperBody);
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.65), gunMaterial);
  gun.position.set(0.34, 1.15, -0.34);
  gun.rotation.x = -0.04;
  gun.castShadow = true;
  upperBody.add(gun);
  const marker = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.33), new THREE.MeshBasicMaterial({
    map: teamMarkerTextures[team], transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
  marker.position.y = 2.8;
  marker.renderOrder = 2;
  group.add(marker);
  group.position.set(x, 0, z);
  group.userData = { index, team, health: 100, alive: true, cooldown: 0.6 + index * 0.2, respawn: 0, strafe: index % 2 ? 1 : -1, crouchTimer: 2 + index * 0.3, crouched: false, animTime: index };
  scene.add(group);
  const bot = { group, parts, legs, arms, upperBody, marker, spawn: new THREE.Vector3(x, 0, z), data: group.userData };
  for (const part of bot.parts) {
    part.userData.bot = bot;
    enemyTargets.push(part);
  }
  enemies.push(bot);
}

makeEnemy(0, -16, 7, "blue");
makeEnemy(1, -12, 13, "blue");
makeEnemy(2, 12, 13, "blue");
makeEnemy(3, 16, 7, "blue");
makeEnemy(4, -15, -15, "red");
makeEnemy(5, -7, -17, "red");
makeEnemy(6, 0, -17, "red");
makeEnemy(7, 7, -17, "red");
makeEnemy(8, 15, -15, "red");

function updateWeaponSelector() {
  const selectedCategory = ui.category.value || categories[0].id;
  const category = categories.find((item) => item.id === selectedCategory);
  ui.weapon.replaceChildren();
  for (const weapon of weapons.filter((item) => item.category.id === category.id)) {
    const option = document.createElement("option");
    option.value = weapon.id;
    option.textContent = weapon.name;
    ui.weapon.append(option);
  }
  const match = [...ui.weapon.options].find((option) => option.value === activeWeapon.id);
  if (match) ui.weapon.value = activeWeapon.id;
  else selectWeapon(weapons.find((item) => item.category.id === category.id));
}

function updateStartWeaponSelector(categoryId = ui.startCategory.value) {
  const category = categories.find((item) => item.id === categoryId) || categories[0];
  ui.startWeapon.replaceChildren();
  for (const weapon of weapons.filter((item) => item.category.id === category.id)) {
    const option = document.createElement("option");
    option.value = weapon.id;
    option.textContent = weapon.name;
    ui.startWeapon.append(option);
  }
  if ([...ui.startWeapon.options].some((option) => option.value === activeWeapon.id && category.id === activeWeapon.category.id)) {
    ui.startWeapon.value = activeWeapon.id;
  }
}

function selectWeapon(weapon) {
  if (!weapon) return;
  activeWeapon = weapon;
  magazine = weapon.mag;
  reserveAmmo = weapon.reserve;
  reloading = false;
  clearTimeout(reloadTimeout);
  if (ui.category.value !== weapon.category.id) ui.category.value = weapon.category.id;
  if (![...ui.weapon.options].some((option) => option.value === weapon.id)) updateWeaponSelector();
  ui.weapon.value = weapon.id;
  ui.startCategory.value = weapon.category.id;
  if (![...ui.startWeapon.options].some((option) => option.value === weapon.id)) updateStartWeaponSelector(weapon.category.id);
  ui.startWeapon.value = weapon.id;
  ui.weaponName.textContent = weapon.name.toUpperCase();
  ui.weaponCategory.textContent = weapon.category.hud;
  ui.damage.textContent = weapon.damage;
  ui.rate.textContent = `${weapon.rate.toFixed(2)}s`;
  accentMaterial.color.setHex(weapon.color);
  makeGunModel();
  updateAmmo();
}

function updateAmmo() {
  ui.ammo.textContent = magazine;
  ui.reserve.textContent = reserveAmmo;
  ui.mag.textContent = activeWeapon.mag;
  ui.reserveCaption.textContent = reserveAmmo;
}

ui.category.addEventListener("change", updateWeaponSelector);
ui.weapon.addEventListener("change", () => selectWeapon(weapons.find((weapon) => weapon.id === ui.weapon.value)));
for (const category of categories) {
  const option = document.createElement("option");
  option.value = category.id;
  option.textContent = category.label;
  ui.startCategory.append(option);
}
ui.startCategory.value = activeWeapon.category.id;
updateStartWeaponSelector();
ui.startCategory.addEventListener("change", () => {
  updateStartWeaponSelector();
  const firstWeapon = weapons.find((weapon) => weapon.category.id === ui.startCategory.value);
  selectWeapon(firstWeapon);
});
ui.startWeapon.addEventListener("change", () => selectWeapon(weapons.find((weapon) => weapon.id === ui.startWeapon.value)));
updateWeaponSelector();
selectWeapon(activeWeapon);

function showMessage(message, duration = 1100) {
  ui.status.textContent = message;
  clearTimeout(messageTimeout);
  messageTimeout = setTimeout(() => { ui.status.textContent = ""; }, duration);
}

function showHit() {
  ui.hit.classList.add("visible");
  clearTimeout(hitTimeout);
  hitTimeout = setTimeout(() => ui.hit.classList.remove("visible"), 110);
}

function spawnTracer(start, end, color = 0xe7d69e) {
  const geometry = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 });
  const line = new THREE.Line(geometry, material);
  scene.add(line);
  effects.push({ object: line, material, life: 0.075 });
}

function fireWeapon() {
  const now = performance.now() / 1000;
  if (!playing || playerDead || matchEnded || reloading || now - lastShot < activeWeapon.rate) return;
  if (magazine <= 0) {
    showMessage("탄창이 비었습니다 · R 키로 재장전");
    return;
  }
  lastShot = now;
  magazine--;
  updateAmmo();
  weaponRig.position.z = -0.5;
  weaponRig.rotation.x = -0.06;
  const muzzle = weaponRig.getObjectByName("muzzle");
  if (muzzle) {
    muzzle.visible = true;
    setTimeout(() => { if (muzzle.parent) muzzle.visible = false; }, 45);
  }
  const hitDamage = new Map();
  const targets = enemyTargets.filter((part) => part.userData.bot.data.alive);
  const shotObjects = [...targets, ...colliders.map((item) => item.mesh)];
  for (let pellet = 0; pellet < activeWeapon.pellets; pellet++) {
    raycaster.setFromCamera(new THREE.Vector2(
      pellet === 0 ? 0 : (Math.random() - 0.5) * activeWeapon.spread,
      pellet === 0 ? 0 : (Math.random() - 0.5) * activeWeapon.spread,
    ), camera);
    raycaster.far = 90;
    const hit = raycaster.intersectObjects(shotObjects, false)[0];
    if (hit) {
      spawnTracer(camera.getWorldPosition(new THREE.Vector3()), hit.point, activeWeapon.category.id === "sniper" ? 0xc7e6ff : 0xe7d69e);
      const bot = hit.object.userData.bot;
      if (bot && bot.data.team === "red" && bot.data.alive) {
        hitDamage.set(bot, (hitDamage.get(bot) || 0) + activeWeapon.damage);
      }
    }
  }
  for (const [bot, damage] of hitDamage) {
    applyBotDamage(bot, damage, "blue", true);
    showHit();
  }
}

function reload() {
  if (!playing || playerDead || reloading || magazine === activeWeapon.mag || reserveAmmo <= 0) return;
  reloading = true;
  showMessage("재장전 중…", activeWeapon.reload * 1000);
  reloadTimeout = setTimeout(() => {
    if (!playing) { reloading = false; return; }
    const needed = activeWeapon.mag - magazine;
    const loaded = Math.min(needed, reserveAmmo);
    magazine += loaded;
    reserveAmmo -= loaded;
    reloading = false;
    updateAmmo();
  }, activeWeapon.reload * 1000);
}

function updateScoreboard() {
  ui.blueScore.textContent = String(teamScores.blue).padStart(2, "0");
  ui.redScore.textContent = String(teamScores.red).padStart(2, "0");
}

function awardPoint(team) {
  if (matchEnded) return;
  teamScores[team]++;
  updateScoreboard();
  if (teamScores[team] >= 50) finishMatch(team);
}

function finishMatch(winner) {
  matchEnded = true;
  playing = false;
  document.exitPointerLock?.();
  document.querySelector("#start-title").innerHTML = `${winner === "blue" ? "BLUE TEAM" : "FBI TEAM"}<br /><em>WINS</em>`;
  document.querySelector("#start-description").textContent = `최종 스코어 ${teamScores.blue} : ${teamScores.red} · ${winner === "blue" ? "아군 팀" : "FBI 팀"} 승리`;
  document.querySelector("#start-button-label").textContent = "다시 경기";
  ui.start.classList.remove("hidden");
}

function applyBotDamage(bot, amount, attackingTeam, playerKill = false) {
  if (!bot.data.alive || bot.data.team === attackingTeam || matchEnded) return;
  bot.data.health -= amount;
  if (bot.data.health <= 0) eliminate(bot, attackingTeam, playerKill);
}

function eliminate(bot, attackingTeam, playerKill = false) {
  if (!bot.data.alive) return;
  bot.data.alive = false;
  bot.data.respawn = 3.5;
  bot.group.visible = false;
  if (attackingTeam === "blue") {
    if (bot.data.team === "red" && playerKill) {
      magazine = activeWeapon.mag;
      updateAmmo();
    }
    awardPoint("blue");
    showMessage(playerKill && bot.data.team === "red"
      ? "적 전투원 제거 · 탄창 보충 · BLUE +1"
      : "적 전투원 제거 · BLUE +1", 1100);
    if (bot.data.team === "red") {
      kills++;
      ui.score.textContent = String(kills).padStart(2, "0");
    }
  } else {
    awardPoint("red");
    showMessage("아군 전투원 전투 불능 · RED +1", 900);
  }
}

function respawn(bot) {
  bot.data.alive = true;
  bot.data.health = 100;
  bot.group.position.copy(bot.spawn);
  bot.group.visible = true;
}

function canMove(x, z, radius = 0.34) {
  if (Math.abs(x) > arenaBounds || Math.abs(z) > arenaBounds) return false;
  return !colliders.some(({ minX, maxX, minZ, maxZ }) =>
    x + radius > minX && x - radius < maxX && z + radius > minZ && z - radius < maxZ);
}

function updatePlayer(delta) {
  if (!playing || matchEnded) return;
  if (playerDead) {
    playerRespawnTimer -= delta;
    if (playerRespawnTimer <= 0) {
      playerDead = false;
      crouching = false;
      crouchBlend = 0;
      health = 100;
      armor = 50;
      playerPosition.set(0, 1.7, 17);
      camera.position.copy(playerPosition);
      ui.health.textContent = health;
      ui.healthMeter.style.width = "100%";
      ui.armor.textContent = armor;
      showMessage("아군 기지에서 재투입", 1200);
    }
    return;
  }
  if (health < 100 && performance.now() / 1000 - lastDamageAt >= 5) {
    health = Math.min(100, health + 32 * delta);
    ui.health.textContent = Math.ceil(health);
    ui.healthMeter.style.width = `${health}%`;
  }
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const movement = new THREE.Vector3();
  if (keys.has("KeyW")) movement.add(forward);
  if (keys.has("KeyS")) movement.sub(forward);
  if (keys.has("KeyD")) movement.add(right);
  if (keys.has("KeyA")) movement.sub(right);
  const targetCrouchBlend = crouching ? 1 : 0;
  crouchBlend = THREE.MathUtils.lerp(crouchBlend, targetCrouchBlend, Math.min(1, delta * 12));
  const speed = crouching ? 2.45 : (sprinting ? 8.4 : 5.5);
  if (movement.lengthSq()) {
    movement.normalize().multiplyScalar(speed * delta);
    const nextX = playerPosition.x + movement.x;
    const nextZ = playerPosition.z + movement.z;
    if (canMove(nextX, playerPosition.z)) playerPosition.x = nextX;
    if (canMove(playerPosition.x, nextZ)) playerPosition.z = nextZ;
  }
  const groundHeight = crouching ? 1.12 : 1.7;
  if (isGrounded) {
    playerPosition.y = THREE.MathUtils.lerp(playerPosition.y, groundHeight, Math.min(1, delta * 12));
  } else {
    playerVelocityY -= 19 * delta;
    playerPosition.y += playerVelocityY * delta;
    if (playerPosition.y <= groundHeight) {
      playerPosition.y = groundHeight;
      playerVelocityY = 0;
      isGrounded = true;
    }
  }
  camera.position.copy(playerPosition);
  camera.rotation.order = "YXZ";
  camera.rotation.set(pitch, yaw, 0);
  const moving = movement.lengthSq() > 0;
  playerAnimTime += delta * (moving ? (sprinting && !crouching ? 13 : 9) : 2);
  for (const leg of playerLegJoints) {
    const stride = moving ? Math.sin(playerAnimTime + leg.phase) : 0;
    leg.root.rotation.x = stride * (crouchBlend ? 0.28 : (sprinting ? 0.62 : 0.44)) + crouchBlend * 0.16;
    leg.knee.rotation.x = crouchBlend * 0.95 + Math.max(0, -stride) * (moving ? 0.3 : 0);
  }
  const bobRate = sprinting && !crouching ? 0.017 : 0.012;
  weaponRig.position.x = 0.34 + (moving ? Math.sin(performance.now() * bobRate) * (sprinting ? 0.014 : 0.008) : 0);
  weaponRig.position.y = -0.29 - crouchBlend * 0.1 + (moving ? Math.abs(Math.cos(performance.now() * bobRate)) * (sprinting ? 0.015 : 0.009) : 0);
  playerLegRig.position.y = -0.62 - crouchBlend * 0.05;
  weaponRig.position.z = THREE.MathUtils.lerp(weaponRig.position.z, -0.55, Math.min(1, delta * 16));
  weaponRig.rotation.x = THREE.MathUtils.lerp(weaponRig.rotation.x, -0.02, Math.min(1, delta * 14));
}

const enemyRay = new THREE.Raycaster();
const enemyDirection = new THREE.Vector3();
const aiTargets = [];
const inverseBotRotation = new THREE.Quaternion();
function animateBot(bot, delta, moving) {
  const { data } = bot;
  data.animTime += delta * (moving ? 8.5 : 2);
  const crouch = data.crouched ? 1 : 0;
  bot.upperBody.position.y = THREE.MathUtils.lerp(bot.upperBody.position.y, -0.15 * crouch, Math.min(1, delta * 8));
  bot.upperBody.rotation.x = THREE.MathUtils.lerp(bot.upperBody.rotation.x, 0.1 * crouch, Math.min(1, delta * 8));
  for (const leg of bot.legs) {
    const stride = moving ? Math.sin(data.animTime + leg.phase) : 0;
    leg.root.rotation.x = stride * (crouch ? 0.3 : 0.52) + crouch * 0.16;
    leg.knee.rotation.x = crouch * 0.95 + Math.max(0, -stride) * (moving ? 0.28 : 0);
  }
  for (let index = 0; index < bot.arms.length; index++) {
    const arm = bot.arms[index];
    const swing = moving ? Math.sin(data.animTime + (index === 0 ? Math.PI : 0)) * 0.11 : 0;
    arm.rotation.x = THREE.MathUtils.lerp(arm.rotation.x, swing + crouch * -0.08, Math.min(1, delta * 10));
  }
  inverseBotRotation.copy(bot.group.quaternion).invert();
  bot.marker.quaternion.copy(inverseBotRotation).multiply(camera.quaternion);
}

function getCombatTargets() {
  aiTargets.length = 0;
  for (const bot of enemies) {
    if (bot.data.alive) aiTargets.push({ team: bot.data.team, position: bot.group.position, bot });
  }
  if (!playerDead && health > 0) aiTargets.push({ team: "blue", position: playerPosition, player: true });
  return aiTargets;
}

function updateEnemies(delta) {
  const targets = getCombatTargets();
  for (const bot of enemies) {
    if (!bot.data.alive) {
      bot.data.respawn -= delta;
      if (bot.data.respawn <= 0) respawn(bot);
      continue;
    }
    const position = bot.group.position;
    const previousX = position.x;
    const previousZ = position.z;
    let target;
    let distance = Infinity;
    for (const candidate of targets) {
      if (candidate.team === bot.data.team || candidate.bot === bot) continue;
      const candidateDistance = position.distanceTo(candidate.position);
      if (candidateDistance < distance) {
        target = candidate;
        distance = candidateDistance;
      }
    }
    if (!target || matchEnded) continue;
    const dx = target.position.x - position.x;
    const dz = target.position.z - position.z;
    if (distance > 7) {
      const step = Math.min(delta * 2.7, (distance - 5.5) * delta * 0.7);
      const nx = position.x + dx / distance * step;
      const nz = position.z + dz / distance * step;
      if (canMove(nx, position.z, 0.43)) position.x = nx;
      if (canMove(position.x, nz, 0.43)) position.z = nz;
    } else {
      const sideX = -dz / Math.max(distance, 0.01) * bot.data.strafe * delta * 1.15;
      const sideZ = dx / Math.max(distance, 0.01) * bot.data.strafe * delta * 1.15;
      if (canMove(position.x + sideX, position.z + sideZ, 0.43)) {
        position.x += sideX;
        position.z += sideZ;
      } else bot.data.strafe *= -1;
    }
    bot.data.crouchTimer -= delta;
    if (bot.data.crouchTimer <= 0) {
      bot.data.crouched = Math.random() < 0.42;
      bot.data.crouchTimer = bot.data.crouched ? 1.1 + Math.random() * 1.5 : 1.7 + Math.random() * 2.5;
    }
    bot.group.rotation.y = Math.atan2(-dx, -dz);
    animateBot(bot, delta, Math.abs(position.x - previousX) + Math.abs(position.z - previousZ) > 0.001);
    bot.data.cooldown -= delta;
    if (bot.data.cooldown <= 0 && distance < 30) {
      bot.data.cooldown = 0.65 + Math.random() * 0.45;
      const origin = new THREE.Vector3(position.x, 1.5, position.z);
      const targetHeight = target.player ? 1.2 : 1.05;
      enemyDirection.set(target.position.x - origin.x, targetHeight - origin.y, target.position.z - origin.z).normalize();
      enemyRay.set(origin, enemyDirection);
      enemyRay.far = distance;
      const wallHit = enemyRay.intersectObjects(colliders.map((item) => item.mesh), false)[0];
      if (!wallHit || wallHit.distance > distance - 0.5) {
        const aimPoint = new THREE.Vector3(target.position.x, targetHeight, target.position.z);
        spawnTracer(origin, aimPoint, bot.data.team === "red" ? 0xff715d : 0x7dbaff);
        const chance = THREE.MathUtils.clamp(0.75 - distance * 0.018, 0.25, 0.68);
        if (Math.random() < chance) {
          const damage = 8 + Math.floor(Math.random() * 5);
          if (target.player) damagePlayer(damage);
          else applyBotDamage(target.bot, damage, bot.data.team);
        }
      }
    }
  }
}

function damagePlayer(amount) {
  if (!playing || playerDead || matchEnded) return;
  const absorbed = Math.min(armor, Math.ceil(amount * 0.55));
  armor -= absorbed;
  const healthDamage = amount - absorbed;
  health = Math.max(0, health - healthDamage);
  if (healthDamage > 0) lastDamageAt = performance.now() / 1000;
  ui.armor.textContent = armor;
  ui.health.textContent = health;
  ui.healthMeter.style.width = `${health}%`;
  ui.damageFlash.style.opacity = "1";
  clearTimeout(damageTimeout);
  damageTimeout = setTimeout(() => { ui.damageFlash.style.opacity = "0"; }, 140);
  if (health <= 0) {
    playerDead = true;
    playerRespawnTimer = 3;
    awardPoint("red");
    showMessage("전투 불능 · RED +1 · 3초 후 재투입", 3000);
  }
}

function beginGame() {
  if (matchEnded) resetMatch();
  ui.start.classList.add("hidden");
  ui.pause.classList.add("hidden");
  renderer.domElement.requestPointerLock?.();
}

function resetMatch() {
  matchEnded = false;
  teamScores.blue = 0;
  teamScores.red = 0;
  kills = 0;
  health = 100;
  armor = 50;
  playerDead = false;
  playerRespawnTimer = 0;
  crouching = false;
  crouchBlend = 0;
  sprinting = false;
  lastDamageAt = -Infinity;
  playerPosition.set(0, 1.7, 17);
  camera.position.copy(playerPosition);
  camera.rotation.set(pitch, yaw, 0);
  ui.health.textContent = health;
  ui.healthMeter.style.width = "100%";
  ui.armor.textContent = armor;
  ui.score.textContent = "00";
  updateScoreboard();
  for (const bot of enemies) {
    bot.data.alive = true;
    bot.data.health = 100;
    bot.data.respawn = 0;
    bot.data.cooldown = 1 + Math.random();
    bot.group.position.copy(bot.spawn);
    bot.group.visible = true;
  }
  selectWeapon(activeWeapon);
  document.querySelector("#start-title").innerHTML = "IRON<br /><em>SIGHT</em>";
  document.querySelector("#start-description").textContent = "무장을 선택하고 5대5 팀 데스매치에 참가하세요.";
  document.querySelector("#start-button-label").textContent = "전투 시작";
}

function resumeGame() {
  ui.pause.classList.add("hidden");
  renderer.domElement.requestPointerLock?.();
}

document.querySelector("#start-button").addEventListener("click", beginGame);
document.querySelector("#resume-button").addEventListener("click", resumeGame);
document.querySelector("#pause-button").addEventListener("click", () => {
  if (playing) document.exitPointerLock?.();
  else if (!ui.start.classList.contains("hidden")) beginGame();
});

document.addEventListener("pointerlockchange", () => {
  playing = !matchEnded && document.pointerLockElement === renderer.domElement;
  if (playing) ui.pause.classList.add("hidden");
  else if (!matchEnded && ui.start.classList.contains("hidden") && health > 0) ui.pause.classList.remove("hidden");
});

document.addEventListener("mousemove", (event) => {
  if (!playing) return;
  yaw -= event.movementX * 0.0022;
  pitch -= event.movementY * 0.0022;
  pitch = THREE.MathUtils.clamp(pitch, -1.42, 1.42);
});

document.addEventListener("mousedown", (event) => {
  if (event.button === 0) fireWeapon();
  if (event.button === 2 && playing && !playerDead) crouching = !crouching;
});
document.addEventListener("contextmenu", (event) => event.preventDefault());

document.addEventListener("keydown", (event) => {
  keys.add(event.code);
  if ((event.code === "ShiftLeft" || event.code === "ShiftRight") && playing && !playerDead && !event.repeat) {
    sprinting = !sprinting;
  }
  if (event.code === "KeyR") reload();
  if ((event.code === "Space") && playing && isGrounded && !crouching && !playerDead) {
    playerVelocityY = 7.1;
    isGrounded = false;
    event.preventDefault();
  }
  if (event.code === "Escape" && playing) document.exitPointerLock?.();
  if (event.code === "KeyQ" && playing) {
    const currentIndex = weapons.findIndex((weapon) => weapon.id === activeWeapon.id);
    selectWeapon(weapons[(currentIndex + 1) % weapons.length]);
  }
});
document.addEventListener("keyup", (event) => keys.delete(event.code));
window.addEventListener("blur", () => {
  keys.clear();
  crouching = false;
  sprinting = false;
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.04);
  updatePlayer(delta);
  if (playing) updateEnemies(delta);
  for (let index = effects.length - 1; index >= 0; index--) {
    const effect = effects[index];
    effect.life -= delta;
    effect.material.opacity = Math.max(0, effect.life / 0.075);
    if (effect.life <= 0) {
      scene.remove(effect.object);
      effect.object.geometry.dispose();
      effect.material.dispose();
      effects.splice(index, 1);
    }
  }
  renderer.render(scene, camera);
}
animate();
