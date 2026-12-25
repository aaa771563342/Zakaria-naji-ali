/**
 * config.ts — FROZEN. Platform-injected environment, validated once at startup.
 * Generated code must import from here and never read process.env directly.
 */

const APP_SECRET = process.env.APP_SECRET ?? "";
if (APP_SECRET.length < 16) {
  throw new Error("APP_SECRET missing/too short — the platform injects this at deploy time.");
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  appSecret: APP_SECRET,
  /** Persistent data directory (mounted by the platform; survives restarts). */
  dataDir: process.env.DATA_DIR ?? "./data",
  /** Builder origin allowed to embed this app in its preview iframe. */
  platformOrigin: process.env.PLATFORM_ORIGIN ?? "",
  /** This app's slug, written by the platform (2026-09-28). Empty on a runtime
   *  that predates it; /__photo then reads the forwarded host instead. */
  appSlug: process.env.APP_SLUG ?? "",
  sessionMaxAgeSeconds: 60 * 60 * 24 * 7,
} as const;
