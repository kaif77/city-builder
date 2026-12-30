import * as THREE from 'three';
import { SOFT_NOISE } from './nature';

/**
 * What a piece of road is made of (better look, step 4). Every vertex of the road mesh carries four numbers:
 * the material below, metres across, metres along, and the width of a lane (0: no wheel tracks, negative: one
 * lane in the middle). The patterns are worked out in the shader, so stones and slabs cost no triangles and no
 * picture files; far away, where a stone is smaller than a pixel, they fade to their average and never shimmer.
 */
export const ROAD_FINISH = {
  plain: 0, asphalt: 1, pavement: 2, setts: 3, brick: 4, cobbles: 5, gravel: 6, dirt: 7, paint: 8, slabs: 9, grass: 10,
} as const;
export type RoadFinish = keyof typeof ROAD_FINISH;
export type RoadPoint = readonly [finish: number, across: number, along: number, lane: number];

const SHADE = `
vec2 course(vec2 p, vec2 size, float joint, float px) {
  p.x += size.x * 0.5 * mod(floor(p.y / size.y), 2.0);
  vec2 cell = floor(p / size), at = fract(p / size) * size;
  float gap = min(min(at.x, size.x - at.x), min(at.y, size.y - at.y));
  float near = 1.0 - smoothstep(0.2, 0.7, px / size.y);
  return vec2((roll(cell) - 0.5) * near, (1.0 - smoothstep(joint * 0.5, joint * 0.5 + max(px, 0.012), gap)) * near);
}
vec3 roadShade(vec3 c, vec4 road, vec2 w) {
  float kind = floor(road.x + 0.5);
  vec2 p = road.yz;
  float px = max(length(dFdx(w)), length(dFdy(w)));
  if (kind < 0.5) return c;
  float broad = soft(w * 0.21) - 0.5;
  float fine = (soft(w * 7.0) - 0.5) * (1.0 - smoothstep(0.05, 0.25, px));
  if (kind < 1.5 || (kind > 5.5 && kind < 7.5)) {
    bool loose = kind > 1.5;
    c *= 1.0 + broad * (loose ? 0.3 : 0.16) + fine * (loose ? 0.4 : 0.12);
    if (kind > 5.5 && kind < 6.5) c *= 1.0 + (roll(floor(w * 9.0)) - 0.5) * 0.34 * (1.0 - smoothstep(0.03, 0.12, px));
    if (!loose) c *= 1.0 - 0.13 * step(0.968, roll(floor(p / vec2(1.9, 4.3)) + 3.0));
    if (road.w != 0.0) {
      float off = road.w < 0.0 ? abs(p.x) : abs(fract(p.x / road.w) - 0.5) * road.w;
      float track = (off - 0.8) / 0.3;
      c *= 1.0 - (loose ? 0.2 : 0.1) * exp(-track * track);
    }
    return c;
  }
  if (kind < 2.5) {
    float stone = 1.0 - smoothstep(0.17, 0.17 + max(px, 0.01), p.x);
    vec2 slab = course(vec2(p.y, p.x - 0.2), vec2(0.75, 0.5), 0.03, px);
    float joint = (1.0 - smoothstep(0.012, 0.012 + max(px, 0.012), abs(fract(p.y) - 0.5))) * (1.0 - smoothstep(0.1, 0.4, px));
    return c * mix((0.84 + slab.x * 0.14 + broad * 0.1) * (1.0 - 0.3 * slab.y), 1.12 - 0.35 * joint, stone);
  }
  if (kind < 5.5 || (kind > 8.5 && kind < 9.5)) {
    vec2 tile = kind < 3.5 ? course(p, vec2(0.34, 0.2), 0.035, px)
      : kind < 4.5 ? course(p, vec2(0.36, 0.16), 0.025, px)
      : kind < 5.5 ? course(p + (soft(p * 4.0) - 0.5) * 0.14, vec2(0.3, 0.27), 0.08, px)
      : course(p, vec2(1.2, 0.8), 0.035, px);
    return c * (1.0 + tile.x * 0.34 + broad * 0.14) * (1.0 - 0.42 * tile.y);
  }
  if (kind < 8.5) return c * (0.93 + 0.14 * broad + 0.12 * fine);
  return c * (1.0 + broad * 0.3 + fine * 0.5);
}`;

/** The road's own material: plain colours on Low, stones, slabs and worn asphalt on Medium and High. */
export function makeRoadMaterial(patterns: boolean): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  if (!patterns) return material;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aRoad;\nvarying vec4 vRoad;\nvarying vec2 vPlace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = aRoad;\nvPlace = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vRoad;\nvarying vec2 vPlace;${SOFT_NOISE}${SHADE}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = roadShade(diffuseColor.rgb, vRoad, vPlace);');
  };
  material.customProgramCacheKey = () => 'road';
  return material;
}
