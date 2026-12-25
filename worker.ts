import { html } from "../../lib/html";
import { icon } from "./layout";
import { today } from "../models/core";
import type { AuditRow, DieselLog, Sale, User } from "../models/core";
import { dur, kpi, money, msgBox, n, pageTitle, shell, stamp } from "./shell";

import type { WorkerAssignment } from "../models/core";
import type { WorkerPermissions } from "../models/worker-permissions";

export const workerTasksBlock = (tasks: WorkerAssignment[]) => html`
  <section id="worker-tasks" hx-get="/my/tasks" hx-trigger="every 25s, online from:window" hx-swap="outerHTML" class="mt-6 grid gap-3">
    <div><h2 class="font-display text-xl font-extrabold">مهامي المكلف بها</h2>
      <p class="text-sm text-muted">هذه المهام أرسلها المدير إلى حسابك. حدّث حالة التنفيذ وأرسل ملاحظاتك.</p></div>
    ${tasks.length ? html`<div class="grid gap-2">${tasks.map(t => html`
      <article class="card">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div><p class="card-title">${t.title}</p><p class="text-sm text-muted">${t.description || "لا توجد تفاصيل إضافية"}</p></div>
          <span class="badge ${t.status === "completed" ? "bg-[var(--success-soft)] text-[var(--success-strong)]" : t.status === "in_progress" ? "bg-accent-soft text-accent-strong" : ""}">${t.status === "completed" ? "مكتملة" : t.status === "in_progress" ? "قيد التنفيذ" : "لم تبدأ"}</span>
        </div>
        <div class="mt-2 flex flex-wrap gap-2 text-xs text-muted">
          <span>الأولوية: ${t.priority === "high" ? "عالية" : t.priority === "low" ? "منخفضة" : "عادية"}</span>
          ${t.due_date ? html`<span>موعد الإنجاز: <b class="num">${t.due_date}</b></span>` : ""}
        </div>
        <form class="mt-3 grid gap-2 border-t border-border pt-3" hx-post="/my/tasks/${t.id}" hx-target="#msg" hx-swap="innerHTML">
          <label class="field"><span class="label">حالة المهمة</span>
            <select class="select h-11" name="status">
              <option value="assigned" ${t.status === "assigned" ? "selected" : ""}>لم تبدأ</option>
              <option value="in_progress" ${t.status === "in_progress" ? "selected" : ""}>قيد التنفيذ</option>
              <option value="completed" ${t.status === "completed" ? "selected" : ""}>مكتملة</option>
            </select>
          </label>
          <label class="field"><span class="label">ملاحظات الإنجاز</span><textarea class="input min-h-20" name="worker_note" placeholder="اكتب ما تم إنجازه أو أي عائق">${t.worker_note || ""}</textarea></label>
          <button class="btn btn-outline w-full">تحديث حالة المهمة</button>
        </form>
      </article>`).join("")}</div>` : html`<div class="empty">لا توجد مهام مكلف بها حالياً.</div>`}
  </section>`;


/* ملاحظة القفل تحت نموذج الإدخال */
const lockNote = html`<p class="mt-3 flex items-start gap-2 text-xs text-muted">
  ${icon("lock", "icon h-4 w-4 shrink-0")}
  <span>
    بعد الحفظ يصبح السجل مقفلاً نهائياً: لا يمكنك تعديل التاريخ أو المدة أو المبلغ أو المدفوع أو الدين ولا حذف السجل —
    المدير وحده يصحّح. تظهر لك سجلاتك أنت فقط.
  </span>
</p>`;

/** شريط «للقراءة فقط» أعلى قائمة السجلات. */
const readOnlyBar = (count: number) => html`<div
  class="alert mb-3 flex items-start gap-2 border-border bg-surface-2 text-ink"
>
  ${icon("shield-check", "icon h-5 w-5 shrink-0 text-accent-text")}
  <span class="text-sm">
    <b>سجلاتي (${n(count)}) — محفوظة للقراءة فقط.</b>
    الحماية مطبّقة في قاعدة البيانات نفسها، لا في إخفاء الأزرار فقط. أي تصحيح يجريه المدير يظهر هنا تلقائياً عند توفر
    الإنترنت.
  </span>
</div>`;

const lockedBadge = (r: { locked: number; edited_at: string; edited_by: string }) => html`<div
  class="mt-2 flex flex-wrap items-center gap-2 border-t border-border pt-2"
>
  <span class="badge bg-surface-2 text-muted">${icon("lock", "icon h-3.5 w-3.5")} محفوظ ومقفل</span>
  ${r.edited_at
    ? html`<span class="badge bg-[var(--warning-soft)] text-[var(--warning-strong)]"
        >${icon("pencil", "icon h-3.5 w-3.5")} صححه المدير ${r.edited_by ? `· ${r.edited_by}` : ""} ·
        <span class="num">${stamp(r.edited_at)}</span></span
      >`
    : ""}
</div>`;

/** قائمة تصحيحات المدير على سجلات هذا العامل. */
const correctionsBlock = (rows: AuditRow[]) =>
  rows.length === 0
    ? ""
    : html`<section class="card mt-6 grid gap-2">
        <h2 class="font-display text-lg font-extrabold">${icon("history")} تصحيحات المدير على سجلاتي</h2>
        <ul class="grid gap-2">
          ${rows.map(
            (a) => html`<li class="rounded-[var(--radius-card)] border border-border bg-surface-2 p-2.5 text-sm">
              <p class="font-semibold">
                ${a.action === "delete" ? "حذف سجل" : `تعديل: ${a.field}`}
                <span class="num text-xs font-normal text-muted"> · ${stamp(a.created_at)}</span>
              </p>
              <p class="num mt-0.5 text-sm text-muted">${a.old_value} ← ${a.new_value}</p>
              <p class="mt-0.5 text-xs text-muted">
                بواسطة ${a.user_name}${a.reason ? ` · السبب: ${a.reason}` : ""}
              </p>
            </li>`,
          )}
        </ul>
      </section>`;

/** الغلاف المتزامن: يُحدَّث من الخادم تلقائياً كل ٢٠ ثانية وعند عودة الإنترنت. */
const syncWrap = (body: string) => html`<section
  id="myrecords"
  hx-get="/my/records"
  hx-trigger="every 20s, online from:window"
  hx-target="this"
  hx-swap="outerHTML"
>
  ${body}
  <p class="mt-3 flex items-center gap-2 text-xs text-muted">
    ${icon("refresh-cw", "icon h-3.5 w-3.5")} تتم المزامنة تلقائياً مع تعديلات المدير عند توفر الإنترنت.
  </p>
</section>`;


/* ===================================== العامل الأول: المبيعات والعملاء */

export type SalesTotals = { count: number; due: number; paid: number; remaining: number; mins: number };
export type DieselTotals = { count: number; liters: number; cost: number; hours: number };

export type SalesData = {
  rows: Sale[];
  totals: SalesTotals;
  dieselSummary?: DieselTotals;
  corrections: AuditRow[];
};

/* إجماليات آمنة: أي ملخص ناقص لا يوقف صفحة العامل */
const salesSum = (t?: Partial<SalesTotals>): SalesTotals => ({
  count: Number(t?.count) || 0,
  due: Number(t?.due) || 0,
  paid: Number(t?.paid) || 0,
  remaining: Number(t?.remaining) || 0,
  mins: Number(t?.mins) || 0,
});

const dieselSum = (t?: Partial<DieselTotals>): DieselTotals => ({
  count: Number(t?.count) || 0,
  liters: Number(t?.liters) || 0,
  cost: Number(t?.cost) || 0,
  hours: Number(t?.hours) || 0,
});

const workerClientGroups = (rows: Sale[]) => {
  const groups = new Map<string, Sale[]>();
  for (const row of rows) {
    const key = `${(row.client_name || "").trim().toLocaleLowerCase()}|${(row.client_phone || "").trim()}`;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }
  return [...groups.values()].map((items) => ({
    name: items[0].client_name,
    phone: items[0].client_phone,
    items: items.sort((a, b) => b.id - a.id),
    mins: items.reduce((sum, x) => sum + Number(x.hours || 0) * 60 + Number(x.minutes || 0), 0),
    due: items.reduce((sum, x) => sum + Number(x.amount_due || 0), 0),
    paid: items.reduce((sum, x) => sum + Number(x.amount_paid || 0), 0),
    remaining: items.reduce((sum, x) => sum + Number(x.amount_due || 0) - Number(x.amount_paid || 0), 0),
  })).sort((a, b) => (b.items[0]?.id || 0) - (a.items[0]?.id || 0));
};

const workerClientReport = (rows: Sale[]) => {
  const groups = workerClientGroups(rows);
  return html`<section class="mt-6 grid gap-3">
    <div><h2 class="font-display text-xl font-extrabold">تقرير جميع عملائي</h2>
      <p class="text-sm text-muted">ملخص كل عميل وعملياته المسجلة في حسابك.</p></div>
    ${groups.length === 0 ? html`<div class="empty">لا توجد عمليات لعرض التقرير.</div>` : groups.map((g) => html`
      <article class="card">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div><p class="card-title">${g.name}</p><p class="text-xs text-muted">${g.phone || "بدون رقم"} · ${g.items.length} عملية</p></div>
          <span class="badge">${Math.floor(g.mins / 60)} ساعة و${g.mins % 60} دقيقة</span>
        </div>
        <div class="mt-3 grid grid-cols-3 gap-2 text-sm">
          <div><p class="text-xs text-muted">المستحق</p><b class="num">${money(g.due)}</b></div>
          <div><p class="text-xs text-muted">المدفوع</p><b class="num">${money(g.paid)}</b></div>
          <div><p class="text-xs text-muted">${g.remaining > 0 ? "الدين" : g.remaining < 0 ? "رصيد للعميل" : "الحساب"}</p><b class="num ${g.remaining > 0 ? "text-[var(--danger-strong)]" : "text-[var(--success-strong)]"}">${money(Math.abs(g.remaining))}</b></div>
        </div>
        <div class="mt-3 grid gap-2">
          ${g.items.map((r) => html`<div class="rounded-[var(--radius-card)] border border-border bg-surface-2 p-3">
            <div class="flex flex-wrap justify-between gap-2 text-sm"><b>${stamp(r.created_at)}</b><span class="font-semibold text-accent-text">${dur(r.hours, r.minutes)}</span></div>
            <div class="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <span>المستحق: <b class="num">${money(r.amount_due)}</b></span>
              <span>المدفوع: <b class="num">${money(r.amount_paid)}</b></span>
              <span>${Number(r.amount_due) > Number(r.amount_paid) ? "الدين" : Number(r.amount_paid) > Number(r.amount_due) ? "رصيد للعميل" : "الحالة"}: <b class="num">${money(Math.abs(Number(r.amount_due) - Number(r.amount_paid)))}</b></span>
            </div>
            ${r.note ? html`<p class="mt-1 text-xs text-muted">${r.note}</p>` : ""}
          </div>`)}
        </div>
      </article>`)}
  </section>`;
};

export const salesRecords = (data: SalesData) => {
  const d = { ...data, totals: salesSum(data.totals), dieselSummary: dieselSum(data.dieselSummary) };
  return syncWrap(html`<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
      ${kpi("عملياتي", n(d.totals.count))} ${kpi("إجمالي المستحق", money(d.totals.due))}
      ${kpi("المدفوع", money(d.totals.paid))}
      ${kpi(d.totals.remaining < 0 ? "صافي رصيد العملاء" : "صافي دين العملاء", money(Math.abs(d.totals.remaining)))}
    </div>
    <div class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
      ${kpi("ساعات عملي", `${Math.floor(d.totals.mins / 60)}س ${d.totals.mins % 60}د`)}
      ${kpi("الديزل المسجل", `${n(d.dieselSummary.liters)} لتر`)}
      ${kpi("تكلفة الديزل", money(d.dieselSummary.cost))}
      ${kpi("ساعات تشغيل الديزل", `${n(d.dieselSummary.hours)} ساعة`)}
    </div>

    <h2 class="mb-2 mt-6 font-display text-xl font-extrabold">كل سجلاتي</h2>
    ${readOnlyBar(d.totals.count)}
    ${d.rows.length === 0
      ? html`<div class="empty">لم تسجل أي عملية بعد.</div>`
      : html`<div class="grid gap-2">
          ${d.rows.map(
            (r) => html`<article class="card">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="card-title">${r.client_name} <span class="text-sm font-semibold text-accent-text">· ${dur(r.hours, r.minutes)}</span></p>
                  <p class="text-sm text-muted">${r.client_phone || "بدون رقم"}</p>
                </div>
                <p class="num text-xs text-muted">${stamp(r.created_at)}</p>
              </div>
              <div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <span>المستحق: <b class="num">${money(r.amount_due)}</b></span>
                <span>المدفوع: <b class="num">${money(r.amount_paid)}</b></span>
                ${Number(r.remaining) > 0
                  ? html`<span class="text-[var(--danger-strong)]">الدين: <b class="num">${money(r.remaining)}</b></span>`
                  : Number(r.remaining) < 0
                    ? html`<span class="text-[var(--success-strong)]">رصيد للعميل: <b class="num">${money(-Number(r.remaining))}</b></span>`
                    : html`<span class="text-muted">الحساب مسدد</span>`}
              </div>
              ${r.note ? html`<p class="mt-1 text-sm text-muted">${r.note}</p>` : ""} ${lockedBadge(r)}
            </article>`,
          )}
        </div>`}
    ${workerClientReport(d.rows)}
    ${correctionsBlock(d.corrections)}`);
};

export function salesWorkerPage(user: User, d: SalesData, hourlyRate:number, customers: Array<{name:string;phone:string;due:number;paid:number;balance:number;mins:number;count:number}> = [], permissions:WorkerPermissions = {pages:{sales:true,customers:true,records:true,tasks:true},actions:{add_sale:true},fields:{entry_date:true,client_phone:true,amount_paid:true,note:true}}) {
  return shell(
    "تسجيل المبيعات",
    user,
    "/",
    html`${pageTitle("تسجيل عملية بيع", "اكتب بيانات العميل والمبلغ، والمتبقي يُحسب تلقائياً.")} ${msgBox()}

      ${permissions.pages.sales && permissions.actions.add_sale ? html`<form
        class="card grid gap-3"
        hx-post="/sales"
        hx-target="#msg"
        hx-swap="innerHTML"
        data-amount-form
        data-hourly-rate="${hourlyRate}"
        novalidate
      >
        ${permissions.fields.entry_date ? html`<label class="field"><span class="label">تاريخ التسجيل</span><input class="input h-12 text-base" name="entry_date" type="date" value="${today()}" required /></label>` : html`<input type="hidden" name="entry_date" value="${today()}" />` }
        <label class="field">
          <span class="label">اختيار عميل مسجل أو إضافة عميل جديد</span>
          <input class="input h-12 text-base" name="client_name" list="worker-customer-list" required autocomplete="off" placeholder="ابحث بالاسم أو اكتب اسماً جديداً" />
          <datalist id="worker-customer-list">
            ${customers.map(c => html`<option value="${c.name}" label="${c.phone || "عميل مسجل"}"></option>`)}
          </datalist>
          <span class="text-xs text-muted">اختر اسماً من القائمة، أو اكتب اسم عميل جديد. سيظهر العميل في السجل بعد حفظ أول عملية.</span>
        </label>
        ${permissions.fields.client_phone ? html`<div class="grid grid-cols-[1fr_auto] gap-2 items-end"><label class="field"><span class="label">رقم هاتف العميل</span><input class="input h-12 text-base" name="client_phone" inputmode="tel" placeholder="رقم الهاتف" /></label><button type="button" class="btn btn-outline h-12" data-contact-picker data-name-target="[name='client_name']" data-phone-target="[name='client_phone']">جهات الاتصال</button></div>` : ""}
        <div class="grid grid-cols-2 gap-3">
          <label class="field">
            <span class="label">الساعات</span>
            <input class="input h-12 text-base" name="hours" type="number" min="0" step="1" inputmode="numeric" value="0" />
          </label>
          <label class="field">
            <span class="label">الدقائق</span>
            <input
              class="input h-12 text-base"
              name="minutes"
              type="number"
              min="0"
              max="59"
              step="1"
              inputmode="numeric"
              value="0"
            />
          </label>
        </div>
        <p class="text-xs text-muted">سعر الساعة الحالي: <b class="num">${hourlyRate.toLocaleString("en-US")} ريال</b> — يُحسب المبلغ تلقائياً حسب الساعات والدقائق.</p>
        <div class="grid grid-cols-2 gap-3">
          <label class="field">
            <span class="label">المبلغ المستحق</span>
            <input class="input h-12 text-base" name="amount_due" type="number" min="0" step="any" inputmode="decimal" value="0" readonly required />
          </label>
          ${permissions.fields.amount_paid ? html`<label class="field"><span class="label">المبلغ المدفوع</span><input class="input h-12 text-base" name="amount_paid" type="number" min="0" step="any" inputmode="decimal" value="0" /></label>` : html`<input type="hidden" name="amount_paid" value="0" />` }
        </div>
        <div class="rounded-[var(--radius-card)] bg-accent-soft px-3 py-2.5 text-accent-strong">
          <span class="text-sm font-semibold">المتبقي أو الرصيد للعميل:</span>
          <span class="num font-display text-xl font-extrabold" data-remaining>0</span>
          <span class="text-sm font-semibold">ريال</span>
        </div>
        ${permissions.fields.note ? html`<label class="field"><span class="label">ملاحظة (اختياري)</span><input class="input h-12 text-base" name="note" /></label>` : ""}
        <button class="btn btn-lg w-full">${icon("save")} حفظ العملية</button>
        ${lockNote}
      </form>` : ""}

      ${permissions.pages.customers ? html`<section class="mt-6">
        <h2 class="font-display text-xl font-extrabold mb-3">حسابات جميع العملاء</h2>
        <div class="grid grid-cols-3 gap-2 mb-3">
          ${kpi("إجمالي المستحق", money(customers.reduce((s,c)=>s+Number(c.due||0),0)))}
          ${kpi("إجمالي المدفوع", money(customers.reduce((s,c)=>s+Number(c.paid||0),0)))}
          ${kpi("المتبقي", money(customers.reduce((s,c)=>s+Number(c.balance||0),0)))}
        </div>
        ${customers.length ? html`<div class="grid gap-2">
          ${customers.map(c => html`<article class="card p-3">
            <div class="flex items-center justify-between gap-2">
              <div class="min-w-0"><a class="block truncate font-bold" href="/my/customer?name=${encodeURIComponent(c.name)}">${c.name}</a><small class="text-muted">${c.phone || "بدون رقم"} · ${c.count} عملية</small></div>
              <b class="num">${money(Math.abs(Number(c.balance||0)))}</b>
            </div>
            <div class="grid grid-cols-3 gap-2 mt-2 text-xs">
              <div><span class="text-muted block">المستحق</span><b class="num">${money(c.due)}</b></div>
              <div><span class="text-muted block">المدفوع</span><b class="num">${money(c.paid)}</b></div>
              <div><span class="text-muted block">المتبقي</span><b class="num ${c.balance>0?"text-[var(--danger-strong)]":c.balance<0?"text-[var(--success-strong)]":"text-muted"}">${money(c.balance)}</b></div>
            </div>
          </article>`) }
        </div>` : html`<div class="empty">لا توجد حسابات عملاء حتى الآن.</div>`}
        <p class="text-xs text-muted mt-2">عرض فقط: لا يمكنك تعديل بيانات العملاء أو حركاتهم. المدير وحده يصحح الحسابات.</p>
      </section>` : ""}
      ${permissions.pages.records ? html`<div class="mt-6">${salesRecords(d)}</div>` : ""}
      ${permissions.pages.tasks ? html`<div hx-get="/my/tasks" hx-trigger="load" hx-swap="outerHTML"></div>` : ""}
`,
  );
}

/* ===================================== العامل الثاني: الديزل والتشغيل */

export type DieselData = {
  rows: DieselLog[];
  totals: DieselTotals;
  salesSummary?: SalesTotals;
  corrections: AuditRow[];
};

export const dieselRecords = (data: DieselData) => {
  const d = { ...data, totals: dieselSum(data.totals), salesSummary: salesSum(data.salesSummary) };
  return syncWrap(html`<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
      ${kpi("تسجيلاتي", n(d.totals.count))} ${kpi("إجمالي اللترات", `${n(d.totals.liters)} لتر`)}
      ${kpi("إجمالي التكلفة", money(d.totals.cost))} ${kpi("ساعات التشغيل", `${n(d.totals.hours)} ساعة`)}
    </div>
    <div class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
      ${kpi("مدة العمل المسجلة", `${Math.floor(d.salesSummary.mins / 60)}س ${d.salesSummary.mins % 60}د`)}
      ${kpi("المبالغ المستلمة", money(d.salesSummary.paid))}
      ${kpi("دين العملاء", money(d.salesSummary.remaining))}
      ${kpi("إجمالي المستحق", money(d.salesSummary.due))}
    </div>

    <h2 class="mb-2 mt-6 font-display text-xl font-extrabold">كل سجلات التشغيل</h2>
    ${readOnlyBar(d.totals.count)}
    ${d.rows.length === 0
      ? html`<div class="empty">لم تسجل أي كمية بعد.</div>`
      : html`<div class="grid gap-2">
          ${d.rows.map(
            (r) => html`<article class="card">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <p class="card-title">${n(r.liters)} لتر · ${money(r.total_cost)}</p>
                <p class="num text-xs text-muted">${stamp(r.created_at)}</p>
              </div>
              <p class="mt-1 text-sm text-muted">سعر اللتر: ${n(r.price)} · ساعات التشغيل: ${n(r.run_hours)}</p>
              ${r.note ? html`<p class="mt-1 text-sm">${r.note}</p>` : ""} ${lockedBadge(r)}
            </article>`,
          )}
        </div>`}
    ${correctionsBlock(d.corrections)}`);
};

export function dieselWorkerPage(user: User, d: DieselData) {
  return shell(
    "تسجيل الديزل",
    user,
    "/",
    html`${pageTitle("تسجيل ديزل وتشغيل", "كمية الديزل المستلمة، تكلفتها، وساعات تشغيل المشروع.")} ${msgBox()} ${workerMessageBox()}

      <form class="card grid gap-3" hx-post="/diesel" hx-target="#msg" hx-swap="innerHTML" data-diesel-form novalidate>
        <label class="field">
          <span class="label">تاريخ التسجيل</span>
          <input class="input h-12 text-base" name="entry_date" type="date" value="${today()}" required />
        </label>
        <label class="field">
          <span class="label">كمية الديزل المستلمة (لتر)</span>
          <input class="input h-12 text-base" name="liters" type="number" min="0" step="any" inputmode="decimal" required />
        </label>
        <div class="grid grid-cols-2 gap-3">
          <label class="field">
            <span class="label">سعر اللتر</span>
            <input class="input h-12 text-base" name="price" type="number" min="0" step="any" inputmode="decimal" />
          </label>
          <label class="field">
            <span class="label">إجمالي التكلفة</span>
            <input class="input h-12 text-base" name="total_cost" type="number" min="0" step="any" inputmode="decimal" />
          </label>
        </div>
        <p class="hint">اكتب سعر اللتر ويُحسب الإجمالي تلقائياً، أو اكتب الإجمالي مباشرة.</p>
        <label class="field">
          <span class="label">ساعات تشغيل المشروع</span>
          <input class="input h-12 text-base" name="run_hours" type="number" min="0" step="any" inputmode="decimal" value="0" />
        </label>
        <label class="field">
          <span class="label">ملاحظات (اختياري)</span>
          <input class="input h-12 text-base" name="note" />
        </label>
        <button class="btn btn-lg w-full">${icon("save")} حفظ التسجيل</button>
        ${lockNote}
      </form>

      <div class="mt-6">${dieselRecords(d)}</div>
      <div hx-get="/my/tasks" hx-trigger="load" hx-swap="outerHTML"></div>
      `,
  );
}
