/** The build id Vite injects at build time (`vite.config.ts`), "dev" under the dev server. */
declare const __BUILD_ID__: string;

interface ImportMetaEnv {
  readonly PROD: boolean;
  readonly DEV: boolean;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
