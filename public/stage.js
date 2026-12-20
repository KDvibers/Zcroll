// The 3D stage shared by all cards. A card gets `kit` and builds its scene from ready parts.
// The look: a quiet isometric world of pastel blocks, seen from far away through a narrow lens, lit so that
// every block shows three tones (light top, middle left side, dark right side).
import * as THREE from './vendor/three.js';
import { HEROES, loadHeroes, makeHero } from './heroes.js';
import { COLORS } from './palette.js';

export { COLORS };

const TURN = Math.PI / 4, TILT = Math.atan(1 / Math.SQRT2), ASPECT = 9 / 16; // the classic isometric view in a 9:16 frame

function canvasTexture(w, h, paint) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  paint(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export async function createStage(canvas) {
  await loadHeroes();

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, ASPECT, 0.1, 220);
  // Flat colours stay exactly as in COLORS: no tone mapping, a warm fill light and one sun from the upper left.
  const LIGHT = { fill: 1.75, sun: 1.9 };
  const ambient = new THREE.HemisphereLight('#fff6ee', '#f0c9b4', LIGHT.fill), sun = new THREE.DirectionalLight('#fffaf3', LIGHT.sun);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 });
  sun.shadow.normalBias = 0.03;
  sun.position.set(6, 20, 13);
  sun.target.position.set(0, 0, 0);
  scene.add(ambient, sun, sun.target);

  // ---- One card's scene

  let root = new THREE.Group(), heroes = [], own = [], sparks = [], frames = [], focus = null;
  scene.add(root);
  const keep = resource => { own.push(resource); return resource; };
  const raycaster = new THREE.Raycaster();

  const kit = {
    THREE,
    /** Add any THREE object to the card. */
    add(object) { root.add(object); return object; },
    /** A perspective camera: where it stands, where it looks, its vertical angle. Cards use kit.iso instead. */
    camera(from, to, angle = 50) { focus = { from, to, angle }; aim(); },
    /** 'hoodie', 'girl', 'tee', 'punk', 'suit' or 'cop'. Faces +z. play('idle' | 'walk' | 'run' | 'roll' | 'fall' | 'wave'). */
    hero(id) {
      const hero = makeHero(id);
      heroes.push(hero);
      root.add(hero.figure);
      return hero;
    },
    /** Any geometry in a colour, with flat faces. options: { glow (no shading), opacity, map }. */
    mesh(geometry, color, { glow = false, opacity = 1, map = null } = {}) {
      const Material = glow ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
      const material = keep(new Material({ color, map, opacity, transparent: opacity < 1, ...(glow ? {} : { flatShading: true }) }));
      const mesh = new THREE.Mesh(keep(geometry), material);
      mesh.castShadow = mesh.receiveShadow = !glow && opacity === 1;
      root.add(mesh);
      return mesh;
    },
    box(w, h, d, color, x = 0, y = 0, z = 0, options) {
      const mesh = kit.mesh(new THREE.BoxGeometry(w, h, d), color, options);
      mesh.position.set(x, y, z);
      return mesh;
    },
    /** A picture drawn with the 2D canvas API, for signs and screens: pass it as `map`. */
    texture: (w, h, paint) => keep(canvasTexture(w, h, paint)),
    /** The isometric camera: it looks at `at` and sees `height` metres from the top to the bottom of a 9:16 frame.
     *  `turn` 45° is true isometry; a smaller turn shows a long road along z running up the screen. */
    iso(at = [0, 0, 0], height = 16, turn = TURN) { focus = { iso: true, at, height, turn }; aim(); },
    /** A point in the isometric view: `across` to the right of the screen, `up`, `near` towards the viewer. */
    at(across, up = 0, near = 0) {
      const turn = focus?.turn ?? TURN, c = Math.cos(turn), s = Math.sin(turn);
      return [across * c + near * s, up, near * c - across * s];
    },
    /** The pastel void of the game, with a pale sun disc far behind the scene. */
    sky(color = COLORS.sky, sunColor = COLORS.sun) {
      scene.background = new THREE.Color(color);
      scene.fog = null;
      const disc = kit.mesh(new THREE.CircleGeometry(1, 48), sunColor, { glow: true });
      disc.userData.sky = true;
      aim();
      return disc;
    },
    /** Runs every frame with the time step, for scenery that moves by itself. */
    each(f) { frames.push(f); },
    /** Puts meshes into one group, for an object made of parts. The parts keep their positions. */
    group(...parts) {
      const group = new THREE.Group();
      for (const part of parts) group.add(part);
      root.add(group);
      return group;
    },
    /** A copy of an object made with kit.group, sharing its shapes and colours: cheap for many trams or people. */
    copy(object) { const copy = object.clone(); root.add(copy); return copy; },
    /** Multiplies the daylight: 0.15 is night. */
    light(k) { ambient.intensity = LIGHT.fill * k; sun.intensity = LIGHT.sun * k; scene.backgroundIntensity = k; },
    /** A puff of sparks. */
    burst(x, y, z, color = COLORS.mustard, count = 18) {
      for (let i = 0; i < count; i++) {
        const mesh = kit.box(0.18, 0.18, 0.18, color, x, y, z);
        sparks.push({ mesh, life: 0.7, v: new THREE.Vector3((Math.random() - 0.5) * 9, Math.random() * 8, (Math.random() - 0.5) * 9) });
      }
    },
    /** `userData.id` of the first of these objects under a point of the frame (0..1 from the top left), or null. */
    pick(x, y, objects) {
      const at = new THREE.Vector2(x * 2 - 1, 1 - y * 2);
      raycaster.setFromCamera(at, camera);
      // People move, so their box is tested instead of their exact shape: it is also easier to hit with a finger.
      let best = null, near = Infinity;
      const box = new THREE.Box3(), point = new THREE.Vector3();
      for (const object of objects) {
        object.updateWorldMatrix(true, true);
        if (object.getObjectByProperty('isSkinnedMesh', true)) box.setFromCenterAndSize(object.getWorldPosition(point).add({ x: 0, y: 0.95, z: 0 }), new THREE.Vector3(1.1, 2.1, 0.9));
        else box.setFromObject(object);
        if (!raycaster.ray.intersectBox(box, point)) continue;
        const distance = point.distanceTo(camera.position);
        if (distance < near) { near = distance; best = object.userData.id; }
      }
      return best;
    },
  };

  // A screen narrower than 9:16 keeps the width of the picture and sees more above and below.
  function aim() {
    if (!focus) return;
    const taller = Math.max(1, ASPECT / camera.aspect);
    if (focus.iso) {
      // The bundled three.js has no orthographic camera: a camera far away with a very narrow angle looks the same.
      const [x, y, z] = focus.at, far = 400, TURN = focus.turn;
      camera.fov = Math.atan(focus.height / 2 * taller / far) * 360 / Math.PI;
      Object.assign(camera, { near: far - 150, far: far + 150 });
      camera.position.set(x + far * Math.cos(TILT) * Math.sin(TURN), y + far * Math.sin(TILT), z + far * Math.cos(TILT) * Math.cos(TURN));
      camera.lookAt(x, y, z);
      camera.updateProjectionMatrix();
      for (const o of root.children) if (o.userData.sky) { // the sun stays behind everything, in the upper part of the frame
        const back = 90, up = focus.height * 0.16, c = Math.cos(TILT), s = Math.sin(TILT);
        o.position.set(x - (back * c + up * s) * Math.sin(TURN), y - back * s + up * c, z - (back * c + up * s) * Math.cos(TURN));
        o.scale.setScalar(focus.height * 0.24);
        o.lookAt(camera.position);
      }
      return;
    }
    Object.assign(camera, { near: 0.1, far: 220 });
    camera.fov = Math.atan(Math.tan(focus.angle * Math.PI / 360) * taller) * 360 / Math.PI;
    camera.position.set(...focus.from);
    camera.lookAt(...focus.to);
    camera.updateProjectionMatrix();
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    aim();
  }
  addEventListener('resize', resize);
  resize();

  /** Removes the previous card and gives the kit for the next one. */
  function begin() {
    root.removeFromParent();
    for (const resource of own) resource.dispose();
    root = new THREE.Group();
    scene.add(root);
    heroes = []; own = []; sparks = []; frames = []; focus = null;
    scene.background = new THREE.Color(COLORS.sky);
    scene.fog = null;
    scene.environment = null;
    kit.light(1);
    return kit;
  }

  /** The main screen: a floating island with a tower, stairs, a bridge and a waterfall. A wanderer climbs to the top and back,
   *  small rocks and clouds drift around it, and a golden key turns in the air. */
  function home() {
    const kit = begin(), { THREE: T } = kit, ease = k => k * k * (3 - 2 * k);
    kit.iso([0, -5.4, 0], 31.5);
    kit.sky();
    scene.background = kit.texture(2, 256, g => { // warmer at the top, lighter towards the buttons
      const fade = g.createLinearGradient(0, 0, 0, 256);
      fade.addColorStop(0, '#efc3ab');
      fade.addColorStop(0.55, COLORS.sky);
      fade.addColorStop(1, '#f9e7da');
      g.fillStyle = fade;
      g.fillRect(0, 0, 2, 256);
    });
    const { island, put } = floating(kit);
    // The tower, the stairs and the bridge between them: one path from the ground to the top.
    put(kit.box(2, 4, 2, COLORS.sand), -1.9, 2, -1.9);
    put(kit.box(2, 0.3, 2, COLORS.stone), -1.9, 4.15, -1.9);
    put(kit.box(0.8, 1, 0.06, COLORS.deep), -1.9, 0.5, -0.88);
    for (let i = 0; i < 5; i++) put(kit.box(1.2, 0.86 * (i + 1), 0.7, COLORS.stone), 1.2, 0.43 * (i + 1), 1.9 - i * 0.7);
    put(kit.box(1.5, 0.3, 0.7, COLORS.stone), -0.15, 4.15, -0.9);
    put(kit.box(0.5, 1.4, 0.5, COLORS.sage), 2.3, 0.7, -2.3);
    put(kit.mesh(new T.ConeGeometry(0.9, 1.8, 6), COLORS.sage), 2.3, 2.1, -2.3);
    put(kit.box(0.3, 0.6, 0.3, COLORS.sage), 2.4, 0.3, 1.4);
    put(kit.mesh(new T.ConeGeometry(0.55, 1.1, 6), COLORS.sage), 2.4, 1.1, 1.4);
    // Water runs out of the tower door, along a channel and over the edge into the void.
    put(kit.box(0.8, 0.08, 3.9, COLORS.blue), -1.9, 0.04, 1.05);
    for (const side of [-1, 1]) put(kit.box(0.14, 0.18, 3.9, COLORS.sand), -1.9 + side * 0.47, 0.09, 1.05);
    put(kit.box(0.8, 2.6, 0.1, COLORS.blue), -1.9, -1.22, 3.05);
    put(kit.box(0.8, 1.4, 0.1, COLORS.blue, 0, 0, 0, { opacity: 0.55 }), -1.9, -3.22, 3.05);
    put(kit.box(0.8, 1.2, 0.1, COLORS.blue, 0, 0, 0, { opacity: 0.2 }), -1.9, -4.52, 3.05);
    const streaks = Array.from({ length: 5 }, (_, i) => {
      const streak = put(kit.box(0.1, 0.6, 0.04, COLORS.stone, 0, 0, 0, { glow: true, opacity: 0.9 }), -2.15 + (i % 3) * 0.25, 0, 3.12);
      return { streak, y: -i * 1.1 };
    });
    // The wanderer walks up the stairs, across the bridge to the top of the tower, waves, and comes back.
    const PATH = [[1.2, 2.7], [1.2, -0.9], [-1.5, -0.9], [-1.9, -1.9]], SPEED = 1.3, REST = 2.6;
    const legs = PATH.slice(1).map((p, i) => Math.hypot(p[0] - PATH[i][0], p[1] - PATH[i][1]));
    const LENGTH = legs.reduce((a, b) => a + b), WALK = LENGTH / SPEED;
    const along = d => { // the point at distance d along the path, and the direction of that part
      for (let i = 0; i < legs.length; i++, d -= legs[i - 1]) {
        if (d > legs[i] && i < legs.length - 1) continue;
        const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1], k = Math.min(1, Math.max(0, d / legs[i]));
        return [ax + (bx - ax) * k, az + (bz - az) * k, bx - ax, bz - az];
      }
    };
    const ground = (x, z) => z > 2.25 ? 0 : x > 0.6 && z > -1.25 ? 0.86 * (Math.min(4, Math.floor((2.25 - z) / 0.7)) + 1) : 4.3;
    const hero = kit.hero('hoodie');
    island.add(hero.figure);
    // Two small rocks float beside the island: one with a tree, one with a sealed vault.
    const rock = (across, up, near, size) => {
      const group = kit.add(new T.Group()), add = (mesh, y) => { group.add(mesh); mesh.position.y = y; return mesh; };
      add(kit.box(size, 0.35, size, COLORS.stone), -0.175);
      add(kit.box(size * 0.72, 0.5, size * 0.72, COLORS.clay), -0.6);
      add(kit.mesh(new T.ConeGeometry(size * 0.36, size * 0.55, 4), COLORS.coral), -0.85 - size * 0.275).rotation.set(Math.PI, Math.PI / 4, 0);
      return { group, add, home: kit.at(across, up, near) };
    };
    const left = rock(-5.3, 3.4, -2, 1.8), right = rock(5.1, -1.4, 1, 2);
    left.add(kit.box(0.18, 0.5, 0.18, COLORS.sage), 0.25);
    left.add(kit.mesh(new T.ConeGeometry(0.45, 0.9, 6), COLORS.sage), 0.9);
    right.add(kit.box(0.9, 0.7, 0.9, COLORS.sand), 0.35);
    right.add(kit.box(1, 0.12, 1, COLORS.stone), 0.76);
    const seal = right.add(kit.mesh(new T.OctahedronGeometry(0.28, 0), COLORS.mustard), 1.2);
    // Blocky clouds drift slowly from left to right.
    const clouds = [[-3, -1.6, -7, 1], [4, 2.4, -7, 0.8], [-7, 0.6, -9, 0.6]].map(([across, up, near, size]) => {
      const cloud = kit.group(kit.box(2.6, 0.5, 1.3, COLORS.stone), kit.box(1.4, 0.5, 1, COLORS.stone, -0.2, 0.45, 0), kit.box(0.9, 0.4, 0.8, COLORS.stone, 0.75, 0.3, 0.1));
      cloud.scale.setScalar(size);
      cloud.rotation.y = TURN;
      return { cloud, across, up, near, speed: 0.25 + size * 0.2 };
    });
    const key = kit.add(new T.Group());
    const ring = kit.mesh(new T.TorusGeometry(0.42, 0.16, 6, 6), COLORS.mustard), shaft = kit.box(0.2, 1.2, 0.2, COLORS.mustard, 0, -0.95, 0);
    const bit = kit.box(0.36, 0.18, 0.2, COLORS.mustard, 0.25, -1.35, 0);
    key.add(ring, shaft, bit);
    let t = 0, feet = 0;
    kit.each(dt => {
      t += dt;
      const enter = 1 - ease(Math.min(1, t / 1.3)); // everything rises into place when the screen opens
      island.position.y = Math.sin(t * 0.9) * 0.12 - enter * 7;
      for (const [i, { group, home: [x, y, z] }] of [left, right].entries()) {
        const late = 1 - ease(Math.min(1, Math.max(0, (t - 0.25 - i * 0.15) / 1.2)));
        group.position.set(x, y + Math.sin(t * 1.1 + i * 2) * 0.22 - late * 9, z);
      }
      seal.rotation.y = t * 1.4;
      key.position.set(...kit.at(2.6, 6 + Math.sin(t * 1.6) * 0.25 - enter * 7, 0.6));
      key.rotation.y = t * 0.8;
      for (const s of streaks) {
        s.y -= dt * 3.2;
        if (s.y < -5) s.y += 5.5;
        s.streak.position.y = s.y + 0.3;
        s.streak.material.opacity = 0.9 * Math.min(1, Math.max(0, 1 + s.y / 4.5));
      }
      for (const c of clouds) {
        c.across += c.speed * dt;
        if (c.across > 10) c.across -= 20;
        c.cloud.position.set(...kit.at(c.across, c.up + Math.sin(t * 0.5 + c.near) * 0.15, c.near));
      }
      const loop = t % (2 * WALK + 2 * REST), up = loop < WALK, down = loop >= WALK + REST && loop < 2 * WALK + REST;
      const [x, z, dx, dz] = along(up ? loop * SPEED : down ? LENGTH - (loop - WALK - REST) * SPEED : loop < WALK + REST ? LENGTH : 0);
      feet += (ground(x, z) - feet) * Math.min(1, dt * 14); // a quick hop onto every step
      hero.figure.position.set(x, feet, z);
      hero.figure.rotation.y = up ? Math.atan2(dx, dz) : down ? Math.atan2(-dx, -dz) : TURN;
      hero.play(up || down ? 'walk' : loop < WALK + REST ? 'wave' : 'idle');
    });
    return kit;
  }

  /** The base of a floating island: a stone top, layers of clay and coral, and a point hanging into the void. */
  function floating(kit) {
    const island = kit.add(new THREE.Group()), put = (mesh, x, y, z) => { island.add(mesh); mesh.position.set(x, y, z); return mesh; };
    put(kit.box(6, 1, 6, COLORS.stone), 0, -0.5, 0);
    put(kit.box(5.4, 1.4, 5.4, COLORS.clay), 0, -1.7, 0);
    put(kit.box(3.6, 1.2, 3.6, COLORS.coral), 0, -3, 0);
    put(kit.mesh(new THREE.ConeGeometry(1.4, 2.4, 4, 1), COLORS.coral), 0, -4.8, 0).rotation.set(Math.PI, Math.PI / 4, 0);
    return { island, put };
  }

  /** A block of gold with the score written on its face, drawn on a 2D canvas. */
  function scorePlate(kit, score) {
    const text = String(score);
    return kit.texture(256, 256, g => {
      g.fillStyle = COLORS.stone;
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = COLORS.ink;
      g.font = `700 ${text.length > 2 ? 110 : 160}px Golos, system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 128, 140);
    });
  }

  /** The end screens: the score is a gold block above an open stone vault.
   *  state: 'wait' (the server checks the run), 'sealed', 'failed' (try again), 'burned' (three mistakes), 'rest' (training).
   *  The scene is built once per run end and then only changes its state, so 'wait' flows into 'sealed'. */
  let vaultScene = null;
  function vault(state, score) {
    if (vaultScene?.score !== score || vaultScene.root !== root) vaultScene = buildVault(score);
    vaultScene.set(state);
  }
  function buildVault(score) {
    const kit = begin(), ease = k => k * k * (3 - 2 * k), at = [0, 1.4, 0], HEIGHT = 17;
    kit.iso(at, HEIGHT);
    kit.sky();
    const { island, put } = floating(kit);
    const safe = new THREE.Group(); // the vault faces the viewer: it is turned like the keys
    safe.rotation.y = TURN;
    island.add(safe);
    const walls = [[2.6, 0.35, 0, 1.125], [2.6, 0.35, 0, -1.125], [0.35, 1.9, 1.125, 0], [0.35, 1.9, -1.125, 0]]
      .map(([w, d, x, z]) => { const wall = kit.box(w, 2, d, COLORS.sand, x, 1, z); safe.add(wall); return wall; });
    const block = new THREE.Group(), plate = kit.box(1.5, 1.5, 0.04, '#ffffff', 0, 0, 0.92, { map: scorePlate(kit, score) });
    block.add(kit.box(1.8, 1.8, 1.8, COLORS.mustard), plate);
    safe.add(block);
    const lids = [-1, 1].map(side => { const lid = kit.box(1.3, 0.24, 2.6, COLORS.stone, side * 1.95, 2.12, 0); safe.add(lid); return lid; });
    const emblem = kit.mesh(new THREE.OctahedronGeometry(0.5, 0), COLORS.mustard), ring = kit.mesh(new THREE.TorusGeometry(2.4, 0.07, 4, 64), COLORS.mustard);
    safe.add(emblem, ring);
    emblem.position.y = 2.75;
    ring.position.y = 1;
    ring.rotation.x = Math.PI / 2;
    const hero = kit.hero('hoodie');
    island.add(hero.figure);
    hero.figure.position.set(-2.1, 0, 2.1);
    hero.figure.rotation.y = TURN;
    const pieces = [...island.children.filter(o => o !== safe && o !== hero.figure), ...walls, ...lids, block] // what falls when the score burns
      .map((mesh, i) => ({ mesh, delay: 0.35 + ((i * 7) % 11) * 0.11, v: 0, spin: ((i * 5) % 7 - 3) * 0.5 }));
    let state = null, time = 0, burst = false;
    const scene = {
      score, root,
      set(next) {
        if (next === state) return;
        state = next;
        time = 0;
        hero.play({ sealed: 'wave', rest: 'wave', burned: 'fall' }[state] ?? 'idle');
        if (state === 'burned' || state === 'rest') { // the block lies on the closed vault
          block.position.set(0, 3.15, 0);
          lids.forEach((lid, i) => { lid.position.x = i ? 0.65 : -0.65; });
        }
      },
    };
    emblem.scale.setScalar(0.001);
    ring.scale.setScalar(0.001);
    kit.each(dt => {
      time += dt;
      const t = time, bob = Math.sin(t * 2.2) * 0.12;
      let shake = 0;
      if (state === 'wait' || state === 'failed') { // the block hovers over the open vault; a failed seal makes it shiver
        block.position.y = 4.4 + bob;
        block.position.x = state === 'failed' ? Math.sin(t * 40) * 0.12 * Math.max(0, 1 - t * 1.5) : 0;
        block.rotation.y = Math.sin(t * 1.3) * 0.25;
      } else if (state === 'rest') {
        block.rotation.y = Math.sin(t * 1.3) * 0.1;
      } else if (state === 'sealed') { // up, then down into the vault with a thud, the lids close, the seal appears
        block.rotation.y *= 0.8;
        block.position.x = 0;
        block.position.y = t < 0.26 ? 4.4 + 0.7 * ease(t / 0.26) : 5.1 - 4.1 * Math.min(1, ((t - 0.26) / 0.16) ** 2);
        if (t >= 0.42 && !burst) {
          burst = true;
          const top = new THREE.Vector3(0, 2.2, 0).applyMatrix4(safe.matrixWorld);
          kit.burst(top.x, top.y, top.z, COLORS.mustard, 26);
        }
        shake = t > 0.42 && t < 0.7 ? (0.7 - t) * 0.6 : 0;
        const close = ease(Math.min(1, Math.max(0, (t - 0.5) / 0.35)));
        lids.forEach((lid, i) => { lid.position.x = (i ? 1 : -1) * (1.95 - 1.3 * close); });
        const pop = Math.min(1, Math.max(0, (t - 0.85) / 0.3));
        emblem.scale.setScalar(Math.max(0.001, pop * (1 + Math.sin(pop * Math.PI) * 0.5)));
        emblem.rotation.y = t * 1.2;
        emblem.position.y = 2.75 + (pop === 1 ? Math.sin(t * 2) * 0.08 : 0);
        ring.scale.setScalar(Math.max(0.001, ease(Math.min(1, Math.max(0, (t - 0.95) / 0.5)))));
        ring.rotation.z = t * 0.6;
      } else if (state === 'burned') { // the island falls apart into the void, piece by piece
        for (const p of pieces) {
          if (t < p.delay) continue;
          p.v += 11 * dt;
          p.mesh.position.y -= p.v * dt;
          p.mesh.rotation.x += p.spin * dt;
          p.mesh.rotation.z += p.spin * 0.7 * dt;
        }
        hero.figure.position.y -= t > 0.9 ? (t - 0.9) * 11 * dt : 0;
      }
      if (state !== 'burned') island.position.y = Math.sin(t * 0.9) * 0.1;
      kit.iso(shake ? [at[0] + Math.sin(t * 90) * shake, at[1] + Math.cos(t * 70) * shake, at[2]] : at, HEIGHT);
    });
    return scene;
  }

  let sharpness = renderer.getPixelRatio(), slow = 0;
  function adapt(dt) { // slow devices get a lower resolution instead of a jerky picture
    slow = Math.max(0, slow + (dt > 1 / 48 ? 1 : -1));
    if (slow < 20 || sharpness <= 0.75) return;
    slow = 0;
    sharpness = Math.max(0.75, sharpness - 0.25);
    renderer.setPixelRatio(sharpness);
    resize();
  }
  function render(dt) {
    adapt(dt);
    for (const f of frames) f(dt);
    for (const hero of heroes) hero.mixer.update(dt);
    for (const s of sparks) {
      s.life -= dt;
      s.v.y -= 16 * dt;
      s.mesh.position.addScaledVector(s.v, dt);
      s.mesh.scale.setScalar(Math.max(0.001, s.life * 1.4));
    }
    renderer.render(scene, camera);
  }
  // Prepare every shader during loading, so that no card starts with a pause.
  home();
  for (const id of HEROES) kit.hero(id);
  kit.box(1, 1, 1, '#fff', 0, 0, 0, { opacity: 0.5 });
  await renderer.compileAsync(scene, camera);
  render(0);

  return { begin, home, vault, render, kit };
}
