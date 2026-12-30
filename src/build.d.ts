/** The build id Vite injects at build time (`vite.config.ts`), "dev" under the dev server. */
declare const __BUILD_ID__: string;

interface ImportMetaEnv {
  /** The folder the game lies in on its site, with a slash at both ends (`vite.config.ts`). */
  readonly BASE_URL: string;
  readonly PROD: boolean;
  readonly DEV: boolean;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
