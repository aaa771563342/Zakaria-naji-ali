import { html, raw } from "../../lib/html";
import { icon, layout, themeToggle } from "./layout";
import { roleLabel, type User } from "../models/core";

export const n = (v: unknown) =>
  (Math.round((Number(v) || 0) * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });

export const money = (v: unknown) => `${n(v)} ريال`;

export const dur = (hours: unknown, minutes: unknown) => {
  const h = Number(hours) || 0;
  const m = Number(minutes) || 0;
  if (!h && !m) return "—";
  if (!h) return `${m} دقيقة`;
  if (!m) return `${h} ساعة`;
  return `${h} ساعة و${m} دقيقة`;
};

export const stamp = (v: string) => (v || "").replace("T", " ").slice(0, 16);

export const HEAD = html`<meta
    name="description"
    content="إدارة مشاريع — تطبيق عربي بسيط لإدارة مشروع ماء: تسجيل مبيعات العملاء، الديزل وساعات التشغيل، ولوحة مدير واحدة لكل العمليات."
  />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-title" content="إدارة مشاريع" />`;

/** الهيكل العام: شريط واحد بسيط + روابط قليلة جداً. */
export function shell(title: string, user: User, path: string, body: string, extraNav = 0) {
  const nav: [string, string, string][] =
    user.role === "manager"
      ? [
          ["/", "لوحة المدير", "layout-dashboard"],
          ["/workers", "العمال والطلبات", "users"],
          ["/accounts", "الحسابات", "wallet"],
        ]
      : [["/", "التسجيل اليومي", "clipboard-list"]];

  return layout(
    `${title} · إدارة مشاريع`,
    html`<div dir="rtl" class="min-h-screen" data-user-id="${user.id}" data-user-role="${user.role}">
      <header class="sticky top-0 z-30 border-b border-border bg-surface">
        <div class="mx-auto flex max-w-3xl items-center gap-2 px-3 py-3">
          <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-ink"
            >${icon("droplets")}</span
          >
          <div class="min-w-0 flex-1">
            <p class="truncate font-display text-lg font-extrabold leading-tight">إدارة مشاريع</p>
            <p class="truncate text-xs text-muted">${user.name} · ${roleLabel(user.role)}</p>
          </div>
          <button type="button" class="btn btn-sm hidden" data-install>${icon("download")} تثبيت</button>
          <a class="btn btn-ghost btn-icon" href="/settings" aria-label="الضبط" title="الضبط">${icon("settings")}</a>
          ${themeToggle()}
          <a class="btn btn-ghost btn-icon" href="/logout" aria-label="تسجيل الخروج">${icon("log-out")}</a>
        </div>
        ${nav.length > 1
          ? html`<nav class="mx-auto flex max-w-3xl gap-2 px-3 pb-3" aria-label="التنقل">
              ${nav.map(
                ([href, label, ic]) => html`<a
                  href="${href}"
                  class="chip flex-1 justify-center py-2.5 text-sm font-bold"
                  ${raw(path === href ? 'aria-current="page"' : "")}
                  >${icon(ic, "icon h-4 w-4")} ${label}
                  ${href === "/workers" && extraNav > 0
                    ? html`<span class="badge bg-[var(--warning-soft)] text-[var(--warning-strong)]">${extraNav}</span>`
                    : ""}</a
                >`,
              )}
            </nav>`
          : ""}
      </header>
      <main class="mx-auto max-w-3xl px-3 py-5 pb-28">${body}</main>
    </div>`,
    { lang: "ar", head: HEAD, bodyClass: "min-h-screen bg-canvas text-ink font-body" },
  );
}

export const pageTitle = (title: string, subtitle = "") => html`<div class="mb-4">
  <h1 class="font-display text-2xl font-extrabold leading-tight sm:text-3xl">${title}</h1>
  ${subtitle ? html`<p class="mt-1 text-sm text-muted">${subtitle}</p>` : ""}
</div>`;

export const msgBox = (id = "msg") => html`<div id="${id}" class="mb-3 empty:hidden" aria-live="polite"></div>`;

export const errorAlert = (text: string) =>
  html`<div class="alert border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger-strong)]">${text}</div>`;

export const okAlert = (text: string) =>
  html`<div class="alert border-[var(--success)] bg-[var(--success-soft)] text-[var(--success-strong)]">${text}</div>`;

export const workerCodeNotice = (name:string, phone:string, code:string, action="إنشاء") => html`
 <div class="worker-code-notice alert border-[var(--success)] bg-[var(--success-soft)] text-[var(--success-strong)] grid gap-2" data-notification-title="رمز دخول العامل" role="status" aria-live="polite">
  <div class="flex items-center gap-2 font-bold">${icon("bell")} إشعار: تم ${action} حساب العامل ${name}</div>
  <p class="text-sm">رقم الهاتف: <b class="num">${phone}</b></p>
  <div class="flex items-center justify-between gap-2">
   <b class="num text-2xl tracking-[0.25em]">${code}</b>
   <button type="button" class="btn btn-sm" data-copy-text="${code}">${icon("copy")} نسخ الرمز</button>
  </div>
  <p class="text-xs">انسخ الرمز وأرسله للعامل مع رقم هاتفه. هذا الرمز لا يظهر مرة أخرى بعد إغلاق الإشعار.</p>
 </div>`;

export const kpi = (label: string, value: string, tone = "") => html`<div
  class="rounded-[var(--radius-card)] border border-border bg-surface p-3 ${tone}"
>
  <p class="text-xs font-semibold text-muted">${label}</p>
  <p class="num font-display text-xl font-extrabold leading-tight">${value}</p>
</div>`;
