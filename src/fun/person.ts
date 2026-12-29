import type { Stage } from './stage';

/** A small person made of boxes and a ball. Everybody on the fun layer is one of these. */
export type Pose = 'stand' | 'walk' | 'hammer' | 'sit' | 'wave' | 'scratch' | 'cheer' | 'bow' | 'hold' | 'yawn';
export type Hat = 'helmet' | 'pink' | 'pirate' | 'dino' | 'gold' | 'none';

export interface Look {
  skin: number;
  shirt: number;
  trousers: number;
  hat: Hat;
  star?: boolean;
  lamp?: boolean;
}

const HAT: Record<Hat, number> = { helmet: 0xf2b632, pink: 0xf07fb0, gold: 0xffd24a, pirate: 0x23232a, dino: 0x5fae57, none: 0 };
const EYE = 0x2a2a2a;

export function drawPerson(stage: Stage, x: number, y: number, z: number, yaw: number, size: number, time: number, pose: Pose, look: Look): void {
  const swing = Math.sin(time * 7);
  const lean = pose === 'bow' ? 0.5 + 0.35 * Math.sin(time * 1.6) : 0;
  const sit = pose === 'sit';
  stage.at(x, y, z, yaw, size, lean);
  const dino = look.hat === 'dino';
  const body = dino ? HAT.dino : look.shirt;
  const legs = dino ? 0x4c9447 : look.trousers;
  const hip = sit ? 0.12 : 0.86;
  stage.put('box', 0, hip + 0.33, 0, 0.56, 0.66, 0.32, body);
  stage.put('ball', 0, hip + 0.82, 0, 0.34, 0.36, 0.34, look.skin);
  for (const side of [-0.07, 0.07]) stage.put('box', side, hip + 0.84, 0.165, 0.04, 0.05, 0.02, EYE);
  if (pose === 'yawn') stage.put('ball', 0, hip + 0.73, 0.16, 0.1, 0.06 + 0.08 * Math.max(0, Math.sin(time * 1.4)), 0.05, 0x5c2b2b);
  for (const side of [-1, 1]) {
    const step = pose === 'walk' ? swing * side * 0.55 : sit ? -1.45 : pose === 'cheer' ? -Math.max(0, swing) * 0.3 : 0;
    stage.put('box', side * 0.14, hip, 0, 0.2, 0.86, 0.22, legs, step, 0, true);
    let arm = pose === 'walk' ? -swing * side * 0.5 : 0;
    let out = side * 0.12;
    if (pose === 'hammer' && side === 1) arm = -1.3 + swing * 0.7;
    if (pose === 'wave' && side === 1) [arm, out] = [0, 2.6 + swing * 0.35];
    if (pose === 'cheer' || pose === 'yawn') [arm, out] = [0, side * (2.6 + (pose === 'cheer' ? swing * 0.2 : 0))];
    if (pose === 'scratch' && side === 1) [arm, out] = [-0.4, 2.75 + swing * 0.08];
    if (pose === 'hold' || (sit && side === 1)) arm = -1.25;
    stage.put('box', side * 0.36, hip + 0.62, 0, 0.15, 0.62, 0.16, dino ? HAT.dino : look.shirt, arm, out, true);
  }
  const top = hip + 0.96;
  if (look.hat === 'pirate') {
    stage.put('box', 0, top, 0, 0.62, 0.08, 0.36, HAT.pirate);
    stage.put('box', 0, top + 0.12, 0, 0.36, 0.2, 0.2, HAT.pirate);
    stage.put('ball', 0, top + 0.12, 0.11, 0.1, 0.1, 0.03, 0xf4f1e8);
  } else if (dino) {
    stage.put('ball', 0, top, -0.03, 0.44, 0.34, 0.44, HAT.dino);
    for (let i = 0; i < 4; i += 1) stage.put('box', 0, top + 0.12 - i * 0.28, -0.2 - Math.min(i, 1) * 0.02, 0.06, 0.16, 0.16, 0xf0c04a, 0.78);
    stage.put('box', 0, hip + 0.02, -0.42, 0.2, 0.2, 0.6, HAT.dino, 0.35 + swing * 0.08);
  } else if (look.hat !== 'none') {
    stage.put('ball', 0, top - 0.02, 0, 0.42, 0.3, 0.42, HAT[look.hat]);
    stage.put('box', 0, top - 0.06, 0.06, 0.44, 0.04, 0.46, HAT[look.hat]);
  }
  if (look.lamp) stage.put('ball', 0, top + 0.02, 0.22, 0.11, 0.11, 0.08, 0xfff6c8);
  if (look.star) stage.put('box', 0, hip + 0.45, 0.17, 0.17, 0.17, 0.02, 0xffd24a, 0, Math.PI / 4);
}

export const SKINS = [0xf0c8a0, 0xd9a273, 0x8a5a3c, 0x5e3b27, 0xe8b48c];
