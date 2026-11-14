export type Quality = 'low' | 'high';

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
