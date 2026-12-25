import { html, raw } from "../../lib/html";
import { icon } from "./layout";
import { roleLabel, type AuditRow, type DieselLog, type JoinRequest, type Sale, type User, type WorkerTask, type WorkerAssignment } from "../models/core";
import { dur, kpi, money, msgBox, n, pageTitle, shell, stamp } from "./shell";

type Query = { q: string; from: string; to: string; worker: number };

const sel = (a: unknown, b: unknown) => raw(String(a) === String(b) ? "selected" : "");

/* ===================================== شريط البحث */

const searchBar = (q: Query, workers: User[]) => html`<form
  class="card mb-4 grid gap-3"
  method="get"
  action="/"
>
  <label class="field">
    <span class="label">بحث باسم العميل أو رقمه أو اسم العامل</span>
    <input class="input h-12 text-base" name="q" value="${q.q}" placeholder="مثال: مؤسسة البناء" />
  </label>
  <div class="grid grid-cols-2 gap-3">
    <label class="field">
      <span class="label">من تاريخ</span>
      <input class="input date h-12 text-base" type="date" name="from" value="${q.from}" />
    </label>
    <label class="field">
      <span class="label">إلى تاريخ</span>
      <input class="input date h-12 text-base" type="date" name="to" value="${q.to}" />
    </label>
  </div>
  <label class="field">
    <span class="label">العامل</span>
    <select class="select h-12 text-base" name="worker">
      <option value="0">كل العمال</option>
      ${workers.map((w) => html`<option value="${w.id}" ${sel(q.worker, w.id)}>${w.name} · ${roleLabel(w.role)}</option>`)}
    </select>
  </label>
  <div class="grid grid-cols-2 gap-3">
    <button class="btn btn-lg">${icon("search")} بحث</button>
    <a class="btn btn-outline btn-lg justify-center" href="/">${icon("rotate-ccw")} الكل</a>
  </div>
</form>`;

/* ===================================== لوحة المدير */

export function managerPage(
  user: User,
  d: {
    q: Query;
    workers: User[];
    sales: Sale[];
    diesel: DieselLog[];
    st: { count: number; due: number; paid: number; remaining: number; mins: number };
    dt: { count: number; liters: number; cost: number; hours: number };
    pending: number;
    audit: AuditRow[];
  },
) {
  return shell(
    "لوحة المدير",
    user,
    "/",
    html`${pageTitle("لوحة المدير", "كل عمليات المبيعات والديزل من جميع العمال، لحظة بلحظة.")}
      ${d.pending > 0
        ? html`<a
            class="alert mb-4 flex items-center gap-2 border-[var(--warning)] bg-[var(--warning-soft)] text-[var(--warning-strong)]"
            href="/workers"
            >${icon("user-plus")} لديك ${d.pending} طلب تسجيل بانتظار موافقتك — اضغط للمراجعة</a
          >`
        : ""}
      ${msgBox()}
      <a class="btn btn-outline btn-lg mb-2 w-full justify-center" href="/historical-import">${icon("file-up")} استيراد سجلات تاريخية</a>
      <a class="btn btn-outline btn-lg mb-5 w-full justify-center" href="/backup">${icon("download")} النسخة الاحتياطية للمشروع · حفظ PDF</a>
      ${searchBar(d.q, d.workers)}

      <h2 class="mb-2 font-display text-xl font-extrabold">إجمالي المبيعات</h2>
      <div class="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        ${kpi("عدد العمليات", n(d.st.count))} ${kpi("إجمالي المستحق", money(d.st.due))}
        ${kpi("إجمالي المدفوع", money(d.st.paid))} ${kpi("الديون المتبقية", money(d.st.remaining))}
      </div>
      <p class="mb-5 text-sm text-muted">
        إجمالي مدة العمل: ${Math.floor(Number(d.st.mins) / 60)} ساعة و${Number(d.st.mins) % 60} دقيقة
      </p>

      <h2 class="mb-2 font-display text-xl font-extrabold">إجمالي الديزل والتشغيل</h2>
      <div class="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        ${kpi("عدد التسجيلات", n(d.dt.count))} ${kpi("اللترات المستلمة", `${n(d.dt.liters)} لتر`)}
        ${kpi("تكلفة الديزل", money(d.dt.cost))} ${kpi("ساعات التشغيل", `${n(d.dt.hours)} ساعة`)}
      </div>

      <div class="alert mb-5 flex items-start gap-2 border-border bg-surface-2 text-ink">
        ${icon("shield-check", "icon h-5 w-5 shrink-0 text-accent-text")}
        <span class="text-sm">
          <b>أنت وحدك من يعدّل ويحذف ويصحّح.</b> سجلات العمال مقفلة في قاعدة البيانات بعد الحفظ، وكل تصحيح تجريه يُسجَّل
          باسمك ويصل هاتف العامل تلقائياً.
        </span>
      </div>

      <h2 class="mb-2 font-display text-xl font-extrabold">عمليات المبيعات والعملاء</h2>
      ${d.sales.length === 0
        ? html`<div class="empty">لا توجد عمليات مطابقة للبحث.</div>`
        : html`<div class="grid gap-2">${clientGroups(d.sales).map(clientGroupCard)}</div>`}

      <h2 class="mb-2 mt-8 font-display text-xl font-extrabold">عمليات الديزل والتشغيل</h2>
      ${d.diesel.length === 0
        ? html`<div class="empty">لا توجد تسجيلات مطابقة للبحث.</div>`
        : html`<div class="grid gap-2">${d.diesel.map(dieselCard)}</div>`}

      <h2 class="mb-2 mt-8 font-display text-xl font-extrabold">سجل التصحيحات</h2>
      ${d.audit.length === 0
        ? html`<div class="empty">لم يُجرَ أي تعديل على سجلات العمال حتى الآن.</div>`
        : html`<div class="grid gap-2">
            ${d.audit.map(
              (a) => html`<article class="rounded-[var(--radius-card)] border border-border bg-surface p-3 text-sm">
                <p class="font-semibold">
                  ${a.entity === "sales" ? "عملية بيع" : "تسجيل ديزل"} رقم <span class="num">${a.entity_id}</span> ·
                  ${a.action === "delete" ? "حذف" : `تعديل ${a.field}`}
                </p>
                <p class="num mt-0.5 text-muted">${a.old_value} ← ${a.new_value}</p>
                <p class="mt-0.5 text-xs text-muted">
                  ${a.user_name} · <span class="num">${stamp(a.created_at)}</span>${a.reason
                    ? ` · السبب: ${a.reason}`
                    : ""}
                </p>
              </article>`,
            )}
          </div>`}`,
  );
}

/** حقول التصحيح المشتركة: التاريخ وسبب التصحيح. */
const fixFields = (day: string) => html`<div class="grid grid-cols-2 gap-3">
  <label class="field">
    <span class="label">تاريخ السجل</span>
    <input class="input date h-12 text-base" type="date" name="entry_date" value="${day}" />
  </label>
  <label class="field">
    <span class="label">سبب التصحيح</span>
    <input class="input h-12 text-base" name="reason" placeholder="مثال: خطأ في المبلغ" />
  </label>
</div>`;

const editedMark = (r: { edited_at: string; edited_by: string }) =>
  r.edited_at
    ? html`<span class="badge bg-[var(--warning-soft)] text-[var(--warning-strong)]"
        >${icon("pencil", "icon h-3.5 w-3.5")} صُحّح · <span class="num">${stamp(r.edited_at)}</span></span
      >`
    : "";

const clientGroups = (sales: Sale[]) => {
  const groups = new Map<string, Sale[]>();
  for (const sale of sales) {
    const key = `${(sale.client_name || "").trim().toLocaleLowerCase()}|${(sale.client_phone || "").trim()}`;
    const list = groups.get(key) ?? [];
    list.push(sale);
    groups.set(key, list);
  }
  return [...groups.values()]
    .map((items) => ({
      items: items.sort((a, b) => b.id - a.id),
      name: items[0].client_name,
      phone: items[0].client_phone,
      mins: items.reduce((sum, x) => sum + Number(x.hours || 0) * 60 + Number(x.minutes || 0), 0),
      due: items.reduce((sum, x) => sum + Number(x.amount_due || 0), 0),
      paid: items.reduce((sum, x) => sum + Number(x.amount_paid || 0), 0),
      remaining: items.reduce((sum, x) => sum + Number(x.amount_due || 0) - Number(x.amount_paid || 0), 0),
    }))
    .sort((a, b) => (b.items[0]?.id || 0) - (a.items[0]?.id || 0));
};

const clientGroupCard = (g: ReturnType<typeof clientGroups>[number]) => html`<section class="card">
  <div class="border-b border-border pb-3">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div>
        <p class="card-title">${g.name}</p>
        <p class="text-sm text-muted">${g.phone || "بدون رقم"} · ${g.items.length} عملية</p>
      </div>
      <span class="badge">${Math.floor(g.mins / 60)} ساعة و${g.mins % 60} دقيقة</span>
    </div>
    <div class="mt-3 grid grid-cols-3 gap-2 text-sm">
      <div><p class="text-xs text-muted">المستحق</p><b class="num">${money(g.due)}</b></div>
      <div><p class="text-xs text-muted">المدفوع</p><b class="num">${money(g.paid)}</b></div>
      <div><p class="text-xs text-muted">المتبقي عليه</p><b class="num ${g.remaining > 0 ? "text-[var(--danger-strong)]" : "text-[var(--success-strong)]"}">${money(g.remaining)}</b></div>
    </div>
  </div>
  <div class="mt-3 grid gap-2">
    ${g.items.map(saleCard)}
  </div>
</section>`;

const saleCard = (r: Sale) => html`<article class="card">
  <div class="flex flex-wrap items-start justify-between gap-2">
    <div class="min-w-0">
      <p class="card-title">${r.client_name} <span class="text-sm font-semibold text-accent-text">· ${dur(r.hours, r.minutes)}</span></p>
      <p class="text-sm text-muted">${r.client_phone || "بدون رقم"}</p>
    </div>
    <div class="text-left">
      <p class="num text-xs text-muted">${stamp(r.created_at)}</p>
      <p class="text-xs text-muted">سجّلها: ${r.user_name}</p>
      ${editedMark(r)}
    </div>
  </div>
  <div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
    <span>المستحق: <b class="num">${money(r.amount_due)}</b></span>
    <span>المدفوع: <b class="num">${money(r.amount_paid)}</b></span>
    <span class="${Number(r.remaining) > 0 ? "text-[var(--danger-strong)]" : "text-[var(--success-strong)]"}"
      >المتبقي: <b class="num">${money(r.remaining)}</b></span
    >
  </div>
  ${r.note ? html`<p class="mt-1 text-sm text-muted">${r.note}</p>` : ""}
  <div class="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3">
    <button class="btn btn-outline" data-modal="#sale-${r.id}">${icon("pencil")} تعديل</button>
    <button
      class="btn btn-ghost text-[var(--danger-strong)]"
      hx-post="/sales/${r.id}/delete"
      hx-target="#msg"
      hx-swap="innerHTML"
      hx-confirm="حذف عملية ${r.client_name} نهائياً؟"
    >
      ${icon("trash-2")} حذف
    </button>
  </div>

  <dialog id="sale-${r.id}" class="modal">
    <h3 class="font-display text-lg font-extrabold">تعديل عملية ${r.client_name}</h3>
    <form class="mt-3 grid gap-3" hx-post="/sales/${r.id}" hx-target="#msg" hx-swap="innerHTML" novalidate>
      <label class="field">
        <span class="label">اسم العميل</span>
        <input class="input h-12 text-base" name="client_name" value="${r.client_name}" required />
      </label>
      <label class="field">
        <span class="label">رقم الهاتف</span>
        <input class="input h-12 text-base" name="client_phone" value="${r.client_phone}" inputmode="tel" />
      </label>
      <div class="grid grid-cols-2 gap-3">
        <label class="field">
          <span class="label">الساعات</span>
          <input class="input h-12 text-base" name="hours" type="number" min="0" step="1" value="${r.hours}" />
        </label>
        <label class="field">
          <span class="label">الدقائق</span>
          <input class="input h-12 text-base" name="minutes" type="number" min="0" max="59" step="1" value="${r.minutes}" />
        </label>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <label class="field">
          <span class="label">المستحق</span>
          <input class="input h-12 text-base" name="amount_due" type="number" min="0" step="any" value="${r.amount_due}" />
        </label>
        <label class="field">
          <span class="label">المدفوع</span>
          <input class="input h-12 text-base" name="amount_paid" type="number" min="0" step="any" value="${r.amount_paid}" />
        </label>
      </div>
      <label class="field">
        <span class="label">ملاحظة</span>
        <input class="input h-12 text-base" name="note" value="${r.note}" />
      </label>
      ${fixFields((r.created_at || "").slice(0, 10))}
      <div class="grid grid-cols-2 gap-2">
        <button class="btn btn-lg">${icon("check")} حفظ التعديل</button>
        <button type="button" class="btn btn-outline btn-lg justify-center" data-modal-close>إلغاء</button>
      </div>
    </form>
  </dialog>
</article>`;

const dieselCard = (r: DieselLog) => html`<article class="card">
  <div class="flex flex-wrap items-start justify-between gap-2">
    <div class="min-w-0">
      <p class="card-title">${n(r.liters)} لتر · ${money(r.total_cost)}</p>
      <p class="text-sm text-muted">سعر اللتر: ${n(r.price)} · ساعات التشغيل: ${n(r.run_hours)}</p>
    </div>
    <div class="text-left">
      <p class="num text-xs text-muted">${stamp(r.created_at)}</p>
      <p class="text-xs text-muted">سجّلها: ${r.user_name}</p>
      ${editedMark(r)}
    </div>
  </div>
  ${r.note ? html`<p class="mt-1 text-sm text-muted">${r.note}</p>` : ""}
  <div class="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
    <button class="btn btn-outline" data-modal="#diesel-${r.id}">${icon("pencil")} تعديل</button>
    <button
      class="btn btn-ghost text-[var(--danger-strong)]"
      hx-post="/diesel/${r.id}/delete"
      hx-target="#msg"
      hx-swap="innerHTML"
      hx-confirm="حذف تسجيل الديزل نهائياً؟"
    >
      ${icon("trash-2")} حذف
    </button>
  </div>

  <dialog id="diesel-${r.id}" class="modal">
    <h3 class="font-display text-lg font-extrabold">تعديل تسجيل ديزل</h3>
    <form class="mt-3 grid gap-3" hx-post="/diesel/${r.id}" hx-target="#msg" hx-swap="innerHTML" novalidate>
      <label class="field">
        <span class="label">الكمية (لتر)</span>
        <input class="input h-12 text-base" name="liters" type="number" min="0" step="any" value="${r.liters}" />
      </label>
      <div class="grid grid-cols-2 gap-3">
        <label class="field">
          <span class="label">سعر اللتر</span>
          <input class="input h-12 text-base" name="price" type="number" min="0" step="any" value="${r.price}" />
        </label>
        <label class="field">
          <span class="label">إجمالي التكلفة</span>
          <input class="input h-12 text-base" name="total_cost" type="number" min="0" step="any" value="${r.total_cost}" />
        </label>
      </div>
      <label class="field">
        <span class="label">ساعات التشغيل</span>
        <input class="input h-12 text-base" name="run_hours" type="number" min="0" step="any" value="${r.run_hours}" />
      </label>
      <label class="field">
        <span class="label">ملاحظة</span>
        <input class="input h-12 text-base" name="note" value="${r.note}" />
      </label>
      ${fixFields((r.created_at || "").slice(0, 10))}
      <div class="grid grid-cols-2 gap-2">
        <button class="btn btn-lg">${icon("check")} حفظ التعديل</button>
        <button type="button" class="btn btn-outline btn-lg justify-center" data-modal-close>إلغاء</button>
      </div>
    </form>
  </dialog>
</article>`;

/* ===================================== العمال والطلبات */

export function workersPage(user: User, d: { requests: JoinRequest[]; users: User[]; tasks: (WorkerTask & {worker_name:string})[]; assignments: WorkerAssignment[]; stats: { worker: User; sales: { count: number; due: number; paid: number; remaining: number; mins: number }; diesel: { count: number; liters: number; cost: number; hours: number } }[] }) {
  return shell(
    "العمال والطلبات",
    user,
    "/workers",
    html`${pageTitle("العمال والطلبات", "أنت وحدك من يضيف العمال ويوافق على طلباتهم ويحدد صلاحياتهم.")} ${msgBox()}

      <h2 class="mb-2 font-display text-xl font-extrabold">حسابي أنا</h2>
      <form class="card grid gap-3" hx-post="/account" hx-target="#msg" hx-swap="innerHTML" novalidate>
        <p class="text-sm text-muted">
          اختر اسم مستخدم وكلمة مرور خاصة بك، وستدخل بهما من صفحة الدخول بدل البريد.
          ${user.username ? html`اسم المستخدم الحالي: <b class="num">${user.username}</b>.` : ""}
        </p>
        <label class="field">
          <span class="label">الاسم الظاهر</span>
          <input class="input h-12 text-base" name="name" value="${user.name}" required />
        </label>
        <label class="field">
          <span class="label">اسم المستخدم (حروف إنجليزية أو أرقام، بدون مسافات)</span>
          <input
            class="input h-12 text-base"
            name="username"
            value="${user.username}"
            pattern="[A-Za-z0-9._-]{3,24}"
            placeholder="مثال: ahmed2026"
            required
          />
        </label>
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="field">
            <span class="label">كلمة المرور الجديدة (٨ أحرف فأكثر)</span>
            <input class="input h-12 text-base" name="password" type="password" minlength="8" autocomplete="new-password" />
          </label>
          <label class="field">
            <span class="label">تأكيد كلمة المرور</span>
            <input class="input h-12 text-base" name="password2" type="password" minlength="8" autocomplete="new-password" />
          </label>
        </div>
        <p class="hint">اترك خانتي كلمة المرور فارغتين إذا أردت تغيير اسم المستخدم فقط.</p>
        <button class="btn btn-lg w-full">${icon("key-round")} حفظ بيانات دخولي</button>
      </form>




      <h2 class="mb-2 mt-8 font-display text-xl font-extrabold">طلبات التسجيل (${d.requests.length})</h2>
      ${d.requests.length === 0
        ? html`<div class="empty">لا توجد طلبات جديدة.</div>`
        : html`<div class="grid gap-2">
            ${d.requests.map(
              (r) => html`<article class="card">
                <p class="card-title">${r.name}</p>
                <p class="num text-sm text-muted">${r.phone}</p>
                <p class="mt-1 text-sm">طلب العمل في: <b>${roleLabel(r.role_wanted)}</b></p>
                ${r.note ? html`<p class="mt-1 text-sm text-muted">${r.note}</p>` : ""}
                <p class="num mt-1 text-xs text-muted">${stamp(r.created_at)}</p>
                <form class="mt-3 grid gap-2" hx-post="/requests/${r.id}/approve" hx-target="#msg" hx-swap="innerHTML">
                  <label class="field">
                    <span class="label">الصلاحية التي تمنحها له</span>
                    <select class="select h-12 text-base" name="role">
                      <option value="sales" ${sel(r.role_wanted, "sales")}>المبيعات والعملاء</option>
                    </select>
                  </label>
                  <div class="grid grid-cols-2 gap-2">
                    <button class="btn btn-lg">${icon("check")} موافقة</button>
                    <button
                      type="button"
                      class="btn btn-outline btn-lg justify-center text-[var(--danger-strong)]"
                      hx-post="/requests/${r.id}/reject"
                      hx-target="#msg"
                      hx-swap="innerHTML"
                      hx-confirm="رفض طلب ${r.name}؟"
                    >
                      ${icon("x")} رفض
                    </button>
                  </div>
                </form>
              </article>`,
            )}
          </div>`}


      <h2 class="mb-2 mt-8 font-display text-xl font-extrabold">توزيع مهام العمل على العمال</h2>
      <p class="mb-3 text-sm text-muted">أنشئ مهمة محددة، واختر العامل المسؤول والموعد والأولوية. تظهر المهمة في حساب العامل، ويمكنه تحديث حالتها وإرسال ملاحظات الإنجاز.</p>
      <form class="card grid gap-3" hx-post="/tasks" hx-target="#msg" hx-swap="innerHTML">
        <label class="field"><span class="label">العامل المسؤول</span>
          <select class="select h-12 text-base" name="worker_id" required>
            <option value="">اختر العامل</option>
            ${d.users.filter(u => u.role !== "manager").map(u => html`<option value="${u.id}">${u.name}</option>`)}
          </select>
        </label>
        <label class="field"><span class="label">عنوان المهمة</span><input class="input h-12 text-base" name="title" required placeholder="مثال: متابعة تشغيل المشروع" /></label>
        <label class="field"><span class="label">تفاصيل وتعليمات المهمة</span><textarea class="input min-h-20" name="description" placeholder="اكتب المطلوب من العامل بالتفصيل"></textarea></label>
        <div class="grid grid-cols-2 gap-3">
          <label class="field"><span class="label">موعد الإنجاز</span><input class="input date h-12 text-base" type="date" name="due_date" /></label>
          <label class="field"><span class="label">الأولوية</span><select class="select h-12 text-base" name="priority"><option value="normal">عادية</option><option value="high">عالية</option><option value="low">منخفضة</option></select></label>
        </div>
        <button class="btn btn-lg w-full">${icon("clipboard-check")} إسناد المهمة للعامل</button>
      </form>
      <h3 class="mb-2 mt-5 font-display text-lg font-bold">متابعة المهام المسندة (${d.assignments.length})</h3>
      ${d.assignments.length ? html`<div class="grid gap-2">${d.assignments.map(t => html`
        <article class="card">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div><p class="card-title">${t.title}</p><p class="text-sm text-muted">${t.worker_name}</p></div>
            <span class="badge ${t.status === "completed" ? "bg-[var(--success-soft)] text-[var(--success-strong)]" : t.status === "in_progress" ? "bg-accent-soft text-accent-strong" : ""}">${t.status === "completed" ? "مكتملة" : t.status === "in_progress" ? "قيد التنفيذ" : "لم تبدأ"}</span>
          </div>
          ${t.description ? html`<p class="mt-2 text-sm">${t.description}</p>` : ""}
          <div class="mt-2 flex flex-wrap gap-3 text-xs text-muted"><span>الأولوية: ${t.priority === "high" ? "عالية" : t.priority === "low" ? "منخفضة" : "عادية"}</span>${t.due_date ? html`<span>الموعد: <b class="num">${t.due_date}</b></span>` : ""}</div>
          ${t.worker_note ? html`<div class="mt-2 rounded-lg bg-surface-2 p-2 text-sm"><b>ملاحظة العامل:</b> ${t.worker_note}</div>` : ""}
          <button class="btn btn-ghost mt-2 text-[var(--danger-strong)]" hx-post="/tasks/${t.id}/delete" hx-target="#msg" hx-swap="innerHTML" hx-confirm="حذف هذه المهمة؟">${icon("trash-2")} حذف المهمة</button>
        </article>`).join("")}</div>` : html`<div class="empty">لم تُسند مهام تنفيذية بعد.</div>`}

      <h2 class="mb-2 mt-8 font-display text-xl font-extrabold">لوحة تحديد مهام العمال</h2>
      <p class="mb-3 text-sm text-muted">حدد العامل والمهام المسموحة له والفترة الزمنية. إذا بدأ تعيين المهام لعامل، تصبح هذه التعيينات هي المرجع لتحديد ما يستطيع تسجيله في الأيام المحددة.</p>
      <form class="card grid gap-3" hx-post="/worker-tasks" hx-target="#msg" hx-swap="innerHTML">
        <label class="field"><span class="label">العامل</span>
          <select class="select h-12 text-base" name="worker_id" required>
            <option value="">اختر العامل</option>
            ${d.users.filter((u) => u.role !== "manager").map((u) => html`<option value="${u.id}">${u.name}</option>`)}
          </select>
        </label>
        <div class="grid grid-cols-2 gap-3">
          <label class="field"><span class="label">من تاريخ</span><input class="input date h-12 text-base" type="date" name="start_date" required /></label>
          <label class="field"><span class="label">إلى تاريخ</span><input class="input date h-12 text-base" type="date" name="end_date" required /></label>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <label class="flex items-center gap-2 rounded-xl border border-border p-3"><input type="checkbox" name="task" value="sales" /> <span>المبيعات والعملاء</span></label>
        </div>
        <button class="btn btn-lg w-full">${icon("clipboard-check")} حفظ مهام العامل</button>
      </form>
      <h3 class="mb-2 mt-4 font-display text-lg font-bold">المهام المعيّنة حالياً</h3>
      ${d.tasks.length ? html`<div class="grid gap-2">${d.tasks.map((t) => html`<article class="card flex items-center justify-between gap-2">
        <div><p class="font-bold">${t.worker_name} · ${t.task_key === "sales" ? "المبيعات والعملاء" : "الديزل والتشغيل"}</p><p class="num text-xs text-muted">${t.start_date} — ${t.end_date}</p></div>
        <button class="btn btn-ghost text-[var(--danger-strong)]" hx-post="/worker-tasks/${t.id}/delete" hx-target="#msg" hx-swap="innerHTML" hx-confirm="حذف هذا التكليف؟">${icon("trash-2")} حذف</button>
      </article>`)}</div>` : html`<div class="empty">لم تُحدد مهام خاصة للعمال بعد.</div>`}
      
      <h2 class="mb-2 mt-8 font-display text-xl font-extrabold">إضافة عامل جديد</h2>
      <p class="mb-3 text-sm text-muted">أدخل اسم العامل ورقم هاتفه وحدد صلاحياته. سيصدر التطبيق رمزاً من ٦ أرقام، ويحتاج العامل إلى الهاتف والرمز معاً للدخول.</p>
      <form class="card grid gap-3" hx-post="/workers" hx-target="#msg" hx-swap="innerHTML" novalidate>
        <label class="field"><span class="label">اسم العامل</span><input class="input h-12 text-base" name="name" required /></label>
        <label class="field"><span class="label">رقم هاتف العامل</span><input class="input h-12 text-base" name="phone" type="tel" inputmode="tel" required placeholder="أدخل رقم الهاتف" /></label>
        <label class="field"><span class="label">نوع العمل والصلاحية</span>
          <select class="select h-12 text-base" name="role">
            <option value="sales">المبيعات والعملاء</option>
          </select>
        </label>
        <button class="btn btn-lg w-full">${icon("user-plus")} إنشاء حساب العامل وإصدار الرمز</button>
      </form>

      <h2 class="mb-2 mt-8 font-display text-xl font-extrabold">ملخص أداء كل عامل</h2>
      <p class="mb-3 text-sm text-muted">الأرقام محسوبة من التسجيلات المحفوظة باسم كل عامل، وتتحدث عند فتح الصفحة.</p>
      <div class="mb-6 grid gap-3">
        ${d.stats.map((s) => html`<article class="card">
          <div class="mb-3 flex items-center justify-between gap-2">
            <p class="card-title">${s.worker.name}</p>
            <span class="badge">${roleLabel(s.worker.role)}</span>
          </div>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
            ${kpi("ساعات العمل", `${Math.floor(s.sales.mins / 60)}س ${s.sales.mins % 60}د`)}
            ${kpi("الديزل المسجل", `${n(s.diesel.liters)} لتر`)}
            ${kpi("ساعات تشغيل الديزل", `${n(s.diesel.hours)} ساعة`)}
            ${kpi("تكلفة الديزل", money(s.diesel.cost))}
            ${kpi("المبالغ المستلمة", money(s.sales.paid))}
            ${kpi("المستحق", money(s.sales.due))}
            ${kpi("ديون العملاء", money(s.sales.remaining))}
            ${kpi("عدد تسجيلات البيع", n(s.sales.count))}
          </div>
        </article>`)}
      </div>

      <h2 class="mb-2 mt-8 font-display text-xl font-extrabold">الحسابات (${d.users.length})</h2>
      <div class="grid gap-2">
        ${d.users.map(
          (u) => html`<article class="card">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="card-title">${u.name} ${u.id === user.id ? html`<span class="badge">أنت</span>` : ""}</p>
                <p class="num text-sm text-muted">
                  ${u.username ? html`اسم المستخدم: ${u.username} · ` : ""}${u.phone || "بدون رقم"}
                </p>
                <p class="text-sm text-muted">${roleLabel(u.role)}</p>
              </div>
              ${u.active === 1
                ? html`<span class="badge bg-accent-soft text-accent-strong">نشط</span>`
                : html`<span class="badge bg-[var(--danger-soft)] text-[var(--danger-strong)]">موقوف</span>`}
            </div>
            <div class="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
              <button type="button" class="btn btn-outline" data-worker-edit="user-${u.id}">${icon("pencil")} تعديل</button>
              ${u.role === "manager"
                ? html`<span class="btn btn-ghost pointer-events-none opacity-50">${icon("shield")} مدير</span>`
                : html`<button
                    class="btn btn-ghost"
                    hx-post="/workers/${u.id}/toggle"
                    hx-target="#msg"
                    hx-swap="innerHTML"
                    hx-confirm="${u.active === 1 ? `إيقاف حساب ${u.name}؟` : `تفعيل حساب ${u.name}؟`}"
                  >
                    ${icon("power")} ${u.active === 1 ? "إيقاف" : "تفعيل"}
                  </button>`}
              ${u.role === "manager" ? html`<span class="btn btn-ghost pointer-events-none opacity-50">${icon("shield")} محمي</span>` : html`<form class="contents" method="post" action="/workers/${u.id}/delete" hx-post="/workers/${u.id}/delete" hx-target="#msg" hx-swap="innerHTML" hx-confirm="حذف حساب ${u.name} من قائمة العمال؟ سيُمنع من الدخول وتبقى جميع مبيعاته وسجلاته المحاسبية محفوظة."><button type="submit" class="btn btn-ghost text-[var(--danger-strong)]">${icon("trash-2")} حذف</button></form>`}
            </div>

            <dialog id="user-${u.id}" class="modal">
              <h3 class="font-display text-lg font-extrabold">تعديل حساب ${u.name}</h3>
              <form class="mt-3 grid gap-3" hx-post="/workers/${u.id}" hx-target="#msg" hx-swap="innerHTML" novalidate>
                <label class="field">
                  <span class="label">الاسم</span>
                  <input class="input h-12 text-base" name="name" value="${u.name}" required />
                </label>
                <label class="field">
                  <span class="label">رقم الهاتف</span>
                  <input class="input h-12 text-base" name="phone" value="${u.phone}" inputmode="tel" />
                </label>
                <label class="field">
                  <span class="label">اسم المستخدم</span>
                  <input
                    class="input h-12 text-base"
                    name="username"
                    value="${u.username}"
                    pattern="[A-Za-z0-9._-]{3,24}"
                  />
                </label>
                <label class="field">
                  <span class="label">البريد (للمدير فقط، اختياري)</span>
                  <input class="input h-12 text-base" name="email" value="${u.email}" />
                </label>
                <label class="field">
                  <span class="label">الصلاحية</span>
                  <select class="select h-12 text-base" name="role">
                    <option value="sales" ${sel(u.role, "sales")}>المبيعات والعملاء</option>
                    <option value="manager" ${sel(u.role, "manager")}>مدير</option>
                  </select>
                </label>
                <label class="field">
                  <span class="label">كلمة مرور جديدة (اتركها فارغة لعدم التغيير)</span>
                  <input class="input h-12 text-base" name="password" minlength="8" />
                </label>
                <div class="grid grid-cols-2 gap-2">
                  <button class="btn btn-lg">${icon("check")} حفظ</button>
                  <button type="button" class="btn btn-outline btn-lg justify-center" data-modal-close>إلغاء</button>
                </div>
              </form>
            </dialog>
          </article>`,
        )}
      </div>`,
  );
}
