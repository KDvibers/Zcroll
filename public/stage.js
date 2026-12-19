// The 3D stage shared by all cards. A card gets `kit` and builds its scene from ready parts.
import * as THREE from './vendor/three.js';
import { HEROES, loadHeroes, makeHero } from './heroes.js';

const HAZE = '#cfe0f0', ROAD = 3.95, CURB = 0.18, ASPECT = 9 / 16;
const HOUSES = ['house_small', 'house_medium', 'house_small', 'house_large'];
const BRICKS = ['#e0764f', '#f0c987', '#c9584c', '#8fb7c9', '#efe3d0', '#d99a5b'];
const CARS = { taxi: ['taxi'], red: ['sedan', '#d92f35'], green: ['sedan', '#22a08f'], white: ['suv', '#f3f4f6'], blue: ['suv', '#2c55b0'], orange: ['sport', '#ff8a1f'] };
const pickAny = list => list[Math.floor(Math.random() * list.length)]; // looks only, never rules

function canvasTexture(w, h, paint) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  paint(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export async function createStage(canvas) {
  const loader = new THREE.GLTFLoader();
  const [city, cars, sky] = await Promise.all([loader.loadAsync('/models/city.glb'), loader.loadAsync('/models/cars.glb'), new THREE.TextureLoader().loadAsync('/models/sky.webp'), loadHeroes()]);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, ASPECT, 0.1, 220);
  sky.mapping = THREE.EquirectangularReflectionMapping;
  sky.colorSpace = THREE.SRGBColorSpace;
  scene.environment = sky;
  scene.environmentIntensity = 0.6;
  const ambient = new THREE.HemisphereLight('#e6f2ff', '#c9a98c', 1.5), sun = new THREE.DirectionalLight('#ffedcc', 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 34, bottom: -14, near: 1, far: 80 });
  sun.shadow.normalBias = 0.04;
  sun.position.set(-9, 22, 13);
  sun.target.position.set(0, 0, -6);
  scene.add(ambient, sun, sun.target);

  // ---- Models

  const parts = Object.fromEntries([...city.scene.children, ...cars.scene.children].map(o => [o.name, o])), materials = {};
  for (const part of city.scene.children) part.traverse(o => {
    if (!o.isMesh) return;
    // The city fills most of the screen, so it gets the cheap matte material. Glass keeps its reflections.
    const { name, map, color, transparent } = o.material, house = part.name.startsWith('house');
    o.material = materials[name] ??= name === 'MI_Glass' ? o.material : Object.assign(new THREE.MeshLambertMaterial({ map, color, transparent }), { name });
    o.receiveShadow = o.castShadow = !house;
  });
  cars.scene.traverse(o => { o.castShadow = o.receiveShadow = true; });
  Object.assign(materials.Leaves_NormalTree, { transparent: false, alphaTest: 0.4, depthWrite: true, side: THREE.DoubleSide });
  for (const [name, [model, color]] of Object.entries(CARS)) {
    if (!color) continue;
    const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.2 }), car = parts[model].clone();
    car.traverse(o => { if (o.isMesh && ['LightBlue', 'White', 'Orange'].includes(o.material.name)) o.material = paint; });
    parts[name] = car;
  }
  const bricks = BRICKS.map(color => Object.assign(materials.Brick.clone(), { color: new THREE.Color(color) }));
  const sizes = Object.fromEntries(HOUSES.map(name => [name, new THREE.Box3().setFromObject(parts[name]).getSize(new THREE.Vector3())]));

  const photo = (g, material, shade) => { g.drawImage(material.map.image, 0, 0, 512, 512); g.fillStyle = shade; g.fillRect(0, 0, 512, 512); };
  const roadMap = rails => canvasTexture(512, 512, g => {
    const px = 512 / (ROAD * 2), line = (x, w, color, h = 512) => { g.fillStyle = color; g.fillRect((x + ROAD) * px - w / 2, 0, w, h); };
    photo(g, materials.MI_Asphalt, '#8088983d');
    for (const lane of rails) for (const rail of [-0.72, 0.72]) { line(lane + rail, 8, '#2b2e36'); line(lane + rail, 3, '#9aa2ad'); }
    for (const x of [-1.3, 1.3]) line(x, 7, '#f4f1e6', 230);
    for (const x of [-ROAD + 0.14, ROAD - 0.14]) line(x, 8, '#f5b92e');
  });
  const paving = canvasTexture(512, 512, g => {
    photo(g, materials.MI_Concrete, '#f1e6d84d');
    g.fillStyle = '#5a524a70';
    for (let i = 0; i < 4; i++) { g.fillRect(i * 128, 0, 4, 512); g.fillRect(0, i * 128, 512, 4); }
  });

  // ---- One card's scene

  let root = new THREE.Group(), heroes = [], own = [], sparks = [], focus = null;
  scene.add(root);
  const keep = resource => { own.push(resource); return resource; };
  const raycaster = new THREE.Raycaster();

  const kit = {
    THREE,
    /** Add any THREE object to the card. */
    add(object) { root.add(object); return object; },
    /** Where the camera stands, where it looks, and its vertical angle in a 9:16 frame. */
    camera(from, to, angle = 50) { focus = { from, to, angle }; aim(); },
    /** 'hoodie', 'girl', 'tee', 'punk', 'suit' or 'cop'. Faces +z. play('idle' | 'walk' | 'run' | 'roll' | 'fall' | 'wave'). */
    hero(id) {
      const hero = makeHero(id);
      heroes.push(hero);
      root.add(hero.figure);
      return hero;
    },
    /** 'tram', 'taxi', 'red', 'green', 'white', 'blue', 'orange' (cars), 'tree', 'lamp', 'bollard', 'planter', 'manhole', 'house_small', 'house_medium', 'house_large'. Faces +z. */
    model(name) {
      const object = new THREE.Group().add(parts[name].clone());
      root.add(object);
      return object;
    },
    /** Any geometry in a colour. options: { glow, opacity, metal, map }. */
    mesh(geometry, color, { glow = false, opacity = 1, metal = 0, map = null } = {}) {
      const Material = glow ? THREE.MeshBasicMaterial : THREE.MeshStandardMaterial;
      const material = keep(new Material({ color, map, opacity, transparent: opacity < 1, ...(glow ? {} : { roughness: metal ? 0.3 : 0.7, metalness: metal }) }));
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
    /** A city street along z with houses and trees. The road is 7.9 wide, its middle is x = 0.
     *  rails: x of tram tracks. empty: sides (-1 left, 1 right) without houses and trees, for a camera there. */
    street({ rails = [], empty = [] } = {}) {
      const strip = (width, x, top, material) => {
        const mesh = new THREE.Mesh(keep(new THREE.BoxGeometry(width, 0.4, 140)), keep(material));
        mesh.position.set(x, top - 0.2, -40);
        mesh.receiveShadow = true;
        root.add(mesh);
      };
      const tiled = (map, x, y) => { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(x, y); map.anisotropy = 8; return new THREE.MeshLambertMaterial({ map }); };
      strip(ROAD * 2, 0, 0, tiled(keep(roadMap(rails)), 1, 140 / 8));
      for (const side of [-1, 1]) {
        strip(0.3, side * (ROAD + 0.15), CURB + 0.02, new THREE.MeshLambertMaterial({ color: '#d9d3c8' }));
        strip(24, side * (ROAD + 12.3), CURB, tiled(paving, 5, 140 / 4.8));
        for (let z = empty.includes(side) ? -Infinity : 14; z > -95;) {
          const name = pickAny(HOUSES), { x: width, z: depth } = sizes[name], brick = pickAny(bricks), house = kit.model(name);
          house.traverse(o => { if (o.material === materials.Brick) o.material = brick; });
          house.position.set(side * (ROAD + 4.6 + depth / 2), CURB, z - width / 2);
          house.rotation.y = -side * Math.PI / 2;
          for (const [part, x, at] of [['planter', 1.25, 0.25], ['tree', 1.25, 0.25], ['lamp', 0.7, 0.7]]) {
            const object = kit.model(part);
            object.position.set(side * (ROAD + x), CURB + (part === 'tree' ? 0.35 : 0), z - width * at);
            if (part === 'planter') object.scale.setScalar(0.8);
          }
          z -= width + 0.1;
        }
      }
      scene.background = sky;
      scene.fog = new THREE.Fog(HAZE, 45, 110);
    },
    /** A plain coloured studio: floor colour and background colour. */
    plaza(floor, back) {
      const ground = kit.mesh(new THREE.PlaneGeometry(200, 200), floor);
      ground.rotation.x = -Math.PI / 2;
      ground.castShadow = false;
      scene.background = new THREE.Color(back);
      scene.fog = new THREE.Fog(back, 30, 90);
    },
    /** Multiplies the daylight: 0.15 is night. */
    light(k) { ambient.intensity = 1.5 * k; sun.intensity = 3.4 * k; scene.environmentIntensity = 0.6 * k; scene.backgroundIntensity = k; },
    /** A puff of sparks. */
    burst(x, y, z, color = '#ffd84d', count = 18) {
      for (let i = 0; i < count; i++) {
        const mesh = kit.box(0.16, 0.16, 0.16, color, x, y, z, { glow: true });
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

  function aim() {
    if (!focus) return;
    const half = Math.tan(focus.angle * Math.PI / 360);
    // A screen narrower than 9:16 keeps the width of the picture and sees more above and below.
    camera.fov = Math.atan(half * Math.max(1, ASPECT / camera.aspect)) * 360 / Math.PI;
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
    heroes = []; own = []; sparks = [];
    scene.background = new THREE.Color('#222838');
    scene.fog = null;
    kit.light(1);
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
    for (const hero of heroes) hero.mixer.update(dt);
    for (const s of sparks) {
      s.life -= dt;
      s.v.y -= 16 * dt;
      s.mesh.position.addScaledVector(s.v, dt);
      s.mesh.scale.setScalar(Math.max(0.001, s.life * 1.4));
    }
    renderer.render(scene, camera);
  }
  // Prepare every model during loading, so that no card starts with a pause.
  begin().street({ rails: [0] });
  for (const name of ['tram', ...Object.keys(CARS)]) kit.model(name);
  for (const id of HEROES) kit.hero(id);
  kit.box(1, 1, 1, '#fff');
  kit.box(1, 1, 1, '#fff', 0, 0, 0, { glow: true });
  await renderer.compileAsync(scene, camera);
  render(0);

  return { begin, render, kit };
}
