import * as THREE from 'three';
import balance from '../data/balance.json';

/**
 * How the finished picture looks (step 1 of the better look, 2026-12-29): a gentle contrast curve in every
 * material, and soft shade where surfaces meet (under eaves, between houses, below cars). Written here and
 * not taken from the 3D library's effects, which would not fit in the download budget.
 */
const { contrast, saturation, corners } = balance.light.look;

/** The contrast one colour channel gets, 0 to 1 as seen on screen. Black, middle grey and white stay. */
export function contrastCurve(value: number, amount = contrast): number {
  const c = Math.min(1, Math.max(0, value));
  return c + (c * c * (3 - 2 * c) - c) * amount;
}

/** 1 close by, 0 where the shade would be too small to see: the extra passes are skipped there. */
export function cornerShare(distance: number): number {
  const t = Math.min(1, Math.max(0, (distance - corners.fadeFrom) / (corners.fadeTo - corners.fadeFrom)));
  return 1 - t * t * (3 - 2 * t);
}

const glsl = (value: number) => value.toFixed(4);

/** The library's free slot for a tone curve. The exposure says how much of it applies: none at night, so the dark stays readable. */
const CURVE = `vec3 CustomToneMapping( vec3 color ) {
  vec3 c = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
  c = mix(c, c * c * (3.0 - 2.0 * c), ${glsl(contrast)} * toneMappingExposure);
  float grey = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = clamp(mix(vec3(grey), c, 1.0 + ${glsl(saturation - 1)} * toneMappingExposure), 0.0, 1.0);
  return pow(c, vec3(2.2));
}`;
const SLOT = /vec3 CustomToneMapping\([^)]*\)\s*\{\s*return color;\s*\}/;

/** Puts the curve into the library's shader text, once. False when the slot is not there. */
export function installCurve(): boolean {
  const chunks = THREE.ShaderChunk as unknown as Record<string, string>;
  if (SLOT.test(chunks.tonemapping_pars_fragment)) chunks.tonemapping_pars_fragment = chunks.tonemapping_pars_fragment.replace(SLOT, () => CURVE);
  return chunks.tonemapping_pars_fragment.includes(CURVE);
}

const VERTEX = `varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Shade from the depth picture, at half size or less: red is the light left, green and blue the distance. */
const SHADE = `varying vec2 vUv;
uniform sampler2D uDepth;
uniform vec2 uTan;
uniform vec2 uRange;
uniform vec2 uStep;
uniform vec2 uFull;
uniform float uAmount;
vec3 place(vec2 uv) {
  // The middle of the depth point that is really read, or flat ground gets stripes.
  uv = (floor(uv * uFull) + 0.5) / uFull;
  float d = texture2D(uDepth, uv).r;
  float z = uRange.x * uRange.y / (uRange.y - d * (uRange.y - uRange.x));
  return vec3((uv * 2.0 - 1.0) * uTan * z, -z);
}
void main() {
  vec3 p = place(vUv);
  float z = min(-p.z / 2000.0, 1.0);
  gl_FragColor = vec4(1.0, floor(z * 255.0) / 255.0, fract(z * 255.0), 1.0);
  float reach = min(${glsl(corners.metres)} / (-p.z * uTan.y * 2.0), 0.08);
  if (z >= 1.0 || reach < uStep.y) return;
  vec3 r = place(vUv + vec2(uStep.x, 0.0)) - p, l = p - place(vUv - vec2(uStep.x, 0.0));
  vec3 u = place(vUv + vec2(0.0, uStep.y)) - p, d = p - place(vUv - vec2(0.0, uStep.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
  vec2 at = mod(floor(gl_FragCoord.xy), 4.0);
  float turn = (at.x + at.y * 4.0) / 16.0 * 6.2832;
  float shade = 0.0;
  for (int i = 0; i < 12; i++) {
    float a = turn + float(i) * 2.4, far = sqrt((float(i) + 0.5) / 12.0) * reach;
    vec3 v = place(vUv + vec2(cos(a) * uTan.y / uTan.x, sin(a)) * far) - p;
    float len = length(v) + 0.0001;
    shade += max(0.0, dot(v, n) / len - 0.12) * (1.0 - smoothstep(0.5, 1.6, len / ${glsl(corners.metres)}));
  }
  gl_FragColor.r = 1.0 - min(1.0, shade / 12.0 * 3.5) * ${glsl(corners.strength)} * uAmount;
}`;

/** The shade smoothed over 4 x 4 points that lie at the same distance.  */
const SMOOTH = `varying vec2 vUv;
uniform sampler2D uShade;
uniform vec2 uStep;
void main() {
  vec3 here = texture2D(uShade, vUv).rgb;
  float z = here.g + here.b / 255.0, sum = 0.0, weight = 0.0001;
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
    vec3 s = texture2D(uShade, vUv + (vec2(float(x), float(y)) - 1.5) * uStep).rgb;
    float w = max(0.0, 1.0 - abs(s.g + s.b / 255.0 - z) * 2000.0 / ${glsl(corners.metres)});
    sum += s.r * w;
    weight += w;
  }
  gl_FragColor = vec4(vec3((sum + 0.0001) / weight), 1.0);
}`;

const MERGE = `varying vec2 vUv;
uniform sampler2D uPicture;
uniform sampler2D uShade;
uniform float uAmount;
void main() { gl_FragColor = vec4(texture2D(uPicture, vUv).rgb * (uAmount > 0.0 ? texture2D(uShade, vUv).r : 1.0), 1.0); }`;

export interface SceneLook {
  /** Draw the whole picture to the canvas. `distance` is how far away the camera looks. */
  render: (distance: number) => void;
  resize: () => void;
  dispose: () => void;
}

/**
 * Draws the scene with corner shading when `shaded`, and plainly when not. `signs` are drawn last, over the
 * shade, so a wall behind a sign never dirties it; they must not need the scene's depth. When `shaded`, the
 * canvas itself needs no edge smoothing: the picture is smoothed before it gets there.
 */
export function createSceneLook(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  shaded: boolean,
  signs: THREE.Object3D[],
): SceneLook {
  installCurve();
  renderer.toneMapping = THREE.CustomToneMapping;
  if (!shaded) return { render: () => renderer.render(scene, camera), resize: () => {}, dispose: () => {} };

  const size = new THREE.Vector2();
  const picture = new THREE.WebGLRenderTarget(1, 1, { samples: 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
  // Draw into this target exactly as onto the canvas (same colours, same blending of see-through parts):
  // the library does that only for targets with this mark.
  picture.texture.colorSpace = THREE.SRGBColorSpace;
  picture.texture.internalFormat = 'RGBA8';
  (picture as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;
  const shade = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const smooth = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const step = { value: new THREE.Vector2() };
  const uTan = { value: new THREE.Vector2() };
  const uRange = { value: new THREE.Vector2() };
  const uAmount = { value: 1 };
  const uFull = { value: size };
  const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
    new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const shadePass = pass(SHADE, { uDepth: { value: picture.depthTexture }, uTan, uRange, uStep: step, uFull, uAmount });
  const smoothPass = pass(SMOOTH, { uShade: { value: shade.texture }, uStep: step });
  const mergePass = pass(MERGE, { uPicture: { value: picture.texture }, uShade: { value: smooth.texture }, uAmount });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shadePass);
  quad.frustumCulled = false;
  const flat = new THREE.Camera();

  const resize = () => {
    renderer.getDrawingBufferSize(size);
    picture.setSize(size.x, size.y);
    // Half the size as seen, however sharp the screen is: the shade is soft, and this is what it costs.
    const less = 2 * renderer.getPixelRatio();
    const w = Math.max(1, Math.ceil(size.x / less));
    const h = Math.max(1, Math.ceil(size.y / less));
    shade.setSize(w, h);
    smooth.setSize(w, h);
    step.value.set(1 / w, 1 / h);
  };
  resize();

  return {
    render: (distance) => {
      uAmount.value = cornerShare(distance);
      uTan.value.y = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom;
      uTan.value.x = uTan.value.y * camera.aspect;
      uRange.value.set(camera.near, camera.far);
      const shown = signs.map((sign) => sign.visible);
      for (const sign of signs) sign.visible = false;
      renderer.setRenderTarget(picture);
      renderer.render(scene, camera);
      const passes = [[shadePass, shade], [smoothPass, smooth], [mergePass, null]] as const;
      for (const [material, target] of uAmount.value > 0 ? passes : passes.slice(2)) {
        quad.material = material;
        renderer.setRenderTarget(target);
        renderer.render(quad, flat);
      }
      renderer.autoClear = false;
      signs.forEach((sign, i) => {
        sign.visible = shown[i];
        if (shown[i] && sign.children.length > 0) renderer.render(sign, camera);
      });
      renderer.autoClear = true;
    },
    resize,
    dispose: () => {
      picture.depthTexture?.dispose();
      for (const thing of [picture, shade, smooth, shadePass, smoothPass, mergePass, quad.geometry]) thing.dispose();
    },
  };
}
