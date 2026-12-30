import type { Plugin } from 'vite';

/** Kinds of material the game does not draw with (`src/perf/threeParts.test.ts` keeps it so): their shaders stay out of the download. */
export const UNUSED_MATERIALS = ['LineDashed', 'MeshLambert', 'MeshMatcap', 'MeshNormal', 'MeshPhong', 'MeshToon'];
const UNUSED_SHADERS = ['b', '9', '8', '7', '6', '4'].flatMap((id) => [`vertex$${id}`, `fragment$${id}`]);
const UNUSED_CHUNKS = ['lights_toon_fragment', 'lights_toon_pars_fragment', 'lights_phong_fragment', 'lights_phong_pars_fragment', 'lights_lambert_fragment', 'lights_lambert_pars_fragment', 'gradientmap_pars_fragment', 'cube_uv_reflection_fragment'];
/** Things a material can have that no material in the game has. Their shader parts are switched off by an `#if`, so leaving them out changes nothing. */
export const UNUSED_FEATURES = ['alphaHash', 'aoMap', 'bumpMap', 'clearcoat', 'displacementMap', 'dithering', 'iridescence', 'lightMap', 'morphAttributes', 'normalMap', 'transmission', 'sheen', 'BatchedMesh', 'SkinnedMesh', 'MeshPhysicalMaterial',
  'envMap', 'CubeTexture', 'CubeCamera', 'WebGLCubeRenderTarget', 'PMREMGenerator', 'EquirectangularReflectionMapping', 'EquirectangularRefractionMapping', 'UniformsGroup', 'uniformsGroups',
  'ReinhardToneMapping', 'CineonToneMapping', 'ACESFilmicToneMapping', 'AgXToneMapping', 'NeutralToneMapping'];
/** Whole parts of the renderer for reflections, shared uniforms and morphing: what stands in for them does nothing. */
const UNUSED_HELPERS: Record<string, string> = {
  WebGLCubeMaps: '{ get: ( texture ) => texture, dispose() {} }',
  WebGLCubeUVMaps: '{ get: ( texture ) => texture, dispose() {} }',
  WebGLMorphtargets: '{ update() {} }',
  WebGLUniformsGroups: '{ bind() {}, update() {}, dispose() {} }',
};
const OPTIONAL_CHUNK = /^(?:var|const) ((?:alphahash|aomap|batching|bumpmap|clearcoat|displacementmap|dithering|iridescence|lightmap|morph\w*|normalmap|skinning|skinbase|skinnormal|transmission)_\w+) = "#if[^\n]*#endif(?:\\n)?";$/gm;
const OFF = /^\s*(?:\\t)*#ifdef USE_(?:SHEEN|IRIDESCENCE|CLEARCOAT|TRANSMISSION|ANISOTROPY|DISPERSION|BUMPMAP|NORMALMAP|DISPLACEMENTMAP|ALPHAHASH|AOMAP|ENVMAP|LIGHTMAP|SKINNING|MORPH|BATCHING)\w*\s*$/;

/** One shader text without the parts of features the game has not got: `#ifdef` to its `#endif`, keeping what stands after `#else`. */
export function dropUnusedParts(text: string): string {
  const out: string[] = [];
  /** For every open `#if`: null when it stays, else whether the lines are kept now. */
  const open: Array<boolean | null> = [];
  for (const line of text.split('\\n')) {
    const word = /^\s*(?:\\t|\s)*#(if|ifdef|ifndef|else|elif|endif)\b/.exec(line)?.[1];
    const hidden = open.includes(false);
    const top = open[open.length - 1];
    if (word === 'if' || word === 'ifdef' || word === 'ifndef') {
      open.push(OFF.test(line) ? false : null);
      if (!hidden && open[open.length - 1] === null) out.push(line);
    } else if (word === 'endif') {
      open.pop();
      if (top === null && !hidden) out.push(line);
    } else if (word === 'else' && top !== null && top !== undefined) {
      open[open.length - 1] = true;
    } else if (word === 'elif' && top === false) {
      // What came before it is never true, so the next question becomes the first.
      open[open.length - 1] = null;
      if (!open.includes(false)) out.push(line.replace('#elif', '#if'));
    } else if (!hidden) out.push(line);
  }
  if (open.length > 0) throw new Error('trim-three: a shader text with an open #if');
  return out.join('\\n');
}

/** The library's messages for people who write code keep only the name of the part they come from, so an error can still be traced. */
export function shortMessages(code: string): string {
  return code.replace(/(console\.(?:warn|error)\(\s*)(['"`])(THREE\.\w+)(?:(?!\2|\$\{)[^\\\n]|\\.)*\2/g, '$1$2$3$2');
}

/** What the renderer asks of its headset part when there is no headset. */
const NO_HEADSET = `class WebXRManager extends EventDispatcher {
	enabled = false; isPresenting = false; cameraAutoUpdate = true;
	getEnvironmentBlendMode() {} setAnimationLoop() {} dispose() {} updateCamera() {} getCamera() {} getDepthSensingMesh() { return null; } hasDepthSensing() { return false; }
}
`;

/** Leaves out the parts of the 3D library for headsets and for materials the game has not got. A new library version that looks different stops the build. */
export function trimThree(): Plugin {
  const cut = (code: string, from: string, to: string, put: string) => {
    const start = code.indexOf(from);
    const end = code.indexOf(to, start);
    if (start < 0 || end < 0) throw new Error(`trim-three: "${from}" is not where it was; look at the new version of three`);
    return code.slice(0, start) + put + code.slice(end);
  };
  return {
    name: 'trim-three',
    apply: 'build',
    enforce: 'pre',
    transform: (code, id) => {
      if (/\/three\/build\/three\.core\.js$/.test(id)) return { code: shortMessages(code), map: null };
      if (!/\/three\/build\/three\.module\.js$/.test(id)) return null;
      let out = cut(code, 'class WebXRManager extends', '\n}\n', NO_HEADSET).replace(`${NO_HEADSET}\n}\n`, NO_HEADSET);
      for (const name of [...UNUSED_SHADERS, ...UNUSED_CHUNKS]) {
        const head = `${name.includes('$') ? 'const' : 'var'} ${name} = "`;
        const text = out.slice(out.indexOf(head) + head.length).slice(0, 40);
        if (name.includes('$') && !name.endsWith('$b') && !/^#define (LAMBERT|MATCAP|NORMAL|PHONG|TOON)\b/.test(text)) throw new Error(`trim-three: ${name} is another shader now; look at the new version of three`);
        out = cut(out, head, '\n', `${head}";`);
      }
      for (const [name, rest] of Object.entries(UNUSED_HELPERS)) out = cut(out, `function ${name}(`, '\n}\n', `function ${name}() {\n\treturn ${rest};`);
      // The game has a curve of its own (`sceneLook.ts`), which takes the place of the last of the library's.
      out = cut(out, 'vec3 ReinhardToneMapping(', 'vec3 CustomToneMapping(', '');
      let parts = 0;
      out = out.replace(OPTIONAL_CHUNK, (_, name: string) => {
        parts += 1;
        return `const ${name} = "";`;
      });
      out = out.replace(/^((?:const|var) [\w$]+ = ")((?:[^"\\]|\\.)*#endif(?:[^"\\]|\\.)*)(";)$/gm, (_, head: string, text: string, end: string) => head + dropUnusedParts(text) + end);
      if (parts < 20) throw new Error(`trim-three: only ${parts} optional shader parts found; look at the new version of three`);
      return { code: shortMessages(out), map: null };
    },
  };
}
