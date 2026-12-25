import { db, ensureTable } from "../../lib/db";
import { cron } from "../../lib/schedule";
import { currentUser, goLogin, isLocked } from "./session";

const onlyManager = (req: Request) => {
  if (isLocked(req)) return null;
  const user = currentUser(req);
  return user && user.role === "manager" ? user : null;
};

const TABLES = [
  "projects", "clients", "work_types", "work_entries", "sales",
  "diesel_logs", "diesel_entries", "expenses", "purchases", "debts",
  "payments", "cash_entries", "cash_counts", "day_closures",
  "worker_tasks", "worker_assignments", "account_contacts", "account_entries",
  "audit_log", "notifications", "worker_messages", "settings"
] as const;

const RESTORE_TABLES = [
  "projects", "clients", "work_types", "account_contacts", "work_entries",
  "sales", "diesel_logs", "diesel_entries", "expenses", "purchases", "debts",
  "payments", "cash_entries", "cash_counts", "day_closures",
  "worker_tasks", "worker_assignments", "account_entries", "audit_log",
  "notifications", "worker_messages", "settings"
] as const;

ensureTable(`CREATE TABLE IF NOT EXISTS app_backup_snapshots (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 created_at TEXT NOT NULL,
 payload TEXT NOT NULL,
 row_count INTEGER NOT NULL DEFAULT 0
)`);

const esc = (v: unknown) => String(v ?? "")
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function collectBackup(createdBy = "النظام") {
  const available = new Set((db.query("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{name:string}>).map(x => x.name));
  const tables: Record<string, unknown> = {};
  let rowCount = 0;
  for (const table of TABLES) {
    if (!available.has(table)) continue;
    const rows = db.query(`SELECT * FROM "${table}"`).all() as Record<string, unknown>[];
    tables[table] = rows;
    rowCount += rows.length;
  }
  if (available.has("users")) {
    const users = db.query("SELECT id,name,phone,username,role,job_title,perms,active,created_at FROM users ORDER BY id").all();
    tables.users = users;
    rowCount += (users as unknown[]).length;
  }
  return {
    format: "idara-mashareeh-backup",
    version: 2,
    created_at: new Date().toISOString(),
    created_by: createdBy,
    row_count: rowCount,
    tables
  };
}

function saveBackupSnapshot() {
  const payload = collectBackup("نسخة يومية تلقائية");
  db.query("INSERT INTO app_backup_snapshots(created_at,payload,row_count) VALUES(?,?,?)")
    .run(payload.created_at, JSON.stringify(payload), payload.row_count);
  db.query("DELETE FROM app_backup_snapshots WHERE id NOT IN (SELECT id FROM app_backup_snapshots ORDER BY id DESC LIMIT 45)").run();
  console.info("[backup] daily snapshot saved", payload.row_count, "rows");
}

// نسخة يومية على الخادم الساعة 02:30 بتوقيت اليمن، مع الاحتفاظ بآخر 45 نسخة.
cron("daily-project-backup", "30 2 * * *", async () => {
  saveBackupSnapshot();
}, { tz: "Asia/Aden", misfire: "run-late", maxDurationMs: 90000 });

function latestSnapshot() {
  return db.query("SELECT id,created_at,row_count FROM app_backup_snapshots ORDER BY id DESC LIMIT 1").get() as {id:number;created_at:string;row_count:number}|null;
}

/** خطة مجانية: أنشئ نسخة يومية عند أول دخول للمدير في ذلك اليوم إذا كان المجدول متوقفاً. */
export function ensureDailyBackup() {
  const latest = latestSnapshot();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Aden" });
  const latestDay = latest ? new Date(latest.created_at).toLocaleDateString("en-CA", { timeZone: "Asia/Aden" }) : "";
  if (latestDay !== today) saveBackupSnapshot();
}

export function pageBackup(req: Request) {
  const user = onlyManager(req);
  if (!user) return goLogin();
  const latest = latestSnapshot();
  const notice = new URL(req.url).searchParams.get("restored");
  return new Response(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>النسخ الاحتياطي</title>
  <style>*{box-sizing:border-box}body{font-family:Arial,sans-serif;background:var(--canvas);color:var(--ink);margin:0;padding:18px;line-height:1.7}main{max-width:760px;margin:auto}.card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:18px;margin:14px 0}h1{font-size:23px}h2{font-size:18px}.muted{color:var(--muted)}a,button{display:inline-block;border:0;border-radius:9px;padding:12px 16px;background:var(--accent);color:var(--accent-ink);text-decoration:none;font-size:15px;cursor:pointer}input{display:block;width:100%;padding:12px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--ink);margin:10px 0}.secondary{background:var(--surface-2);color:var(--ink)}.warning{color:var(--danger)}</style></head><body><main>
  <h1>النسخ الاحتياطي والاستعادة</h1>
  <p class="muted">هذه الصفحة للمدير فقط. النسخ التلقائي يحفظ بيانات المشروع على الخادم يومياً الساعة 02:30 بتوقيت اليمن، ويحتفظ بآخر 45 نسخة.</p>
  ${notice ? `<div class="card">تم استيراد ${esc(notice)} سجل مفقود دون استبدال السجلات الموجودة.</div>` : ""}
  <section class="card"><h2>آخر نسخة تلقائية</h2>
  ${latest ? `<p>التاريخ: ${esc(latest.created_at)} · عدد السجلات: ${latest.row_count}</p><a href="/backup/latest">تنزيل آخر نسخة تلقائية</a>` : "<p>لم تُنشأ نسخة تلقائية بعد؛ ستُنشأ عند موعد التشغيل اليومي القادم.</p>"}
  </section>
  <section class="card"><h2>نسخة احتياطية فورية</h2><p>تنزيل نسخة حديثة الآن إلى الهاتف أو الجهاز.</p><a href="/backup/export">تنزيل نسخة JSON الآن</a></section>
  <section class="card"><h2>استعادة / دمج نسخة</h2><p>اختر ملف JSON صادر من هذا التطبيق. ستُضاف السجلات غير الموجودة فقط؛ لن تُحذف السجلات الحالية ولن تُستبدل السجلات المتعارضة. حسابات الدخول والجلسات لا تُستعاد.</p>
  <form method="post" action="/backup/restore" enctype="multipart/form-data" onsubmit="return confirm('سيتم دمج السجلات المفقودة من الملف. هل تريد المتابعة؟')">
  <input type="file" name="backup" accept=".json,application/json" required><button type="submit">فحص الملف ودمج السجلات المفقودة</button></form>
  </section>
  <p class="muted">مهم: النسخة التلقائية موجودة على الخادم. لتنزيل نسخة على هاتف المدير، اضغط «تنزيل آخر نسخة تلقائية» أو «تنزيل نسخة JSON الآن» واحفظ الملف في الهاتف.</p>
  <a class="secondary" href="/">العودة إلى لوحة المدير</a>
  </main></body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

/** تنزيل نسخة JSON فورية، دون بيانات كلمات المرور أو الجلسات. */
export function backupExport(req: Request) {
  const user = onlyManager(req);
  if (!user) return goLogin();
  const payload = collectBackup(user.name);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="idara-backup-${stamp}.json"`,
      "Cache-Control": "no-store"
    }
  });
}

export function backupDownloadLatest(req: Request) {
  const user = onlyManager(req);
  if (!user) return goLogin();
  const row = db.query("SELECT created_at,payload FROM app_backup_snapshots ORDER BY id DESC LIMIT 1").get() as {created_at:string;payload:string}|null;
  if (!row) return new Response("لا توجد نسخة تلقائية محفوظة بعد.", {status:404,headers:{"Content-Type":"text/plain; charset=utf-8"}});
  const stamp = row.created_at.replace(/[:.]/g,"-");
  return new Response(row.payload, {headers:{
    "Content-Type":"application/json; charset=utf-8",
    "Content-Disposition":`attachment; filename="idara-daily-${stamp}.json"`,
    "Cache-Control":"no-store"
  }});
}

/** دمج آمن: INSERT OR IGNORE فقط؛ لا يستبدل سجلاً موجوداً ولا يعيد حسابات الدخول. */
export async function postBackupRestore(req: Request) {
  const user = onlyManager(req);
  if (!user) return goLogin();
  const form = await req.formData();
  const file = form.get("backup");
  if (!(file instanceof File) || !file.size) return new Response("اختر ملف النسخة الاحتياطية.",{status:400});
  if (file.size > 20 * 1024 * 1024) return new Response("حجم الملف أكبر من 20 ميجابايت.",{status:413});
  let payload: any;
  try { payload = JSON.parse(await file.text()); } catch { return new Response("ملف JSON غير صالح.",{status:400}); }
  if (!payload || payload.format !== "idara-mashareeh-backup" || !payload.tables || typeof payload.tables !== "object")
    return new Response("هذا الملف ليس نسخة احتياطية صادرة من تطبيق إدارة مشاريع.",{status:400});

  const available = new Set((db.query("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{name:string}>).map(x => x.name));
  let inserted = 0;
  let skipped = 0;
  try {
    db.transaction(() => {
      for (const table of RESTORE_TABLES) {
        if (!available.has(table)) continue;
        const rows = payload.tables[table];
        if (!Array.isArray(rows)) continue;
        const columns = (db.query(`PRAGMA table_info("${table}")`).all() as Array<{name:string}>).map(c=>c.name);
        const allowed = new Set(columns);
        for (const row of rows) {
          if (!row || typeof row !== "object" || Array.isArray(row)) { skipped++; continue; }
          const keys = Object.keys(row).filter(k=>allowed.has(k));
          if (!keys.includes("id") && !keys.includes("key") && !keys.includes("day") && !keys.includes("migration_key")) { skipped++; continue; }
          if (!keys.length) { skipped++; continue; }
          const sql = `INSERT OR IGNORE INTO "${table}" (${keys.map(k=>`"${k}"`).join(",")}) VALUES (${keys.map(()=>"?").join(",")})`;
          try {
            const result = db.query(sql).run(...keys.map(k=>row[k] ?? null));
            if (result.changes > 0) inserted++; else skipped++;
          } catch { skipped++; }
        }
      }
    })();
  } catch {
    return new Response("تعذرت الاستعادة؛ لم تُعتمد عملية الدمج.",{status:400});
  }
  return new Response(null,{status:303,headers:{Location:`/backup?restored=${inserted}`}});
}
