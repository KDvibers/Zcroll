// Heroes: Quaternius models (CC0) restyled for the game with cartoon proportions, smooth shading and bright clothes.
import * as THREE from './vendor/three.js';

export const HEROES = ['hoodie', 'girl', 'tee', 'punk', 'suit', 'cop'];
const SKIN = { Skin: '#f0b48a', Skin_Darker: '#d08c64', Eye: '#1c1210', Eyebrows: '#3a2015' };
const PAINT = {
  hoodie: { Body_Purple: '#ff5630', Feet_Purple: '#ff5630', White: '#ffffff', LightBlue: '#2f62b8', Hair: '#5b2c16' },
  girl: { White: '#21c4ad', Orange: '#5a43c8', Grey: '#ffffff', Hair_Blond: '#ffc84a', Hair_Brown: '#e09a2c', Brown: '#2a1710' },
  tee: { LightBrown: '#ffcc2e', White: '#ffffff', Red_Dark: '#ec2f3c', LightBlue: '#28508f', Hair: '#2b1a12' },
  punk: { Black: '#262733', White: '#f4f4f4', Red: '#ff2b74', Red_Dark: '#c4124f', Earrings: '#ffd24a', LightBlue: '#3a6ea8' },
  suit: { Suit: '#26365e', White: '#ffffff', Tie: '#f0313d', Black: '#15161c', Hair: '#1d1512' },
  cop: { Swat: '#2c55a8', Swat_Black: '#18213a', Visor: '#8fd8ff' },
};
const BONES = { Head: 1.5, WristL: 1.35, WristR: 1.35, FootL: 1.4, FootR: 1.4 };

const files = {}, painted = new Map();

/** Call once before makeHero. */
export async function loadHeroes() {
  const loader = new THREE.GLTFLoader();
  await Promise.all(HEROES.map(async id => { files[id] = await loader.loadAsync(`/models/hero-${id}.glb`); }));
}

/** The original brows slant down to the nose and look angry: take the slant out and lift them a little. */
function levelBrows(position) {
  const points = Array.from({ length: position.count }, (_, i) => [Math.abs(position.getX(i)), position.getZ(i)]);
  const mean = k => points.reduce((sum, p) => sum + p[k], 0) / points.length, x = mean(0), z = mean(1);
  const slope = points.reduce((sum, p) => sum + (p[0] - x) * (p[1] - z), 0) / points.reduce((sum, p) => sum + (p[0] - x) ** 2, 0);
  points.forEach((p, i) => position.setZ(i, p[1] - slope * (p[0] - x) + 0.035));
}
/** Geometry and material are made once per hero, so a crowd of twenty is cheap. */
function paint(mesh, id) {
  if (painted.has(mesh)) return new THREE.SkinnedMesh(...painted.get(mesh));
  const name = mesh.material.name, part = /_(Body|Feet|Legs|Head)/.exec(`${mesh.name} ${mesh.parent.name}`)?.[1];
  const color = PAINT[id][`${part}_${name}`] ?? PAINT[id][name] ?? SKIN[name] ?? mesh.material.color;
  const geometry = mesh.geometry.clone();
  geometry.deleteAttribute('normal');
  if (name === 'Eyebrows') levelBrows(geometry.attributes.position);
  const smooth = THREE.mergeVertices(geometry, 1e-3);
  smooth.computeVertexNormals();
  painted.set(mesh, [smooth, new THREE.MeshStandardMaterial({ color, roughness: name === 'Eye' ? 0.2 : 0.72 })]);
  return new THREE.SkinnedMesh(...painted.get(mesh));
}

/** Every hero wears the hoodie's skeleton, so all of them share its animations. */
export function makeHero(id) {
  const file = files[id], rig = files.hoodie;
  const figure = THREE.cloneRig(rig.scene), bones = {}, old = [];
  figure.traverse(o => { if (o.isSkinnedMesh) old.push(o); else bones[o.name] = o; });
  for (const mesh of old) mesh.removeFromParent();
  for (const [name, size] of Object.entries(BONES)) bones[name].scale.setScalar(size);
  file.scene.traverse(source => {
    if (!source.isSkinnedMesh) return;
    const mesh = paint(source, id), { skeleton } = source;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.bind(new THREE.Skeleton(skeleton.bones.map(b => bones[b.name.replace('Hand', 'Wrist')]), skeleton.boneInverses), source.bindMatrix);
    figure.add(mesh);
  });

  const mixer = new THREE.AnimationMixer(figure);
  const clips = Object.fromEntries(rig.animations.map(clip => [clip.name, mixer.clipAction(clip)]));
  clips.fall.setLoop(THREE.LoopOnce).clampWhenFinished = true;
  let playing = null;
  return {
    figure, mixer, clips,
    play(name, fade = 0.12) {
      if (playing === name) return;
      if (playing) clips[playing].fadeOut(fade);
      clips[name].reset().play();
      if (playing) clips[name].fadeIn(fade);
      playing = name;
    },
  };
}
