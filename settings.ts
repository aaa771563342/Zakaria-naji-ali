import { html } from "../../lib/html";
import { icon } from "./layout";
import { pageTitle, shell } from "./shell";
import type { User } from "../models/core";
import { workerPermissions } from "../models/worker-permissions";

type Preferences = {language:string;theme:string;notifications:number};
export function settingsPage(user:User,p:Preferences,hourlyRate:number,workers:User[] = []) {
 const isManager=user.role==="manager";
 return shell("الضبط",user,"/settings",html`
  ${pageTitle("الضبط","إعدادات التطبيق وسعر ساعة البيع.") }
  <form class="card grid gap-4" hx-post="/settings" hx-target="#msg" hx-swap="innerHTML">
   <section class="grid gap-2">
    <h2 class="font-bold flex items-center gap-2">${icon("languages")} اللغة</h2>
    <select class="select h-12" name="language" disabled><option value="ar" selected>العربية</option><option value="en" disabled>English</option></select>
    <p class="text-xs text-muted">العربية هي لغة الواجهة المتاحة حالياً.</p>
   </section>
   <section class="grid gap-2 rounded-xl border border-border p-3">
    <h2 class="font-bold flex items-center gap-2">${icon("wallet")} سعر ساعة البيع</h2>
    ${isManager?html`
     <label class="field"><span class="label">سعر الساعة بالريال اليمني</span>
      <input class="input h-12 num" name="hourly_rate" type="number" min="1" max="100000000" step="1" value="${hourlyRate}" inputmode="numeric" required>
     </label>
     <p class="text-xs text-muted">السعر الافتراضي 25,000 ريال. يُستخدم لحساب المبالغ تلقائياً في التسجيلات الجديدة، ولا يغيّر العمليات السابقة.</p>
    `:html`
     <div class="num text-xl font-extrabold">${hourlyRate.toLocaleString("en-US")} ريال</div>
     <p class="text-xs text-muted">يحدد المدير سعر الساعة من صفحة الضبط.</p>
    `}
   </section>
   <section class="grid gap-2">
    <h2 class="font-bold flex items-center gap-2">${icon("palette")} مظهر التطبيق</h2>
    <select class="select h-12" name="theme" data-theme-setting>
     <option value="light" ${p.theme==="light"?"selected":""}>فاتح</option>
     <option value="dark" ${p.theme==="dark"?"selected":""}>داكن</option>
    </select>
    <p class="text-xs text-muted">يمكنك تغيير المظهر من هنا أو من زر الشمس والقمر أعلى الشاشة.</p>
   </section>
   <section class="grid gap-2">
    <h2 class="font-bold flex items-center gap-2">${icon("bell")} التنبيهات</h2>
    <label class="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
     <span><b>تنبيه المتصفح عند إنشاء رمز عامل</b><span class="block text-xs text-muted">يعرض إشعاراً أعلى الهاتف عند إنشاء رمز دخول عامل، إذا سمح المتصفح بذلك.</span></span>
     <input type="checkbox" name="notifications" value="1" data-notifications-setting ${p.notifications?"checked":""}>
    </label>
    <p class="text-xs text-muted">يظل إشعار الرمز ظاهراً داخل التطبيق. تنبيه المتصفح يعمل عندما تكون الصفحة مفتوحة؛ لا يوجد إرسال إشعار بعيد والتطبيق مغلق.</p>
   </section>
   <div id="msg" aria-live="polite"></div>
   <button class="btn btn-lg w-full">${icon("save")} حفظ الإعدادات</button>
  </form>
  ${isManager?html`
   <section class="mt-6 grid gap-3">
    <h2 class="font-display text-xl font-extrabold">صلاحيات العمال</h2>
    <p class="text-sm text-muted">اختر العامل ثم حدد الصفحات التي يراها، وما يستطيع تسجيله، والحقول التي تظهر له. اسم العميل والساعات والدقائق أساسية لتسجيل البيع ولا يمكن إخفاؤها.</p>
    ${workers.filter(w=>w.role!=="manager").map(w=>{const x=workerPermissions(w.perms);return html`
     <form class="card grid gap-3" hx-post="/workers/${w.id}/permissions" hx-target="#msg" hx-swap="innerHTML">
      <div class="flex items-center justify-between"><b>${w.name}</b><span class="badge">${w.active===1?"نشط":"موقوف"}</span></div>
      <div><b class="text-sm">الصفحات التي تظهر للعامل</b><div class="grid grid-cols-2 gap-2 mt-2">
       ${[["page_sales","صفحة تسجيل المبيعات",x.pages.sales],["page_customers","قائمة العملاء وكشوفهم",x.pages.customers],["page_records","سجلاته السابقة",x.pages.records],["page_tasks","المهام المسندة إليه",x.pages.tasks]].map(([k,label,checked])=>html`<label class="flex items-center gap-2 rounded-lg border border-border p-2 text-sm"><input type="checkbox" name="${k}" value="1" ${checked?"checked":""}>${label}</label>`)}
      </div></div>
      <div><b class="text-sm">العمليات المسموحة</b><label class="mt-2 flex items-center gap-2 rounded-lg border border-border p-2 text-sm"><input type="checkbox" name="action_add_sale" value="1" ${x.actions.add_sale?"checked":""}>إضافة عملية بيع جديدة</label></div>
      <div><b class="text-sm">الحقول التي تظهر في نموذج التسجيل</b><div class="grid grid-cols-2 gap-2 mt-2">
       ${[["field_entry_date","التاريخ",x.fields.entry_date],["field_client_phone","هاتف العميل",x.fields.client_phone],["field_amount_paid","المبلغ المدفوع",x.fields.amount_paid],["field_note","الملاحظات",x.fields.note]].map(([k,label,checked])=>html`<label class="flex items-center gap-2 rounded-lg border border-border p-2 text-sm"><input type="checkbox" name="${k}" value="1" ${checked?"checked":""}>${label}</label>`)}
      </div></div>
      <button class="btn w-full">حفظ صلاحيات ${w.name}</button>
     </form>`})}
   </section>`:""}
  <a href="/" class="btn btn-outline w-full mt-3 justify-center">${icon("arrow-right")} العودة للتطبيق</a>
 `);
}
