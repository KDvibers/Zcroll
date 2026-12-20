// Small parts that several cards share in their pictures. Nothing here touches the rules.
import { COLORS } from '../palette.js';

/** Turns a flat thing towards the player. */
export const FACING = Math.PI / 4;

/** A group of meshes at a place given as across, up, near. */
export function group(kit, [across, up, near], ...meshes) {
  const made = kit.add(new kit.THREE.Group());
  if (meshes.length) made.add(...meshes);
  made.position.set(...kit.at(across, up, near));
  return made;
}
/** A tall column in the void. Returns its top, which a finger can hit: the top has `userData.id`. */
export function column(kit, across, near, wide, id) {
  group(kit, [across, 0, near], kit.box(wide - 0.4, 12, wide - 0.4, COLORS.sand, 0, -6.4, 0));
  const top = kit.box(wide, 0.4, wide, COLORS.stone, 0, -0.2, 0), pad = group(kit, [across, 0, near], top);
  pad.userData.id = id;
  return { pad, top, paint: color => top.material.color.set(color) };
}
/** A round coin. It lies flat, or stands when `standing`. */
export function coin(kit, radius, color = COLORS.mustard, high = 0.34, standing = false) {
  const mesh = kit.mesh(new kit.THREE.CylinderGeometry(radius, radius, high, 12), color);
  if (standing) mesh.rotation.x = Math.PI / 2;
  return mesh;
}
/** Sparks at the end of a round, once. The rules keep the result in `game.end`. */
export function finale(kit) {
  let done = false;
  return (game, across, up, near) => {
    if (done || !game.end) return;
    done = true;
    kit.burst(...kit.at(across, up, near), game.end === 'win' ? COLORS.mustard : COLORS.coral, 26);
  };
}
