/**
 * server.ts — FROZEN. Platform bootstrap for a generated app.
 *
 * Request flow:
 *   /__health, /__data/*, /__photo, /__scheduled,
 *   /static/*                        → platform (never shadowed by app routes)
 *   everything else                  → src/app/routes.ts (AI-generated MVC)
 *
 * Generated code NEVER edits this file — it plugs in via the AppRoute contract.
 */

import { config } from "./config";
import { withSecurityHeaders, isForbiddenCrossSite } from "./lib/security";
import { serveStatic } from "./lib/assets";
import { handleDataInspect } from "./lib/data-inspect";
import { compileRoutes, matchRoute } from "./lib/router";
import { handlePhoto, handlePhotoFile } from "./lib/photo";
import { ensureWholePage, standardHead } from "./lib/wholePage";
import { handleScheduled } from "./lib/schedule";
import { routes as appRoutes } from "./app/routes";

import "./lib/db"; // side effect: open the SQLite database

const compiled = compileRoutes(appRoutes);

// The head a bare page is wrapped in (lib/wholePage.ts) names only the scripts
// this app actually serves — motion.min.js exists from htmx-v4 on, and a
// <script> for a missing file is a 404 on every page.
const WHOLE_PAGE_HEAD = standardHead(
  ["/static/htmx.min.js", "/static/motion.min.js", "/static/app.js"].filter((p) => serveStatic(p) !== null),
);
const startedAt = Date.now();

// The DEFAULT app favicon, served only where the app registers no route of its
// own for the path (see the fallback branch below). Every generated app gets a
// tab icon out of the box — browsers auto-request /favicon.ico even without a
// <link> — without that costing an app the ability to ship its own.
//
// The fill is the design system's accent (--accent, public/design.css) and the
// radius its --radius-sm, restated as literals because an SVG built in TS can
// read neither. Keep them in step: this was left on the old scaffold green
// while the whole UI moved to cobalt, so every app had a green tab icon above
// a blue app (2026-08-08).
const FAVICON_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">` +
  `<rect width="32" height="32" rx="6" fill="#2b44e0"/>` +
  `<path d="M18 4 8 18h6l-2 10 12-16h-6z" fill="#fff"/></svg>`;

/**
 * A hand-built error response, with a content type a browser can render.
 *
 * A bare `new Response(text)` gets Bun's default application/octet-stream,
 * and with our `X-Content-Type-Options: nosniff` a browser can neither render
 * nor sniff that: Chrome DOWNLOADS it. Measured on four live apps (2026-09-10)
 * — every 404 handed the visitor a 9-byte file instead of a page, so a typo in
 * a URL or a stale link read as the site being broken rather than as a missing
 * page. The rule was already written beside the CSRF refusal below and obeyed
 * there and nowhere else, which is the argument for a function rather than a
 * paragraph: four call sites, one of them correct.
 */
function plain(message: string, status: number): Response {
  return new Response(message, {
    status,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}
const server = Bun.serve({
  port: config.port,
  idleTimeout: 100, // seconds a slow page may take, the same as Cloudflare in front; Bun's default of 10 cut it off
  async fetch(req) {
    const url = new URL(req.url);
    const path = url.pathname;

    try {
      if (isForbiddenCrossSite(req)) {
        // text/html, ALWAYS — see `plain()` above, which is where this rule
        // now lives so it cannot be obeyed here and forgotten four lines down.
        // The paragraph below is why it exists.
        //
        // A bare `new Response(text)` gets Bun's default
        // application/octet-stream, and with our X-Content-Type-Options:
        // nosniff a browser doing a top-level FORM navigation can neither
        // render nor sniff it — Chrome discards the response and shows
        // ERR_INVALID_RESPONSE instead of these words. The rejection then
        // looks like a platform/network outage rather than a 403: it burned
        // days of a customer's time and a pile of AI credits chasing app
        // logic that was never involved. Any hand-built error response here
        // must carry a renderable content type.
        return withSecurityHeaders(plain("Cross-site request rejected", 403));
      }

      // --- Reserved platform routes -------------------------------------
      if (path === "/__health") {
        // memUsedBytes: what the app's machine uses now, for the builder's preview bar.
        const m = await Bun.file("/proc/meminfo").text().catch(() => "");
        const kb = (k: string) => Number(m.match(new RegExp(`^${k}:\\s+(\\d+)`, "m"))?.[1]) * 1024;
        return Response.json({ ok: true, uptimeMs: Date.now() - startedAt, memUsedBytes: kb("MemTotal") - kb("MemAvailable") || null });
      }
      // A real photograph for a query, shipped beside the bundle by the build
      // (photos/, src/lib/photo.ts). RESERVED, unlike the favicon
      // below: the platform writes this path into the app's own source and
      // behavior.js heals broken images onto it, so an app route of the same
      // name would silently take every one of those images — and /__ is the
      // platform's namespace, which the gateway keeps apps out of anyway.
      if (path === "/__photo") {
        return withSecurityHeaders(
          await handlePhoto(req, url, {
            platformOrigin: config.platformOrigin,
            appSecret: config.appSecret,
            appSlug: config.appSlug,
          }),
        );
      }
      // The favicon is a FALLBACK, not a reservation — the only path in this
      // block that yields to the app. An app whose icon is a binary file has to
      // serve it from a route (nothing here can write bytes into public/), and
      // the obvious route to write is /favicon.ico. While this answered
      // unconditionally that route was DEAD CODE: the handler existed, was
      // registered, built and deployed green, and was never once reached — so
      // the app shipped the platform bolt while its chat reported the icon
      // done. Three apps in one afternoon picked three different paths:
      // /app-icon.jpg (after reading this file), /favicon.gif (after the
      // attachment's extension) and /favicon.ico (the obvious name). Only the
      // guesses that happened to avoid this line worked, and nothing told them
      // apart, which is why the fix is here and not in prompt.md.
      //
      // Asking the route table FIRST costs one lookup on a path an app almost
      // never claims, and it makes every naming guess correct. The paths around
      // it stay hard-reserved: /__health, /__data and /static are contracts the
      // platform itself reads back, and an app shadowing one breaks the builder.
      if (
        (path === "/favicon.ico" || path === "/favicon.svg") &&
        !matchRoute(compiled, req.method, path)
      ) {
        return new Response(FAVICON_SVG, {
          headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" },
        });
      }
      // A photograph the build SAVED with the app, by its file name
      // (/photos/<name>, src/lib/photo.ts). A fallback like the favicon, never
      // a reservation: an app with its own /photos/... route keeps it.
      if (
        path.startsWith("/photos/") &&
        (req.method === "GET" || req.method === "HEAD") &&
        !matchRoute(compiled, req.method, path)
      ) {
        const photo = handlePhotoFile(req, path.slice("/photos/".length));
        if (photo.status !== 404) return withSecurityHeaders(photo);
      }
      // The platform's scheduler waking this app to run scheduled work, and
      // reading what it declares after a deploy (src/lib/schedule.ts).
      // APP_SECRET-gated; the gateway blocks /__* publicly.
      if (path === "/__scheduled") {
        return handleScheduled(req);
      }
      if (path.startsWith("/__data")) {
        // Builder-only introspection (APP_SECRET-gated; gateway blocks /__* publicly).
        return handleDataInspect(req, url);
      }
      if (req.method === "GET" && path.startsWith("/static/")) {
        const asset = serveStatic(path);
        return asset ? withSecurityHeaders(asset) : withSecurityHeaders(plain("Not found", 404));
      }

      // --- App routes -----------------------------------------------------
      const match = matchRoute(compiled, req.method, path);
      if (!match) {
        // Legacy-convention apps (pages under /app, pre-2026-07-17): keep
        // their root working until they're regenerated.
        if (path === "/" && matchRoute(compiled, "GET", "/app")) {
          return Response.redirect("/app", 302);
        }
        // Current convention: pages live at the root. Old /app bookmarks and
        // links redirect to the unprefixed path when it exists.
        if (path === "/app" || path.startsWith("/app/")) {
          const stripped = path.slice("/app".length) || "/";
          if (matchRoute(compiled, req.method, stripped)) {
            return Response.redirect(stripped + url.search, 302);
          }
        }
        return withSecurityHeaders(plain("Not found", 404));
      }

      const res = await match.route.handler(req, { params: match.params, url });
      return withSecurityHeaders(await ensureWholePage(req, res, WHOLE_PAGE_HEAD, path));
    } catch (err) {
      console.error("Unhandled request error:", err);
      return withSecurityHeaders(plain("Internal Server Error", 500));
    }
  },
  error(err) {
    console.error("Server error:", err);
    return plain("Internal Server Error", 500);
  },
});

console.log(`app listening on :${server.port} (data: ${config.dataDir})`);
