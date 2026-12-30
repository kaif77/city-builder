/**
 * The two parts of the Sentry SDK the game uses. Importing the whole package at run time shipped its replay,
 * feedback and tracing code as well: about 80 KB of the download budget that no player ever needed.
 */
export { captureMessage, init } from '@sentry/browser';
