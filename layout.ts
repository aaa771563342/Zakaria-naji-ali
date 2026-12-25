/**
 * Shared HTML document shell for the Arabic app.
 */
import { html, raw } from "../../lib/html";

export function icon(name: string, cls = "icon"): string {
  return html`<svg class="${cls}" aria-hidden="true"><use href="/static/icons.svg#${name}"></use></svg>`;
}

export function themeToggle(cls = "btn btn-ghost btn-icon"): string {
  return html`<button type="button" class="${cls} theme-toggle" data-theme-toggle aria-label="Switch between light and dark mode">
    <span data-when="light">${icon("sun")}</span>
    <span data-when="dark">${icon("moon")}</span>
  </button>`;
}

export function layout(
  title: string,
  body: string,
  opts: { head?: string; bodyClass?: string; lang?: string } = {},
): string {
  return html`<!doctype html>
<html lang="${opts.lang ?? "ar"}" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="description" content="تطبيق إدارة مشاريع المياه: تسجيل العملاء والمبيعات والديزل وساعات التشغيل." />
  <script>try{var t=localStorage.getItem("theme");if(t==="dark"||t==="light")document.documentElement.setAttribute("data-theme",t)}catch(e){}</script>
  <title>${title}</title>
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="icon" type="image/png" sizes="192x192" href="/app-icon-192.png" />
  <link rel="apple-touch-icon" href="/app-icon-192.png" />
  ${opts.head ? raw(opts.head) : ""}
  <script>
    (function () {
      var topLevel = true;
      try { topLevel = window.top === window.self; } catch (e) { topLevel = false; }
      var secure = window.isSecureContext || location.protocol === 'https:' || location.hostname === 'localhost';
      if (!topLevel || !secure || !('serviceWorker' in navigator)) return;
      window.addEventListener('load', function () {
        try {
          navigator.serviceWorker.register('/sw.js', { scope: '/' })
            .then(function (registration) {
              console.info('Service Worker active scope:', registration.scope);
            })
            .catch(function (error) {
              console.warn('Service Worker registration failed:', error);
            });
        } catch (e) {
          console.warn('Service Worker registration skipped:', e);
        }
      });
    })();
  </script>
  <link rel="stylesheet" href="/static/design.css" />
  <link rel="stylesheet" href="/static/theme.css" />
  <script src="/static/htmx.min.js" defer></script>
  <script src="/static/motion.min.js" defer></script>
  <script src="/static/app.js?v=80" defer></script>
  <script>
    // زر تعديل العامل: معالج مستقل لا يعتمد على enhancer النوافذ.
    document.addEventListener("click", function (event) {
      var button = event.target && event.target.closest
        ? event.target.closest("[data-worker-edit]") : null;
      if (!button) return;
      event.preventDefault();
      var id = button.getAttribute("data-worker-edit");
      var dialog = id ? document.getElementById(id) : null;
      if (!dialog) {
        console.error("Worker edit dialog not found:", id);
        return;
      }
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    });
  </script>
</head>
<body class="${opts.bodyClass ?? "min-h-screen bg-canvas text-ink"}">
  ${raw(body)}
</body>
</html>`;
}
