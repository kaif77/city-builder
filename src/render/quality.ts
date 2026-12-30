export type Quality = 'low' | 'high';

/** The three graphics presets in Settings (graphics-settings.md §2, approved 2026-11-19). */
export type QualityPreset = 'low' | 'medium' | 'high';

export const GRAPHICS_PRESETS: readonly QualityPreset[] = ['low', 'medium', 'high'];

export interface GraphicsPlan {
  shadows: boolean;
  /** Cap on the drawing resolution (device pixel ratio). */
  pixelRatioCap: number;
  shadowMapSize: number;
  /** `buildRoadMesh` detail: low drops kerb walls, bay ticks and the detailed lamps (F-2.5). */
  roadDetail: 'low' | 'high';
  /** Soft shade where surfaces meet (`sceneLook.ts`): three more passes over the picture. */
  cornerShade: boolean;
}

/**
 * What each preset turns on. Low / Medium / High replace the old implicit two-way switch, so the
 * settings panels and the renderer read the same table (graphics-settings.md §19).
 */
export const GRAPHICS_PLANS: Record<QualityPreset, GraphicsPlan> = {
  low: { shadows: false, pixelRatioCap: 1, shadowMapSize: 1024, roadDetail: 'low', cornerShade: false },
  medium: { shadows: true, pixelRatioCap: 1.25, shadowMapSize: 1024, roadDetail: 'high', cornerShade: false },
  high: { shadows: true, pixelRatioCap: 2, shadowMapSize: 2048, roadDetail: 'high', cornerShade: true },
};

const SOFTWARE = /swiftshader|llvmpipe|software|softpipe|basic render/i;

/**
 * Pick a graphics level for this device. Software renderers (no graphics card)
 * and phones get "low": no sun shadows and a 1× pixel ratio, so the land stays
 * smooth to use. A `?quality=low|high` URL flag overrides it.
 */
export function detectQuality(gl: WebGLRenderingContext | WebGL2RenderingContext | null, env: {
  search?: string;
  coarsePointer?: boolean;
  width?: number;
} = {}): Quality {
  const forced = new URLSearchParams(env.search ?? '').get('quality');
  if (forced === 'low' || forced === 'high') return forced;
  if (env.coarsePointer && (env.width ?? Infinity) < 900) return 'low';
  if (!gl) return 'low';
  try {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    if (SOFTWARE.test(name)) return 'low';
  } catch {
    return 'high';
  }
  return 'high';
}

export function presetFromQuality(quality: Quality): QualityPreset {
  return quality === 'low' ? 'low' : 'high';
}

export function isGraphicsPreset(value: unknown): value is QualityPreset {
  return value === 'low' || value === 'medium' || value === 'high';
}

/**
 * The preset the scene should use: a `?quality=` flag wins (a tester's override), then the player's
 * saved choice, then the device check. `medium` only ever comes from the saved choice.
 */
export function resolvePreset(
  stored: QualityPreset | null,
  detected: Quality,
  search = '',
): QualityPreset {
  const forced = new URLSearchParams(search).get('quality');
  if (forced === 'low' || forced === 'high') return forced;
  return stored ?? presetFromQuality(detected);
}

/**
 * The first-launch pick (graphics-settings.md §2, approved 2026-11-19): the capability check, not a
 * timed benchmark. Creates a throwaway context, or takes one in tests.
 */
export function detectPreset(env: {
  search?: string;
  coarsePointer?: boolean;
  width?: number;
  gl?: WebGLRenderingContext | WebGL2RenderingContext | null;
} = {}): QualityPreset {
  let gl = env.gl;
  if (gl === undefined) {
    try {
      if (typeof document === 'undefined') return 'low';
      const canvas = document.createElement('canvas');
      gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as
        | WebGLRenderingContext
        | WebGL2RenderingContext
        | null;
    } catch {
      return 'low';
    }
  }
  return presetFromQuality(
    detectQuality(gl, { search: env.search, coarsePointer: env.coarsePointer, width: env.width }),
  );
}
