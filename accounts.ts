import { html } from "../../lib/html";
import { shell, pageTitle, msgBox, kpi, money, n, stamp, dur } from "./shell";
import { icon } from "./layout";
import type { User, Sale } from "../models/core";
import type { AccountContact, AccountEntry } from "../models/accounting";

type CustomerCard = {name:string;phone:string;mins:number;due:number;paid:number;balance:number;count:number;last_date:string;workers:string;assigned_worker_id:number;joined_date:string};
type Worker = {id:number;name:string;role:string};
const tabLink=(tab:string,current:string,label:string)=>html`<a href="/accounts?tab=${tab}" class="tab ${tab===current?"tab-active":""}" ${tab===current?'aria-current="page"':""}>${label}</a>`;
const timeLabel=(mins:number)=>dur(Math.floor((Number(mins)||0)/60),(Number(mins)||0)%60);

const printCss = `<style>
*{box-sizing:border-box}body{font-family:Arial,sans-serif;direction:rtl;color:currentColor;margin:24px;line-height:1.6}
h1,h2{margin:0 0 12px}p{margin:4px 0}.meta{color:var(--muted);font-size:12px;margin-bottom:18px}
.tools{margin-bottom:18px}.tools button{padding:10px 18px;border:0;border-radius:8px;background:var(--accent);color:var(--accent-ink);font-size:15px}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:14px 0}
.k{border:1px solid var(--border);border-radius:8px;padding:10px}.k small{display:block;color:var(--muted)}
table{width:100%;border-collapse:collapse;margin:12px 0 22px;font-size:13px}
th,td{border:1px solid var(--border);padding:8px;text-align:right}th{background:var(--surface-2)}
section{margin:18px 0;page-break-inside:avoid}
@media print{body{margin:10mm}.tools{display:none}a{color:currentColor;text-decoration:none}}
</style>`;
export function accountsPrintPage(d:{contacts:AccountContact[];summary:{cash:number;receivables:number;payables:number;income:number;expenses:number};customers:CustomerCard[];projectEntries:AccountEntry[]}) {
 const moneyPrint=(v:number)=>Number(v||0).toLocaleString("en-US")+" ريال";
 const customers=d.customers;
 return html`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>كشف الحسابات</title>${printCss}</head><body>
  <div class="tools"><button onclick="window.print()">طباعة / حفظ PDF</button></div>
  <h1>إدارة مشاريع — كشف الحسابات العام</h1><p class="meta">تاريخ إصدار الكشف: ${new Date().toLocaleString("ar-YE")}</p>
  <div class="cards"><div class="k"><small>الصندوق</small><b>${moneyPrint(d.summary.cash)}</b></div><div class="k"><small>الإيرادات</small><b>${moneyPrint(d.summary.income)}</b></div><div class="k"><small>المصروفات</small><b>${moneyPrint(d.summary.expenses)}</b></div><div class="k"><small>مستحقات العملاء</small><b>${moneyPrint(d.summary.receivables)}</b></div><div class="k"><small>مستحقات الموردين</small><b>${moneyPrint(d.summary.payables)}</b></div><div class="k"><small>عدد العملاء</small><b>${customers.length}</b></div></div>
  <section><h2>كشف العملاء</h2><table><thead><tr><th>العميل</th><th>الهاتف</th><th>المستحق</th><th>المدفوع</th><th>الرصيد</th><th>العمليات</th></tr></thead><tbody>
  ${customers.map(c=>html`<tr><td>${c.name}</td><td>${c.phone||"—"}</td><td>${moneyPrint(c.due)}</td><td>${moneyPrint(c.paid)}</td><td>${moneyPrint(c.balance)}</td><td>${c.count}</td></tr>`)}
  </tbody></table></section>
  <section><h2>الموردون</h2><table><thead><tr><th>المورد</th><th>الهاتف</th><th>ملاحظات</th></tr></thead><tbody>
  ${d.contacts.filter(c=>c.kind==="supplier").map(c=>html`<tr><td>${c.name}</td><td>${c.phone||"—"}</td><td>${c.note||"—"}</td></tr>`)}
  </tbody></table></section>
  <section><h2>حركات المشروع</h2><table><thead><tr><th>التاريخ</th><th>النوع</th><th>البيان</th><th>المبلغ</th></tr></thead><tbody>
  ${d.projectEntries.map(e=>html`<tr><td>${e.entry_date}</td><td>${e.kind==="income"?"إيراد":"مصروف"}</td><td>${e.note||"—"}</td><td>${moneyPrint(e.amount)}</td></tr>`)}
  </tbody></table></section>
  <p class="meta">نهاية كشف الحسابات</p></body></html>`;
}
export function customerPrintPage(d:{name:string;rows:Sale[];contact:AccountContact|null;card?:CustomerCard}) {
 const moneyPrint=(v:number)=>Number(v||0).toLocaleString("en-US")+" ريال";
 const due=d.rows.reduce((s,r)=>s+Number(r.amount_due||0),0);
 const paid=d.rows.reduce((s,r)=>s+Number(r.amount_paid||0),0);
 const credit=d.rows.reduce((s,r)=>s+Number(r.credit_applied||0),0);
 const balance=due-paid-credit;
 const mins=d.rows.reduce((s,r)=>s+Number(r.hours||0)*60+Number(r.minutes||0),0);
 return html`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>كشف حساب ${d.name}</title>${printCss}</head><body>
  <div class="tools"><button onclick="window.print()">طباعة / حفظ PDF</button></div>
  <h1>كشف حساب العميل: ${d.name}</h1><p class="meta">تاريخ الإصدار: ${new Date().toLocaleString("ar-YE")} · الهاتف: ${d.contact?.phone||d.card?.phone||d.rows[0]?.client_phone||"—"}</p>
  <div class="cards"><div class="k"><small>إجمالي المستحق</small><b>${moneyPrint(due)}</b></div><div class="k"><small>إجمالي المدفوع</small><b>${moneyPrint(paid)}</b></div><div class="k"><small>الرصيد المستخدم</small><b>${moneyPrint(credit)}</b></div><div class="k"><small>${balance>0?"الدين المتبقي":balance<0?"رصيد للعميل":"الرصيد الصافي"}</small><b>${moneyPrint(Math.abs(balance))}</b></div><div class="k"><small>إجمالي الساعات</small><b>${Math.floor(mins/60)} ساعة و${mins%60} دقيقة</b></div><div class="k"><small>عدد العمليات</small><b>${d.rows.length}</b></div></div>
  <section><h2>تفاصيل الحركات</h2><table><thead><tr><th>التاريخ</th><th>الساعات</th><th>المستحق</th><th>المدفوع</th><th>رصيد مستخدم</th><th>المتبقي</th><th>العامل</th><th>ملاحظات</th></tr></thead><tbody>
  ${d.rows.map(r=>html`<tr><td>${r.created_at.slice(0,10)}</td><td>${r.hours}س ${r.minutes}د</td><td>${moneyPrint(r.amount_due)}</td><td>${moneyPrint(r.amount_paid)}</td><td>${moneyPrint(r.credit_applied||0)}</td><td>${moneyPrint(r.remaining)}</td><td>${r.user_name}</td><td>${r.note||"—"}</td></tr>`)}
  </tbody></table></section><p class="meta">نهاية كشف حساب العميل</p></body></html>`;
}

export function accountsPage(user:User,d:{contacts:AccountContact[];entries:AccountEntry[];summary:{cash:number;receivables:number;payables:number;income:number;expenses:number};customers:CustomerCard[];workers:Worker[];tab:string;projectEntries:AccountEntry[]}){
 const tab=d.tab||"customers";
 const totalMins=d.customers.reduce((a,c)=>a+Number(c.mins||0),0);
 const due=d.customers.reduce((a,c)=>a+Number(c.due||0),0);
 const balance=d.customers.reduce((a,c)=>a+Number(c.balance||0),0);
 const shown=tab==="customers"||tab==="general"?d.customers:[];
 const totalCustomerDue=d.customers.reduce((a,c)=>a+Number(c.due||0),0);
 const totalCustomerPaid=d.customers.reduce((a,c)=>a+Number(c.paid||0),0);
 const netBalance=d.customers.reduce((a,c)=>a+Number(c.balance||0),0);
 return shell("الحسابات",user,"/accounts",html`
  ${pageTitle("الحسابات","دفتر العملاء والديون والحركات المالية")}
  <a class="btn btn-outline w-full mb-3 justify-center" href="/accounts/pdf">طباعة / حفظ كشف الحسابات PDF</a>
  ${msgBox()}
  <div class="tabs mb-4 grid grid-cols-4 gap-1">
   ${tabLink("general",tab,"عام")}${tabLink("customers",tab,"عملاء")}${tabLink("suppliers",tab,"موردين")}${tabLink("project",tab,"مشروع")}
  </div>
  ${tab==="general"||tab==="customers"?html`
   <div class="flex items-center justify-between mb-3"><h2 class="font-display text-lg font-extrabold">قائمة العملاء</h2><span class="badge">${shown.length} عميل</span></div>
   <form class="card grid grid-cols-2 gap-2 mb-3" hx-post="/accounts/customer-profile" hx-target="#msg" hx-swap="innerHTML">
    <input class="input h-10 col-span-2" name="client_name" placeholder="اسم العميل الجديد" required>
    <input class="input h-10" name="client_phone" placeholder="رقم الهاتف">
    <input class="input h-10 date" type="date" name="joined_date" value="${new Date().toISOString().slice(0,10)}" required>
    <select class="select h-10 col-span-2" name="worker_id"><option value="0">اختر العامل المختص (اختياري)</option>${d.workers.filter(w=>w.role==="sales").map(w=>html`<option value="${w.id}">${w.name}</option>`)}</select>
    <button class="btn col-span-2">${icon("user-plus")} إضافة عميل</button>
   </form>
   ${shown.length?html`<div class="grid gap-2">${shown.map(c=>html`
    <article class="card p-3">
     <div class="flex items-center gap-3">
      <a class="min-w-0 flex-1" href="/accounts/client?name=${encodeURIComponent(c.name)}">
       <div class="font-bold truncate">${c.name}</div>
       <div class="text-xs text-muted">${c.phone||"بدون رقم"} · ${c.count} عملية</div>
      </a>
      <div class="rounded-full border border-border px-3 py-2 text-center min-w-16"><div class="num font-bold">${Math.floor(c.mins/60)}:${String(c.mins%60).padStart(2,"0")}</div><div class="text-[10px] text-muted">ساعات</div></div>
      <div class="text-left min-w-20"><div class="num font-extrabold">${money(Math.abs(c.balance))}</div><div class="inline-flex items-center justify-end gap-1 mt-1 text-xs font-bold ${c.balance>0?"text-[var(--danger-strong)]":c.balance<0?"text-[var(--success-strong)]":"text-muted"}"><span class="inline-flex items-center justify-center rounded-full w-5 h-5 ${c.balance>0?"bg-[var(--danger-soft)]":c.balance<0?"bg-[var(--success-soft)]":"bg-surface-2"}">${c.balance>0?"↑":c.balance<0?"↓":"="}</span><span>${c.balance>0?"عليه":c.balance<0?"له":"متوازن"}</span></div></div>
      <a class="btn btn-icon btn-sm" href="/accounts/client?name=${encodeURIComponent(c.name)}&add=1#new-transaction" aria-label="إضافة عملية للعميل">${icon("plus")}</a>
      <a class="btn btn-icon btn-sm" href="/accounts/client?name=${encodeURIComponent(c.name)}" aria-label="فتح حساب العميل">${icon("chevron-left")}</a>
      <form method="post" action="/accounts/customer-archive" hx-post="/accounts/customer-archive" hx-target="#msg" hx-swap="innerHTML" hx-confirm="أرشفة العميل ${c.name}؟ سيختفي من القائمة النشطة، وستبقى جميع عملياته وديونه ومدفوعاته محفوظة ويمكن الرجوع إليها في السجلات.">
       <input type="hidden" name="client_name" value="${c.name}">
       <button type="submit" class="btn btn-icon btn-sm text-[var(--danger-strong)]" aria-label="أرشفة العميل" title="أرشفة العميل">${icon("archive")}</button>
      </form>
     </div>
    </article>`)}</div>`:html`<div class="empty">لا توجد سجلات عملاء بعد. ستظهر هنا تلقائياً عند تسجيل المبيعات.</div>`}
   <div class="fixed bottom-0 inset-x-0 z-20 border-t border-border bg-surface/95 backdrop-blur">
    <div class="mx-auto max-w-3xl grid grid-cols-3 gap-1 p-2 text-center text-xs">
     <div><div class="text-muted">عليك</div><b class="num text-[var(--danger-strong)]">${n(totalCustomerPaid)} ر.ي</b></div>
     <div><div class="text-muted">الرصيد</div><b class="num">${n(netBalance)} ر.ي</b></div>
     <div><div class="text-muted">لك</div><b class="num text-[var(--success-strong)]">${n(totalCustomerDue)} ر.ي</b></div>
    </div>
   </div>`
  :tab==="suppliers"?html`
   <div class="flex justify-between items-center mb-3"><h2 class="font-display text-lg font-extrabold">الموردون</h2><span class="badge">${d.contacts.filter(c=>c.kind==="supplier").length} مورد</span></div>
   <form class="card grid gap-2 mb-3" hx-post="/accounts/contacts" hx-target="#msg" hx-swap="innerHTML">
    <input class="input h-11" name="name" placeholder="اسم المورد" required>
    <input class="input h-11" name="phone" placeholder="رقم الهاتف">
    <input type="hidden" name="kind" value="supplier">
    <button class="btn">${icon("user-plus")} إضافة مورد</button>
   </form>
   <div class="grid gap-2">${d.contacts.filter(c=>c.kind==="supplier").map(c=>html`<article class="card"><b>${c.name}</b><p class="text-sm text-muted">${c.phone||"بدون رقم"}</p></article>`)}</div>
  `
  :html`
   <h2 class="font-display text-lg font-extrabold mb-3">حساب المشروع</h2>
   <div class="grid grid-cols-2 gap-2 mb-4">${kpi("الدخل",money(d.summary.income))}${kpi("المصروفات",money(d.summary.expenses))}${kpi("الصندوق",money(d.summary.cash))}${kpi("مستحقات الموردين",money(d.summary.payables))}</div>
   <form class="card grid gap-3 mb-4" hx-post="/accounts/entries" hx-target="#msg" hx-swap="innerHTML">
    <label class="field"><span class="label">نوع الحركة</span><select class="select h-11" name="kind"><option value="income">إيراد للمشروع</option><option value="expense">مصروف على المشروع</option></select></label>
    <div class="grid grid-cols-2 gap-2"><input class="input h-11" type="number" name="amount" min="1" step="any" placeholder="المبلغ" required><input class="input h-11 date" type="date" name="entry_date" value="${new Date().toISOString().slice(0,10)}" required></div>
    <input class="input h-11" name="note" placeholder="البيان">
    <button class="btn">${icon("plus-circle")} حفظ الحركة</button>
   </form>
   <h3 class="font-bold mb-2">سجل المشروع</h3>
   ${d.projectEntries.length?html`<div class="grid gap-2">${d.projectEntries.map(e=>html`<article class="card flex justify-between"><div><b>${e.kind==="income"?"إيراد":"مصروف"}</b><p class="text-xs text-muted">${e.entry_date} · ${e.note}</p></div><b class="num">${money(e.amount)}</b></article>`)}</div>`:html`<div class="empty">لا توجد حركات عامة للمشروع.</div>`}
  `}
 `);
}

export function customerDetailPage(user:User,d:{name:string;rows:Sale[];financialEntries:Array<{id:number;kind:string;amount:number;note:string;entry_date:string}>;workers:Worker[];contact:AccountContact|null;card?:CustomerCard;hourlyRate:number}){
 const mins=d.rows.reduce((s,r)=>s+Number(r.hours)*60+Number(r.minutes),0);
 const due=d.rows.reduce((s,r)=>s+Number(r.amount_due),0);
 const paid=d.rows.reduce((s,r)=>s+Number(r.amount_paid),0);
 const creditApplied=d.rows.reduce((s,r)=>s+Number(r.credit_applied||0),0);
 const advances=d.financialEntries.filter(e=>e.kind==="customer_advance").reduce((s,e)=>s+Number(e.amount),0);
 const refunds=d.financialEntries.filter(e=>e.kind==="customer_refund").reduce((s,e)=>s+Number(e.amount),0);
 const received=paid+advances-refunds;
 const balance=due-received-creditApplied;
 const customerCredit=Math.max(0,-balance);
 const remaining=Math.max(0,balance);
 const phone=d.contact?.phone||d.card?.phone||d.rows[0]?.client_phone||"";
 const joined=(d.contact?.created_at||d.card?.joined_date||d.rows[d.rows.length-1]?.created_at||"").slice(0,10);
 const assigned=Number(d.contact?((d.contact as any).assigned_worker_id||0):(d.card?.assigned_worker_id||d.rows[0]?.user_id||0));
 const weOwe=customerCredit, customerOwes=remaining;
 const ledgerAsc=[...d.rows.flatMap(r=>[...(Number(r.amount_due)>0?[{id:r.id*10,date:r.created_at,amount:Number(r.amount_due),detail:r.note||'مستحقات وساعات',direction:'up' as const}]:[]),...(Number(r.amount_paid)>0?[{id:r.id*10+1,date:r.created_at,amount:Number(r.amount_paid),detail:'دفعة مستلمة',direction:'down' as const}]:[]),...(Number(r.credit_applied)>0?[{id:r.id*10+2,date:r.created_at,amount:Number(r.credit_applied),detail:'استخدام رصيد دائن سابق',direction:'down' as const}]:[])]),...d.financialEntries.map(e=>({id:1000000+e.id,date:e.entry_date,amount:Number(e.amount),detail:e.kind==="customer_advance"?(e.note||"سلفة من العميل"):(e.note||"رد مبلغ للعميل"),direction:e.kind==="customer_advance"?"down" as const:"up" as const}))].sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id);
 let running=0;
 const ledger=ledgerAsc.map(e=>{running+=e.direction==='up'?e.amount:-e.amount;return {...e,balance:running};}).reverse();
 const netBalance=balance;
 return shell("تفاصيل العميل",user,"/accounts",html`
  <a href="/accounts?tab=customers" class="btn btn-ghost btn-sm mb-3">${icon("arrow-right")} رجوع للعملاء</a>
  ${pageTitle(d.name,"كشف حساب العميل")}
  <a class="btn btn-outline w-full mb-3 justify-center" href="/accounts/client/pdf?name=${encodeURIComponent(d.name)}">طباعة / حفظ كشف هذا العميل PDF</a>
  <form class="card grid gap-3 mb-4" hx-post="/accounts/customer-profile" hx-target="#msg" hx-swap="innerHTML">
   <input type="hidden" name="client_name" value="${d.name}">
   <div class="grid grid-cols-2 gap-2">
    <label class="field col-span-2"><span class="label">اسم العميل</span><input class="input h-11" name="new_client_name" value="${d.name}" required></label>
    <label class="field col-span-2"><span class="label">رقم الهاتف</span><input class="input h-11" name="client_phone" value="${phone}" placeholder="رقم الهاتف"></label>
    <label class="field"><span class="label">تاريخ الإضافة</span><input class="input date h-11" type="date" name="joined_date" value="${joined||new Date().toISOString().slice(0,10)}" required></label>
    <label class="field"><span class="label">العامل المختص</span><select class="select h-11" name="worker_id"><option value="0">بدون عامل محدد</option>${d.workers.filter(w=>w.role==="sales").map(w=>html`<option value="${w.id}" ${w.id===assigned?"selected":""}>${w.name}</option>`)}</select></label>
   </div>
   <p class="text-xs text-muted">تغيير الاسم سيحدّث اسم العميل في جميع عملياته ودفعاته وقيوده السابقة.</p>
   <button class="btn btn-outline">${icon("save")} حفظ بيانات العميل</button>
  </form>
  <div class="grid grid-cols-2 gap-2 mb-4">
   ${kpi("الرصيد — إجمالي المستحق",money(due))}
   ${kpi("عليه — ما استلمته فعلياً",money(received))}
   ${kpi("له — رصيد العميل عندك",money(customerCredit))}
   ${kpi("المتبقي عليه",money(remaining))}
   ${kpi("إجمالي الساعات",timeLabel(mins))}
  </div>
  <h2 class="font-display text-lg font-extrabold mb-2">إضافة عملية جديدة</h2>
  <form id="new-transaction" class="card grid gap-3 mb-5" hx-post="/sales" hx-target="#msg" hx-swap="innerHTML" data-amount-form data-hourly-rate="${d.hourlyRate}" novalidate>
   <input type="hidden" name="client_name" value="${d.name}">
   <label class="field"><span class="label">رقم هاتف العميل</span><input class="input h-11" name="client_phone" value="${phone}" placeholder="رقم الهاتف"></label>
   <label class="field"><span class="label">التاريخ</span><input class="input date h-11" type="date" name="entry_date" value="${new Date().toISOString().slice(0,10)}" required></label>
   <p class="text-xs text-muted">سعر الساعة الحالي: <b class="num">${d.hourlyRate.toLocaleString("en-US")} ريال</b> — يُحسب المبلغ تلقائياً.</p>
   <div class="grid grid-cols-2 gap-2">
    <label class="field"><span class="label">المبلغ المستحق</span><input class="input h-11" name="amount_due" type="number" min="0" step="any" value="0" readonly required></label>
    <label class="field"><span class="label">المدفوع</span><input class="input h-11" name="amount_paid" type="number" min="0" step="any" value="0"></label>
   </div>
   <label class="field"><span class="label">عدد الساعات</span><div class="flex gap-2 items-center"><button type="button" class="btn btn-outline" data-hours-step="-0.5">−</button><input class="input h-11 text-center num" name="hours" type="number" min="0" step="0.5" value="0" data-hours-input><button type="button" class="btn btn-outline" data-hours-step="0.5">+</button></div></label>
   <div class="rounded-xl bg-surface-2 px-3 py-2 text-sm">المبلغ المتبقي: <b class="num" data-remaining>0</b> ريال</div>
   <label class="field"><span class="label">العامل المختص</span><select class="select h-11" name="worker_id"><option value="" ${assigned===user.id?"selected":""}>تسجيل باسم المدير</option>${d.workers.filter(w=>w.role==="sales").map(w=>html`<option value="${w.id}" ${w.id===assigned?"selected":""}>${w.name}</option>`)}</select></label>
   <label class="field"><span class="label">ملاحظات</span><textarea class="input" name="note" rows="2" placeholder="تفاصيل العملية"></textarea></label>
   <button class="btn btn-lg">${icon("save")} حفظ المعاملة</button>
  </form>
  <section class="card grid gap-3 mb-5">
   <h3 class="font-bold">تسجيل دفعة فقط — دون ساعات</h3>
   <form class="grid gap-3" hx-post="/sales" hx-target="#msg" hx-swap="innerHTML">
    <input type="hidden" name="client_name" value="${d.name}">
    <input type="hidden" name="hours" value="0">
    <input type="hidden" name="minutes" value="0">
    <input type="hidden" name="amount_due" value="0">
    <label class="field"><span class="label">تاريخ الدفع</span><input class="input date h-11" type="date" name="entry_date" value="${new Date().toISOString().slice(0,10)}" required></label>
    <label class="field"><span class="label">المبلغ المدفوع</span><input class="input h-12 text-base" name="amount_paid" type="number" min="1" step="any" inputmode="decimal" placeholder="أدخل مبلغ الدفعة" required></label>
    <label class="field"><span class="label">ملاحظة (اختياري)</span><input class="input h-11" name="note" placeholder="مثلاً: دفعة نقدية"></label>
    <button class="btn btn-lg w-full">${icon("save")} حفظ الدفعة</button>
   </form>
  </section>
  <section class="card grid gap-3 mb-5">
   <h3 class="font-bold">حركة سلفة العميل</h3>
   <p class="text-xs text-muted">سلفة من العميل تزيد المبلغ المستلم وتُضاف إلى رصيده. رد مبلغ له يُنقص ما استلمته منه.</p>
   <form class="grid gap-3" hx-post="/accounts/customer-movement" hx-target="#msg" hx-swap="innerHTML">
    <input type="hidden" name="client_name" value="${d.name}">
    <label class="field"><span class="label">نوع الحركة</span><select class="select h-11" name="kind"><option value="customer_advance">سلفة من العميل — أستلم منه مبلغاً</option><option value="customer_refund">رد سلفة للعميل — أعيد له مبلغاً</option></select></label>
    <label class="field"><span class="label">المبلغ</span><input class="input h-12" name="amount" type="number" min="1" step="any" required placeholder="المبلغ بالريال"></label>
    <label class="field"><span class="label">التاريخ</span><input class="input date h-11" name="entry_date" type="date" value="${new Date().toISOString().slice(0,10)}" required></label>
    <label class="field"><span class="label">ملاحظة</span><input class="input h-11" name="note" placeholder="تفاصيل السلفة أو الرد"></label>
    <button class="btn btn-lg">${icon("save")} حفظ حركة السلفة</button>
   </form>
  </section>
  ${msgBox()}
  <section class="card p-0 overflow-hidden mb-4"><div class="grid grid-cols-4 gap-1 bg-surface-2 p-3 text-xs font-bold text-muted text-center"><span>التاريخ</span><span>المبلغ</span><span>التفاصيل</span><span>الرصيد</span></div>${ledger.length?html`<div class="divide-y divide-border">${ledger.map(e=>html`<div class="grid grid-cols-4 gap-1 items-center p-3 text-xs text-center"><span class="num text-muted">${e.date.slice(0,10)}</span><div class="min-w-0"><b class="num ${e.direction==="up"?"text-[var(--danger-strong)]":"text-[var(--success-strong)]"}">${money(e.amount)}</b><small class="block font-bold ${e.direction==="up"?"text-[var(--danger-strong)]":"text-[var(--success-strong)]"}">${e.direction==="up"?"↑ مستحق":"↓ دفعة"}</small></div><span class="truncate">${e.detail}</span><b class="num">${money(Math.abs(e.balance))}<small class="block ${e.balance>=0?"text-[var(--danger-strong)]":"text-[var(--success-strong)]"}">${e.balance>=0?"عليه":"له"}</small></b></div>`)}</div>`:html`<div class="empty">لا توجد حركات بعد.</div>`}</section>
  <div class="flex items-center justify-between mb-2"><h2 class="font-display text-lg font-extrabold">السجل والعمليات</h2><span class="badge">${d.rows.length} عملية</span></div>
  ${d.rows.length?html`<div class="grid gap-2 mb-6">${d.rows.map(r=>html`
   <article class="card">
    <div class="flex justify-between gap-2"><b>عملية رقم ${r.id}</b><span class="num text-xs text-muted">${stamp(r.created_at)}</span></div>
    <div class="grid grid-cols-2 gap-2 mt-2 text-sm">
     <div>الساعات: <b>${timeLabel(r.hours*60+r.minutes)}</b></div><div>العامل: <b>${r.user_name}</b></div>
     <div>المستحق: <b class="num">${money(r.amount_due)}</b></div><div>المدفوع: <b class="num">${money(r.amount_paid)}</b></div>
    </div>
    <div class="mt-2 font-bold">${r.remaining > 0 ? "الدين المتبقي على العميل" : r.remaining < 0 ? "رصيد للعميل لدى المشروع" : "الحساب مسدد"}: <span class="num">${money(Math.abs(r.remaining))}</span></div>
    ${r.note?html`<p class="text-xs text-muted mt-1">${r.note}</p>`:""}
    <details class="mt-3 border-t border-border pt-2"><summary class="text-sm font-bold cursor-pointer">تعديل هذه العملية</summary>
     <form class="grid gap-2 mt-3" hx-post="/sales/${r.id}" hx-target="#msg" hx-swap="innerHTML">
      <input type="hidden" name="client_name" value="${d.name}">
      <label class="field"><span class="label">العامل المسؤول</span><select class="select h-10" name="worker_id"><option value="" ${r.user_id===user.id?"selected":""}>المدير</option>${d.workers.filter(w=>w.role==="sales").map(w=>html`<option value="${w.id}" ${w.id===r.user_id?"selected":""}>${w.name}</option>`)}</select></label>
      <label class="field"><span class="label">التاريخ</span><input class="input date h-10" type="date" name="entry_date" value="${r.created_at.slice(0,10)}" required></label>
      <input class="input h-10" name="client_phone" value="${r.client_phone||phone}" placeholder="رقم الهاتف">
      <div class="grid grid-cols-2 gap-2"><label class="field"><span class="label">الساعات</span><input class="input h-10" name="hours" type="number" min="0" step="0.5" value="${(Number(r.hours)+Number(r.minutes)/60).toFixed(2)}"></label><label class="field"><span class="label">المبلغ المستحق</span><input class="input h-10" name="amount_due" type="number" min="0" step="any" value="${r.amount_due}"></label></div>
      <div class="grid grid-cols-2 gap-2"><label class="field"><span class="label">المدفوع</span><input class="input h-10" name="amount_paid" type="number" min="0" step="any" value="${r.amount_paid}"></label><label class="field"><span class="label">ملاحظات</span><input class="input h-10" name="note" value="${r.note||""}"></label></div>
      <input class="input h-10" name="reason" placeholder="سبب التعديل (اختياري)">
      <button class="btn btn-outline">حفظ تعديل العملية</button>
     </form>
    </details>
   </article>`)}</div>`:html`<div class="empty">لا توجد معاملات لهذا العميل حتى الآن.</div>`}
  <div class="fixed bottom-0 inset-x-0 z-20 border-t border-border bg-surface/95 backdrop-blur"><div class="mx-auto max-w-3xl grid grid-cols-3 p-2 text-center text-xs"><div><span class="text-muted">له</span><b class="block num text-[var(--success-strong)]">${money(weOwe)}</b></div><div><span class="text-muted">الرصيد</span><b class="block num">${money(due)}</b></div><div><span class="text-muted">عليه</span><b class="block num text-[var(--danger-strong)]">${money(customerOwes)}</b></div></div></div>
 `);
}


/** كشف حساب العميل للعامل: قراءة فقط، دون أدوات تعديل أو حذف. */
export function workerCustomerDetailPage(user:User,d:{name:string;rows:Sale[]}){
 const rows=d.rows;
 const due=rows.reduce((s,r)=>s+Number(r.amount_due||0),0);
 const paid=rows.reduce((s,r)=>s+Number(r.amount_paid||0),0);
 const creditApplied=rows.reduce((s,r)=>s+Number(r.credit_applied||0),0);
 const balance=due-paid-creditApplied;
 const mins=rows.reduce((s,r)=>s+Number(r.hours||0)*60+Number(r.minutes||0),0);
 return shell("كشف حساب العميل",user,"/",html`
  <a href="/" class="btn btn-ghost btn-sm mb-3">${icon("arrow-right")} رجوع لصفحة العملاء</a>
  ${pageTitle(d.name,"كشف حساب للعرض فقط")}
  <div class="grid grid-cols-2 gap-2 mb-4">
   ${kpi("إجمالي المستحق",money(due))}
   ${kpi("إجمالي المدفوع",money(paid))}
   ${kpi(balance>0?"المتبقي على العميل":balance<0?"رصيد للعميل":"صافي الرصيد",money(Math.abs(balance)))}
   ${kpi("إجمالي الساعات",timeLabel(mins))}
  </div>
  <p class="text-xs text-muted mb-3">الرصيد المستخدم من دفعات سابقة: <b class="num">${money(creditApplied)}</b> ريال. لا يمكن تعديل أو حذف أي حركة من حساب العامل.</p>
  <h2 class="font-display text-lg font-extrabold mb-2">سجل الحركات</h2>
  ${rows.length?html`<div class="grid gap-2">${rows.map(r=>html`<article class="card p-3">
    <div class="flex justify-between items-start gap-2"><b>${dur(r.hours,r.minutes)}</b><span class="num text-xs text-muted">${stamp(r.created_at)}</span></div>
    <div class="grid grid-cols-2 gap-2 mt-2 text-sm">
     <div>المستحق: <b class="num">${money(r.amount_due)}</b></div>
     <div>المدفوع: <b class="num">${money(r.amount_paid)}</b></div>
     <div>رصيد سابق مستخدم: <b class="num">${money(r.credit_applied||0)}</b></div>
     <div>المتبقي: <b class="num">${money(r.remaining)}</b></div>
    </div>
    <p class="text-xs text-muted mt-2">سجلها: ${r.user_name}</p>
    ${r.note?html`<p class="text-sm mt-1">${r.note}</p>`:""}
  </article>` )}</div>`:html`<div class="empty">لا توجد حركات لهذا العميل بعد.</div>`}
 `);
}
