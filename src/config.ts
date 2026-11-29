/**
 * Build-time settings from environment variables (see .env.example). All optional: the app works without any of them.
 * Vite only exposes variables that start with VITE_, and bakes them in at build time.
 */
const env = (import.meta.env ?? {}) as Record<string, string | undefined>;

/** UPI ID pre-filled in Settings for a fresh install. Empty = "not set". */
export const DEFAULT_UPI_ID = (env.VITE_DEFAULT_UPI_ID ?? '').trim();
