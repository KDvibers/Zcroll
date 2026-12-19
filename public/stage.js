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

  /** The main screen: a small floating island with a tower, stairs, a wanderer and a key turning in the air. */
  function home() {
    const kit = begin(), { THREE: T } = kit;
    kit.iso([0, -2, 0], 28);
    kit.sky();
    const island = kit.add(new T.Group()), put = (mesh, x, y, z) => { island.add(mesh); mesh.position.set(x, y, z); return mesh; };
    put(kit.box(6, 1, 6, COLORS.stone), 0, -0.5, 0);
    put(kit.box(5.4, 1.4, 5.4, COLORS.clay), 0, -1.7, 0);
    put(kit.box(3.6, 1.2, 3.6, COLORS.coral), 0, -3, 0);
    put(kit.mesh(new T.ConeGeometry(1.4, 2.4, 4, 1), COLORS.coral), 0, -4.8, 0).rotation.set(Math.PI, Math.PI / 4, 0);
    put(kit.box(2, 5, 2, COLORS.sand), -1.9, 2.5, -1.9);
    put(kit.box(2.4, 0.4, 2.4, COLORS.stone), -1.9, 5.2, -1.9);
    for (let i = 0; i < 6; i++) put(kit.box(1.2, 0.8 * (i + 1), 0.8, COLORS.stone), 1.2, 0.4 * (i + 1), 2.4 - i * 0.8);
    put(kit.box(0.5, 1.6, 0.5, COLORS.sage), 2.3, 0.8, -2.3);
    put(kit.mesh(new T.ConeGeometry(0.9, 1.8, 6), COLORS.sage), 2.3, 2.3, -2.3);
    const hero = kit.hero('hoodie');
    island.add(hero.figure);
    hero.figure.position.set(-1.9, 5.4, -1.9);
    hero.figure.rotation.y = Math.PI / 4;
    hero.play('idle');
    const key = kit.add(new T.Group());
    const ring = kit.mesh(new T.TorusGeometry(0.42, 0.16, 6, 6), COLORS.mustard), shaft = kit.box(0.2, 1.2, 0.2, COLORS.mustard, 0, -0.95, 0);
    const bit = kit.box(0.36, 0.18, 0.2, COLORS.mustard, 0.25, -1.35, 0);
    key.add(ring, shaft, bit);
    let t = 0;
    kit.each(dt => {
      t += dt;
      island.position.y = Math.sin(t * 0.9) * 0.12;
      key.position.set(...kit.at(2.6, 6.6 + Math.sin(t * 1.6) * 0.25, 0.6));
      key.rotation.y = t * 0.8;
    });
    return kit;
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

  return { begin, home, render, kit };
}
