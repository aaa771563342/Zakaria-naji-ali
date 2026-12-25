import { html } from "../../lib/html";
import type { User } from "../models/core";
import { shell, pageTitle, msgBox } from "./shell";

export function historicalImportPage(actor: User, worker: User, seed: string) {
  return shell("استيراد السجلات التاريخية", actor, "/historical-import", html`
    ${pageTitle("استيراد سجلات تاريخية", "إضافة السجلات دفعة واحدة إلى حساب العامل المحدد.")}
    <section class="card mb-4 grid gap-2">
      <p><b>المشروع:</b> مشروع العصيمي</p>
      <p><b>العامل:</b> ${worker.name}</p>
      <p class="text-sm text-muted">سيتم حفظ الساعات والتواريخ وأسماء العملاء والملاحظات. المستحق والمدفوع يبقيان صفراً حتى لا نخمن سعر الساعة أو حالة التحصيل.</p>
      <p class="text-sm text-muted">السجلات ذات المدة غير المحددة تحفظ بصفر ساعة مع ملاحظتها الأصلية.</p>
    </section>
    ${msgBox()}
    <form class="card grid gap-3" hx-post="/historical-import" hx-target="#msg" hx-swap="innerHTML" novalidate>
      <label class="field">
        <span class="label">السجلات (كل سجل في سطر)</span>
        <textarea class="input min-h-[28rem] font-mono text-xs" name="records" required>${seed}</textarea>
      </label>
      <p class="text-xs text-muted">ترتيب الخانات: التاريخ | العميل | الساعات | الدقائق | المستحق | المدفوع | الملاحظة. يمكن تعديل النص قبل الاستيراد.</p>
      <button class="btn btn-lg w-full" hx-confirm="تأكيد استيراد السجلات إلى حساب زمريا؟">استيراد السجلات</button>
    </form>
    <a class="btn btn-outline btn-lg mt-3 w-full justify-center" href="/">العودة إلى لوحة المدير</a>
  `);
}
