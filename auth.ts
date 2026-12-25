import { html, raw } from "../../lib/html";
import { icon, layout } from "./layout";
import { errorAlert, HEAD, okAlert } from "./shell";

type LoginOpts = { error?: string; login?: string; workerError?: string; joinError?: string; joinOk?: string; openJoin?: boolean };

export function loginPage(o: LoginOpts = {}) {
  return layout(
    "الدخول · إدارة مشاريع",
    html`<div dir="rtl" class="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <main class="w-full max-w-sm">
        <div class="mb-6 text-center">
          <span class="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent text-accent-ink"
            >${icon("droplets", "icon h-8 w-8")}</span
          >
          <h1 class="font-display text-3xl font-extrabold leading-tight">إدارة مشاريع</h1>
          
        </div>

        <form class="card grid gap-3" method="post" action="/login">
          ${o.error ? errorAlert(o.error) : ""}
          <label class="field">
            <span class="label">اسم المستخدم أو رقم الهاتف</span>
            <input
              class="input h-12 text-base"
              name="login"
              inputmode="text"
              autocomplete="username"
              required
              value="${o.login ?? ""}"
            />
          </label>
          <label class="field">
            <span class="label">كلمة المرور</span>
            <input class="input h-12 text-base" name="password" type="password" autocomplete="current-password" required />
          </label>
          <button class="btn btn-lg w-full">${icon("log-in")} دخول</button>
        </form>

        <form class="card mt-3 grid gap-3" method="post" action="/worker-login">
          ${o.workerError ? errorAlert(o.workerError) : ''}
          <div><h2 class="font-bold">دخول العامل</h2><p class="mt-1 text-sm text-muted">أدخل رقم هاتفك والرمز الذي أعطاك المدير.</p></div>
          <label class="field"><span class="label">رقم الهاتف</span><input class="input h-12 text-base" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="رقم الهاتف المسجل لدى المدير" required /></label>
          <label class="field"><span class="label">رمز الدخول (٦ أرقام)</span><input class="input h-14 text-center text-2xl tracking-[0.5em]" name="code" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" minlength="6" autocomplete="one-time-code" required /></label>
          <button class="btn btn-secondary btn-lg w-full">${icon('key-round')} دخول العامل</button>
        </form>

        <details class="card mt-4" ${raw(o.openJoin ? "open" : "")}>
          <summary class="btn btn-outline btn-lg w-full">${icon("user-plus")} طلب تسجيل عامل جديد</summary>
          <form class="mt-3 grid gap-3" method="post" action="/register">
            ${o.joinError ? errorAlert(o.joinError) : ""} ${o.joinOk ? okAlert(o.joinOk) : ""}
            <p class="text-sm text-muted">أرسل طلبك، ولا يمكنك الدخول حتى يوافق المدير عليه ويحدد صلاحيتك.</p>
            <label class="field">
              <span class="label">الاسم الكامل</span>
              <input class="input h-12 text-base" name="name" required />
            </label>
            <label class="field">
              <span class="label">رقم الهاتف</span>
              <input class="input h-12 text-base" name="phone" inputmode="tel" required placeholder="05xxxxxxxx" />
            </label>
            <label class="field">
              <span class="label">نوع العمل المطلوب</span>
              <select class="select h-12 text-base" name="role_wanted">
                <option value="sales">المبيعات والعملاء</option>
                </select>
            </label>
            <label class="field">
              <span class="label">كلمة مرور جديدة (٨ أحرف فأكثر)</span>
              <input class="input h-12 text-base" name="password" type="password" minlength="8" required />
            </label>
            <label class="field">
              <span class="label">ملاحظة للمدير (اختياري)</span>
              <input class="input h-12 text-base" name="note" />
            </label>
            <button class="btn btn-secondary btn-lg w-full">${icon("send")} إرسال الطلب للمدير</button>
          </form>
        </details>

        <button type="button" class="btn btn-ghost mt-4 hidden w-full" data-install>
          ${icon("download")} تثبيت التطبيق على الهاتف
        </button>
      </main>
    </div>`,
    { lang: "ar", head: HEAD, bodyClass: "min-h-screen bg-canvas text-ink font-body" },
  );
}

export const pendingPage = () =>
  layout(
    "بانتظار الموافقة · إدارة مشاريع",
    html`<div dir="rtl" class="flex min-h-screen items-center justify-center px-4">
      <main class="card max-w-sm text-center">
        <h1 class="font-display text-2xl font-extrabold">طلبك بانتظار موافقة المدير</h1>
        <p class="mt-2 text-sm text-muted">سيتم تفعيل حسابك فور موافقة المدير وتحديد صلاحيتك.</p>
        <a class="btn btn-lg mt-4 w-full" href="/login">العودة لصفحة الدخول</a>
      </main>
    </div>`,
    { lang: "ar", head: HEAD, bodyClass: "min-h-screen bg-canvas text-ink font-body" },
  );
