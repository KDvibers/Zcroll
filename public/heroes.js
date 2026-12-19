// Heroes: Quaternius models (CC0) restyled for the game as quiet faceless figures in the colours of the stage.
import * as THREE from './vendor/three.js';

export const HEROES = ['hoodie', 'girl', 'tee', 'punk', 'suit', 'cop'];
/** Every hero is three colours: a cap that also covers the hair, the clothes, and the trousers. The face stays blank. */
const LOOKS = {
  hoodie: { cap: '#e07a5f', body: '#f3ede4', legs: '#5b7380' },
  girl: { cap: '#f2cc8f', body: '#81b29a', legs: '#3d5a66' },
  tee: { cap: '#7d9cc0', body: '#f2cc8f', legs: '#5b7380' },
  punk: { cap: '#2f4f5a', body: '#e07a5f', legs: '#2f4f5a' },
  suit: { cap: '#f3ede4', body: '#3d5a66', legs: '#2f4f5a' },
  cop: { cap: '#1d343c', body: '#2f4f5a', legs: '#1d343c' },
};
const SKIN = '#f6e7da', FEET = '#2f4f5a', FACE = ['Skin', 'Skin_Darker', 'Eye', 'Eyebrows'];
const BONES = { Head: 1.05 };

const files = {}, painted = new Map();

/** Call once before makeHero. */
export async function loadHeroes() {
  const loader = new THREE.GLTFLoader();
  await Promise.all(HEROES.map(async id => { files[id] = await loader.loadAsync(`/models/hero-${id}.glb`); }));
}

/** Geometry and material are made once per hero, so a crowd of twenty is cheap. */
function paint(mesh, id) {
  if (painted.has(mesh)) return new THREE.SkinnedMesh(...painted.get(mesh));
  const name = mesh.material.name, part = /_(Body|Feet|Legs|Head)/.exec(`${mesh.name} ${mesh.parent.name}`)?.[1], look = LOOKS[id];
  const color = FACE.includes(name) ? SKIN : { Head: look.cap, Body: look.body, Legs: look.legs, Feet: FEET }[part] ?? look.body;
  const geometry = mesh.geometry.clone();
  geometry.deleteAttribute('normal');
  const smooth = THREE.mergeVertices(geometry, 1e-3);
  smooth.computeVertexNormals();
  painted.set(mesh, [smooth, new THREE.MeshLambertMaterial({ color })]);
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
