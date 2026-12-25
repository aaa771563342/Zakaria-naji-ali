import { db, ensureTable } from "../../lib/db";
import { hashPassword } from "../../lib/crypto";

/* ======================================================= الأنواع */

export type Role = "manager" | "sales" | "diesel";

export type User = {
  id: number;
  name: string;
  email: string;
  phone: string;
  username: string;
  pass_hash: string;
  pin_hash: string;
  role: Role;
  job_title: string;
  perms: string;
  active: number;
  created_at: string;
  deleted_at?: string;
};

export type JoinRequest = {
  id: number;
  name: string;
  phone: string;
  role_wanted: Role;
  pass_hash: string;
  note: string;
  status: string;
  created_at: string;
};

export type Sale = {
  id: number;
  client_name: string;
  client_phone: string;
  hours: number;
  minutes: number;
  amount_due: number;
  amount_paid: number;
  credit_applied: number;
  remaining: number;
  note: string;
  user_id: number;
  user_name: string;
  created_at: string;
  locked: number;
  edited_at: string;
  edited_by: string;
};

export type DieselLog = {
  id: number;
  liters: number;
  price: number;
  total_cost: number;
  run_hours: number;
  note: string;
  user_id: number;
  user_name: string;
  created_at: string;
  locked: number;
  edited_at: string;
  edited_by: string;
};

/** سجل التصحيحات: من غيّر، وماذا غيّر، ولماذا. */
export type AuditRow = {
  id: number;
  entity: string;
  entity_id: number;
  action: string;
  field: string;
  old_value: string;
  new_value: string;
  reason: string;
  user_id: number;
  user_name: string;
  owner_id: number;
  created_at: string;
};

export type EditResult = { ok: true; changed: number } | { ok: false; error: string };

export type Filters = { q?: string; from?: string; to?: string; userId?: number };

/* ======================================================= الجداول */

ensureTable(`CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  pass_hash TEXT NOT NULL,
  role TEXT NOT NULL,
  job_title TEXT NOT NULL DEFAULT '',
  perms TEXT NOT NULL DEFAULT 'add',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+3 hours'))
)`);

ensureTable(`CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+3 hours'))
)`);

ensureTable(`CREATE TABLE IF NOT EXISTS join_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  role_wanted TEXT NOT NULL DEFAULT 'sales',
  pass_hash TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (datetime('now','+3 hours'))
)`);

ensureTable(`CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_name TEXT NOT NULL,
  client_phone TEXT NOT NULL DEFAULT '',
  hours INTEGER NOT NULL DEFAULT 0,
  minutes INTEGER NOT NULL DEFAULT 0,
  amount_due REAL NOT NULL DEFAULT 0,
  amount_paid REAL NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  user_id INTEGER NOT NULL DEFAULT 0,
  user_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now','+3 hours'))
)`);

ensureTable(`CREATE TABLE IF NOT EXISTS diesel_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  liters REAL NOT NULL DEFAULT 0,
  price REAL NOT NULL DEFAULT 0,
  total_cost REAL NOT NULL DEFAULT 0,
  run_hours REAL NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  user_id INTEGER NOT NULL DEFAULT 0,
  user_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now','+3 hours'))
)`);

/* ترقية الجدول القديم: رقم الهاتف وتوحيد المسميات */
const addColumn = (table: string, col: string, def: string) => {
  try {
    db.query(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`).run();
  } catch {
    /* العمود موجود مسبقاً */
  }
};
addColumn("users", "phone", "TEXT NOT NULL DEFAULT ''");
addColumn("users", "username", "TEXT NOT NULL DEFAULT ''");
addColumn("users", "pin_hash", "TEXT NOT NULL DEFAULT ''");
addColumn("users", "deleted_at", "TEXT NOT NULL DEFAULT ''");
addColumn("sessions", "locked", "INTEGER NOT NULL DEFAULT 0");
db.query("UPDATE users SET role = 'sales' WHERE role = 'field'").run();

/* الرصيد الدائن المستخدم من دفعات سابقة، دون اعتباره نقداً جديداً */
addColumn("sales", "credit_applied", "REAL NOT NULL DEFAULT 0");

/* السجلات المحفوظة: مقفلة منذ لحظة الحفظ + أثر أي تصحيح من المدير */
for (const t of ["sales", "diesel_logs"]) {
  addColumn(t, "locked", "INTEGER NOT NULL DEFAULT 1");
  addColumn(t, "edited_at", "TEXT NOT NULL DEFAULT ''");
  addColumn(t, "edited_by", "TEXT NOT NULL DEFAULT ''");
  addColumn(t, "client_ref", "TEXT NOT NULL DEFAULT ''");
}
db.query("CREATE UNIQUE INDEX IF NOT EXISTS sales_client_ref_unique ON sales(client_ref) WHERE client_ref <> ''").run();
db.query("CREATE UNIQUE INDEX IF NOT EXISTS diesel_client_ref_unique ON diesel_logs(client_ref) WHERE client_ref <> ''").run();

/* ======================================================= سجل التصحيحات */

ensureTable(`CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity TEXT NOT NULL,
  entity_id INTEGER NOT NULL,
  action TEXT NOT NULL,
  field TEXT NOT NULL DEFAULT '',
  old_value TEXT NOT NULL DEFAULT '',
  new_value TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  user_id INTEGER NOT NULL DEFAULT 0,
  user_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now','+3 hours'))
)`);
addColumn("audit_log", "owner_id", "INTEGER NOT NULL DEFAULT 0");

/* =============================================== الحماية داخل قاعدة البيانات
   جدول بوابة + مُشغّلات (TRIGGERS) ترفض أي UPDATE أو DELETE على السجلات
   المحفوظة ما لم تُفتح البوابة باسم المدير. العامل — حتى لو أرسل طلباً
   مباشراً للخادم — لا يستطيع تعديل أو حذف أي سجل بعد حفظه. */

ensureTable(`CREATE TABLE IF NOT EXISTS edit_guard (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  actor TEXT NOT NULL DEFAULT ''
)`);
db.query("INSERT OR IGNORE INTO edit_guard (id, actor) VALUES (1, '')").run();

const openGuard = () => db.query("UPDATE edit_guard SET actor = 'manager' WHERE id = 1").run();
const closeGuard = () => db.query("UPDATE edit_guard SET actor = '' WHERE id = 1").run();
closeGuard();

/** تنفيذ عملية تعديل/حذف بصلاحية المدير وحده. */
export function asManager<T>(actor: User, work: () => T): T {
  if (actor.role !== "manager") throw new Error("manager-only");
  openGuard();
  try {
    return work();
  } finally {
    closeGuard();
  }
}

const runDDL = (sql: string) => {
  try {
    (db as unknown as { run: (q: string) => void }).run(sql);
  } catch {
    try {
      db.query(sql).run();
    } catch {
      /* موجود مسبقاً */
    }
  }
};

/* ترقية السجلات القديمة إلى الحالة المقفلة (تمرّ عبر البوابة) */
openGuard();
try {
  db.query("UPDATE sales SET locked = 1 WHERE locked <> 1").run();
  db.query("UPDATE diesel_logs SET locked = 1 WHERE locked <> 1").run();
} catch {
  /* لا شيء */
} finally {
  closeGuard();
}

for (const t of ["sales", "diesel_logs"]) {
  for (const op of ["UPDATE", "DELETE"]) {
    runDDL(`CREATE TRIGGER IF NOT EXISTS guard_${t}_${op.toLowerCase()}
      BEFORE ${op} ON ${t}
      WHEN COALESCE((SELECT actor FROM edit_guard WHERE id = 1), '') <> 'manager'
      BEGIN
        SELECT RAISE(ABORT, 'السجل محفوظ ومقفل — التعديل والحذف من صلاحية المدير وحده');
      END`);
  }
}

const MANAGER_ONLY: EditResult = {
  ok: false,
  error: "السجل محفوظ ومقفل — التعديل والحذف والاعتماد من صلاحية المدير وحده.",
};

const logAudit = (d: {
  entity: string;
  entityId: number;
  ownerId: number;
  action: string;
  field: string;
  oldValue: string;
  newValue: string;
  reason: string;
  actor: User;
}) =>
  db
    .query(
      `INSERT INTO audit_log (entity, entity_id, action, field, old_value, new_value, reason, user_id, user_name, owner_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now','+3 hours'))`,
    )
    .run(
      d.entity,
      d.entityId,
      d.action,
      d.field,
      d.oldValue,
      d.newValue,
      d.reason,
      d.actor.id,
      d.actor.name,
      d.ownerId,
    );

/** تصحيحات المدير على سجلات عامل بعينه — يراها في هاتفه. */
export const correctionsFor = (ownerId: number, limit = 12) =>
  db.query("SELECT * FROM audit_log WHERE owner_id = ? ORDER BY id DESC LIMIT ?").all(ownerId, limit) as AuditRow[];

/** كل التصحيحات الأخيرة — للمدير. */
export const recentCorrections = (limit = 25) =>
  db.query("SELECT * FROM audit_log ORDER BY id DESC LIMIT ?").all(limit) as AuditRow[];

/** تثبيت التاريخ الجديد مع الحفاظ على الوقت الأصلي. */
const withDate = (original: string, day: string) => {
  const d = (day ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return original;
  const time = (original ?? "").slice(10) || " 00:00";
  return `${d}${time}`;
};

/* ======================================================= مساعدات */

export const today = () => new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);

export const roleLabel = (role: string) =>
  role === "manager" ? "المدير" : role === "diesel" ? "عامل الديزل والتشغيل" : "عامل المبيعات والعملاء";

const cleanPhone = (p: string) => p.replace(/[^0-9+]/g, "");

export const phoneEmail = (phone: string) => `p${cleanPhone(phone)}@mashareeh.local`;

/* ======================================================= المستخدمون */

export const getUser = (id: number) => db.query("SELECT * FROM users WHERE id = ?").get(id) as User | null;

/** الدخول باسم المستخدم أو رقم الهاتف أو البريد — أيّها كتب المستخدم. */
export const findUserByLogin = (login: string) =>
  db
    .query(
      `SELECT * FROM users
       WHERE deleted_at = '' AND (lower(username) = lower(?) OR lower(email) = lower(?) OR replace(replace(phone,' ',''),'-','') = ?)
       ORDER BY (lower(username) = lower(?)) DESC LIMIT 1`,
    )
    .get(login.trim() || "~لا~", login.trim(), cleanPhone(login) || "~لا~", login.trim() || "~لا~") as User | null;

export const usernameTaken = (username: string, exceptId = 0) =>
  !!db
    .query("SELECT id FROM users WHERE lower(username) = lower(?) AND id <> ? LIMIT 1")
    .get(username.trim(), exceptId);

export const setUsername = (id: number, username: string) =>
  db.query("UPDATE users SET username = ? WHERE id = ?").run(username.trim(), id);

export const phoneTaken = (phone: string) => {
  const p = cleanPhone(phone);
  if (!p) return false;
  return (
    !!db.query("SELECT id FROM users WHERE replace(replace(phone,' ',''),'-','') = ? LIMIT 1").get(p) ||
    !!db
      .query("SELECT id FROM join_requests WHERE replace(phone,' ','') = ? AND status = 'pending' LIMIT 1")
      .get(p)
  );
};

export const listUsers = () => db.query("SELECT * FROM users WHERE deleted_at = '' ORDER BY (role = 'manager') DESC, id").all() as User[];

export const listWorkers = () => db.query("SELECT * FROM users WHERE role <> 'manager' AND deleted_at = '' ORDER BY id").all() as User[];

export async function createUser(d: {
  name: string;
  phone: string;
  email?: string;
  username?: string;
  password: string;
  role: Role;
  job_title?: string;
}) {
  const hash = await hashPassword(d.password);
  const email = (d.email ?? "").trim().toLowerCase() || phoneEmail(d.phone);
  return db
    .query("INSERT INTO users (name, email, phone, username, pass_hash, role, job_title) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(d.name, email, cleanPhone(d.phone), (d.username ?? "").trim(), hash, d.role, d.job_title ?? roleLabel(d.role))
    .lastInsertRowid as number;
}

export const updateUser = (id: number, d: { name: string; phone: string; role: Role }) =>
  db
    .query("UPDATE users SET name = ?, phone = ?, role = ?, job_title = ? WHERE id = ?")
    .run(d.name, cleanPhone(d.phone), d.role, roleLabel(d.role), id);

export const setUserEmail = (id: number, email: string) =>
  db.query("UPDATE users SET email = ? WHERE id = ?").run(email.trim().toLowerCase(), id);

export async function setUserPassword(id: number, password: string) {
  const hash = await hashPassword(password);
  db.query("UPDATE users SET pass_hash = ? WHERE id = ?").run(hash, id);
}

export const toggleUser = (id: number) =>
  db.query("UPDATE users SET active = CASE active WHEN 1 THEN 0 ELSE 1 END WHERE id = ? AND role <> 'manager' AND deleted_at = ''").run(id);

/** أرشفة حساب العامل مع إبقاء سجلاته التاريخية مرتبطة بمعرّفه. */
export const archiveWorker = (id: number) => db.transaction(() => {
  const worker = db.query("SELECT id FROM users WHERE id = ? AND role <> 'manager' AND deleted_at = ''").get(id);
  if (!worker) return false;
  db.query("UPDATE users SET active = 0, deleted_at = datetime('now','+3 hours') WHERE id = ?").run(id);
  return true;
});

export const createSession = (userId: number) => {
  const id = crypto.randomUUID();
  db.query("INSERT INTO sessions (id, user_id) VALUES (?, ?)").run(id, userId);
  return id;
};

export const sessionUser = (sid: string) =>
  (db
    .query("SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND u.active = 1 AND u.deleted_at = ''")
    .get(sid) as User | null) ?? null;

export const dropSession = (sid: string) => db.query("DELETE FROM sessions WHERE id = ?").run(sid);

/* ------------------------------------------- القفل السريع برمز PIN */

export const hasPin = (u: User) => (u.pin_hash ?? "").length > 0;

export async function setUserPin(id: number, pin: string) {
  const hash = await hashPassword(pin);
  db.query("UPDATE users SET pin_hash = ? WHERE id = ?").run(hash, id);
}

export const clearUserPin = (id: number) => db.query("UPDATE users SET pin_hash = '' WHERE id = ?").run(id);

export const lockSession = (sid: string) => db.query("UPDATE sessions SET locked = 1 WHERE id = ?").run(sid);

export const unlockSession = (sid: string) => db.query("UPDATE sessions SET locked = 0 WHERE id = ?").run(sid);

export const isSessionLocked = (sid: string) =>
  ((db.query("SELECT locked FROM sessions WHERE id = ?").get(sid) as { locked: number } | null)?.locked ?? 0) === 1;

/** قفل كل أجهزة المستخدم — يُستعمل بعد تغيير الرمز. */
export const lockAllSessions = (userId: number) =>
  db.query("UPDATE sessions SET locked = 1 WHERE user_id = ?").run(userId);

/* ======================================================= طلبات التسجيل */

export async function addJoinRequest(d: { name: string; phone: string; role_wanted: Role; password: string; note: string }) {
  const hash = await hashPassword(d.password);
  return db
    .query("INSERT INTO join_requests (name, phone, role_wanted, pass_hash, note) VALUES (?, ?, ?, ?, ?)")
    .run(d.name, cleanPhone(d.phone), d.role_wanted, hash, d.note).lastInsertRowid as number;
}

export const listRequests = (status = "pending") =>
  db.query("SELECT * FROM join_requests WHERE status = ? ORDER BY id DESC LIMIT 60").all(status) as JoinRequest[];

export const getRequest = (id: number) =>
  db.query("SELECT * FROM join_requests WHERE id = ?").get(id) as JoinRequest | null;

export const pendingRequests = () =>
  (db.query("SELECT COUNT(*) AS c FROM join_requests WHERE status = 'pending'").get() as { c: number }).c;

/** قبول الطلب: يتحول إلى حساب عامل بصلاحية يحددها المدير. */
export const approveRequest = (r: JoinRequest, role: Role) => {
  db.query("INSERT INTO users (name, email, phone, pass_hash, role, job_title) VALUES (?, ?, ?, ?, ?, ?)").run(
    r.name,
    phoneEmail(r.phone),
    cleanPhone(r.phone),
    r.pass_hash,
    role,
    roleLabel(role),
  );
  db.query("UPDATE join_requests SET status = 'approved' WHERE id = ?").run(r.id);
};

export const rejectRequest = (id: number) =>
  db.query("UPDATE join_requests SET status = 'rejected' WHERE id = ?").run(id);

/* ======================================================= الفلاتر */

const args = (f: Filters) => {
  const q = (f.q ?? "").trim();
  const like = `%${q}%`;
  return [q, like, like, like, f.from ?? "", f.from ?? "", f.to ?? "", f.to ?? "", f.userId ?? 0, f.userId ?? 0];
};

const WHERE = `(? = '' OR client_name LIKE ? OR client_phone LIKE ? OR user_name LIKE ?)
  AND (? = '' OR date(created_at) >= ?)
  AND (? = '' OR date(created_at) <= ?)
  AND (? = 0 OR user_id = ?)`;

const WHERE_D = `(? = '' OR note LIKE ? OR user_name LIKE ? OR user_name LIKE ?)
  AND (? = '' OR date(created_at) >= ?)
  AND (? = '' OR date(created_at) <= ?)
  AND (? = 0 OR user_id = ?)`;

/* ======================================================= المبيعات */

export const listSales = (f: Filters = {}) =>
  db
    .query(
      `SELECT *, (amount_due - amount_paid - COALESCE(credit_applied,0)) AS remaining FROM sales WHERE ${WHERE} ORDER BY id DESC LIMIT 200`,
    )
    .all(...args(f)) as Sale[];

export const salesTotals = (f: Filters = {}) =>
  db
    .query(
      `SELECT COUNT(*) AS count,
        COALESCE(SUM(amount_due),0) AS due,
        COALESCE(SUM(amount_paid),0) AS paid,
        COALESCE(SUM(amount_due - amount_paid - COALESCE(credit_applied,0)),0) AS remaining,
        COALESCE(SUM(hours * 60 + minutes),0) AS mins
       FROM sales WHERE ${WHERE}`,
    )
    .get(...args(f)) as { count: number; due: number; paid: number; remaining: number; mins: number };

export const getSale = (id: number) =>
  db.query("SELECT *, (amount_due - amount_paid - COALESCE(credit_applied,0)) AS remaining FROM sales WHERE id = ?").get(id) as Sale | null;

export const addSale = (d: {
  client_name: string;
  client_phone: string;
  hours: number;
  minutes: number;
  amount_due: number;
  amount_paid: number;
  note: string;
  entry_date: string;
  client_ref?: string;
  user: User;
}) => {
  const ref = (d.client_ref ?? "").trim();
  db.query(
    `INSERT OR IGNORE INTO sales (client_name, client_phone, hours, minutes, amount_due, amount_paid, credit_applied, note, user_id, user_name, created_at, client_ref)
     VALUES (?, ?, ?, ?, ?, ?, MIN(MAX(0, COALESCE((SELECT SUM(amount_paid - amount_due + COALESCE(credit_applied,0)) FROM sales WHERE LOWER(TRIM(client_name)) = LOWER(TRIM(?))),0)), MAX(0, ? - ?)), ?, ?, ?, ?, ?)`,
  ).run(
    d.client_name, d.client_phone, d.hours, d.minutes, d.amount_due, d.amount_paid,
    d.client_name, d.amount_due, d.amount_paid, d.note, d.user.id, d.user.name,
    `${d.entry_date} ${new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(11, 16)}`, ref,
  );
  if (ref) return (db.query("SELECT id FROM sales WHERE client_ref = ? AND user_id = ?").get(ref, d.user.id) as {id:number}).id;
  return Number((db.query("SELECT last_insert_rowid() AS id").get() as {id:number}).id);
};

/** إعادة احتساب ترحيل الرصيد الدائن للعميل بعد تصحيح أو حذف سجل. */
function rebuildCustomerCredit(clientName: string) {
  const rows = db.query("SELECT id, amount_due, amount_paid FROM sales WHERE LOWER(TRIM(client_name))=LOWER(TRIM(?)) ORDER BY id").all(clientName) as Array<{id:number;amount_due:number;amount_paid:number}>;
  let credit = 0;
  for (const row of rows) {
    const applied = Math.min(Math.max(0, credit), Math.max(0, Number(row.amount_due) - Number(row.amount_paid)));
    db.query("UPDATE sales SET credit_applied=? WHERE id=?").run(applied, row.id);
    credit = Math.max(0, credit + Number(row.amount_paid) - Number(row.amount_due));
  }
}

/** تصحيح عملية بيع — المدير وحده، مع تسجيل ما تغيّر. */
export function editSale(
  actor: User,
  id: number,
  d: {
    client_name: string;
    client_phone: string;
    hours: number;
    minutes: number;
    amount_due: number;
    amount_paid: number;
    note: string;
    entry_date?: string;
    worker_id?: number;
    worker_name?: string;
  },
  reason = "",
): EditResult {
  if (actor.role !== "manager") return MANAGER_ONLY;
  const row = getSale(id);
  if (!row) return { ok: false, error: "السجل غير موجود." };

  const created_at = withDate(row.created_at, d.entry_date ?? "");
  const nextWorkerId = d.worker_id ?? row.user_id;
  const nextWorkerName = d.worker_name ?? row.user_name;
  const diff: [string, string, string][] = [];
  const cmp = (field: string, before: unknown, after: unknown) => {
    if (String(before ?? "") !== String(after ?? "")) diff.push([field, String(before ?? ""), String(after ?? "")]);
  };
  cmp("اسم العميل", row.client_name, d.client_name);
  cmp("رقم العميل", row.client_phone, d.client_phone);
  cmp("مدة التشغيل", `${row.hours}:${row.minutes}`, `${d.hours}:${d.minutes}`);
  cmp("المبلغ المستحق", row.amount_due, d.amount_due);
  cmp("المبلغ المدفوع", row.amount_paid, d.amount_paid);
  cmp("الدين المتبقي", Number(row.amount_due) - Number(row.amount_paid) - Number(row.credit_applied || 0), d.amount_due - d.amount_paid - Number(row.credit_applied || 0));
  cmp("الملاحظة", row.note, d.note);
  cmp("العامل", row.user_name, nextWorkerName);
  cmp("تاريخ العملية", row.created_at, created_at);

  asManager(actor, () =>
    db
      .query(
        `UPDATE sales SET client_name = ?, client_phone = ?, hours = ?, minutes = ?, amount_due = ?, amount_paid = ?,
          note = ?, created_at = ?, user_id = ?, user_name = ?, locked = 1, edited_at = datetime('now','+3 hours'), edited_by = ? WHERE id = ?`,
      )
      .run(
        d.client_name,
        d.client_phone,
        d.hours,
        d.minutes,
        d.amount_due,
        d.amount_paid,
        d.note,
        created_at,
        nextWorkerId,
        nextWorkerName,
        actor.name,
        id,
      ),
  );

  asManager(actor, () => {
    rebuildCustomerCredit(row.client_name);
    if (d.client_name.trim().toLowerCase() !== row.client_name.trim().toLowerCase()) rebuildCustomerCredit(d.client_name);
  });
  for (const [field, oldValue, newValue] of diff)
    logAudit({ entity: "sales", entityId: id, ownerId: row.user_id, action: "edit", field, oldValue, newValue, reason, actor });

  return { ok: true, changed: diff.length };
}

/** حذف عملية بيع — المدير وحده. */
export function removeSale(actor: User, id: number, reason = ""): EditResult {
  if (actor.role !== "manager") return MANAGER_ONLY;
  const row = getSale(id);
  if (!row) return { ok: false, error: "السجل غير موجود." };
  asManager(actor, () => db.query("DELETE FROM sales WHERE id = ?").run(id));
  asManager(actor, () => rebuildCustomerCredit(row.client_name));
  logAudit({
    entity: "sales",
    entityId: id,
    ownerId: row.user_id,
    action: "delete",
    field: "العملية كاملة",
    oldValue: `${row.client_name} · مستحق ${row.amount_due} · مدفوع ${row.amount_paid}`,
    newValue: "محذوفة",
    reason,
    actor,
  });
  return { ok: true, changed: 1 };
}

/* ======================================================= الديزل والتشغيل */

export const listDiesel = (f: Filters = {}) =>
  db.query(`SELECT * FROM diesel_logs WHERE ${WHERE_D} ORDER BY id DESC LIMIT 200`).all(...args(f)) as DieselLog[];

export const dieselTotals = (f: Filters = {}) =>
  db
    .query(
      `SELECT COUNT(*) AS count,
        COALESCE(SUM(liters),0) AS liters,
        COALESCE(SUM(total_cost),0) AS cost,
        COALESCE(SUM(run_hours),0) AS hours
       FROM diesel_logs WHERE ${WHERE_D}`,
    )
    .get(...args(f)) as { count: number; liters: number; cost: number; hours: number };

export const getDiesel = (id: number) =>
  db.query("SELECT * FROM diesel_logs WHERE id = ?").get(id) as DieselLog | null;

export const addDiesel = (d: {
  liters: number;
  price: number;
  total_cost: number;
  run_hours: number;
  note: string;
  entry_date: string;
  client_ref?: string;
  user: User;
}) => {
  const ref = (d.client_ref ?? "").trim();
  db.query(
    `INSERT OR IGNORE INTO diesel_logs (liters, price, total_cost, run_hours, note, user_id, user_name, created_at, client_ref) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(d.liters, d.price, d.total_cost, d.run_hours, d.note, d.user.id, d.user.name,
    `${d.entry_date} ${new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(11, 16)}`, ref);
  if (ref) return (db.query("SELECT id FROM diesel_logs WHERE client_ref = ? AND user_id = ?").get(ref, d.user.id) as {id:number}).id;
  return Number((db.query("SELECT last_insert_rowid() AS id").get() as {id:number}).id);
};

/** تصحيح تسجيل ديزل وتشغيل — المدير وحده. */
export function editDiesel(
  actor: User,
  id: number,
  d: { liters: number; price: number; total_cost: number; run_hours: number; note: string; entry_date?: string },
  reason = "",
): EditResult {
  if (actor.role !== "manager") return MANAGER_ONLY;
  const row = getDiesel(id);
  if (!row) return { ok: false, error: "السجل غير موجود." };

  const created_at = withDate(row.created_at, d.entry_date ?? "");
  const diff: [string, string, string][] = [];
  const cmp = (field: string, before: unknown, after: unknown) => {
    if (String(before ?? "") !== String(after ?? "")) diff.push([field, String(before ?? ""), String(after ?? "")]);
  };
  cmp("كمية اللترات", row.liters, d.liters);
  cmp("سعر اللتر", row.price, d.price);
  cmp("إجمالي التكلفة", row.total_cost, d.total_cost);
  cmp("ساعات التشغيل", row.run_hours, d.run_hours);
  cmp("الملاحظة", row.note, d.note);
  cmp("تاريخ التسجيل", row.created_at, created_at);

  asManager(actor, () =>
    db
      .query(
        `UPDATE diesel_logs SET liters = ?, price = ?, total_cost = ?, run_hours = ?, note = ?, created_at = ?,
          locked = 1, edited_at = datetime('now','+3 hours'), edited_by = ? WHERE id = ?`,
      )
      .run(d.liters, d.price, d.total_cost, d.run_hours, d.note, created_at, actor.name, id),
  );

  for (const [field, oldValue, newValue] of diff)
    logAudit({ entity: "diesel", entityId: id, ownerId: row.user_id, action: "edit", field, oldValue, newValue, reason, actor });

  return { ok: true, changed: diff.length };
}

/** حذف تسجيل ديزل — المدير وحده. */
export function removeDieselLog(actor: User, id: number, reason = ""): EditResult {
  if (actor.role !== "manager") return MANAGER_ONLY;
  const row = getDiesel(id);
  if (!row) return { ok: false, error: "السجل غير موجود." };
  asManager(actor, () => db.query("DELETE FROM diesel_logs WHERE id = ?").run(id));
  logAudit({
    entity: "diesel",
    entityId: id,
    ownerId: row.user_id,
    action: "delete",
    field: "التسجيل كاملاً",
    oldValue: `${row.liters} لتر · تكلفة ${row.total_cost} · تشغيل ${row.run_hours} ساعة`,
    newValue: "محذوف",
    reason,
    actor,
  });
  return { ok: true, changed: 1 };
}

/* ======================================================= بيانات البداية */

const count = (table: string) => (db.query(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c;

if (count("users") === 0) {
  const pass = await hashPassword("eYu8MKwDMSek!6");
  const insert = db.query(
    "INSERT INTO users (name, email, phone, pass_hash, role, job_title) VALUES (?, ?, ?, ?, ?, ?)",
  );
  insert.run("أحمد الشريف", "manager@mashareeh.app", "0551000001", pass, "manager", "المدير");
  insert.run("فهد العتيبي", "p0551000002@mashareeh.local", "0551000002", pass, "sales", "عامل المبيعات والعملاء");
  insert.run("معاذ الحربي", "p0551000003@mashareeh.local", "0551000003", pass, "diesel", "عامل الديزل والتشغيل");
}

/* حساب المالك — يبقى ثابتاً مهما تغيّرت بقية الحسابات */
if (!db.query("SELECT id FROM users WHERE lower(email) = 'owner@mashareeh.app'").get()) {
  const ownerHash = await hashPassword("Mashareeh@2026");
  db.query("INSERT INTO users (name, email, phone, pass_hash, role, job_title) VALUES (?, ?, ?, ?, ?, ?)").run(
    "مالك النظام",
    "owner@mashareeh.app",
    "0550000000",
    ownerHash,
    "manager",
    "المالك والمدير العام",
  );
}

/* أسماء مستخدمين جاهزة للحسابات القديمة حتى يمكن الدخول بها بدون بريد */
db.query("UPDATE users SET username = 'owner' WHERE lower(email) = 'owner@mashareeh.app' AND username = ''").run();
db.query("UPDATE users SET username = 'manager' WHERE lower(email) = 'manager@mashareeh.app' AND username = ''").run();

/* حساب المدير الشخصي للمالك — اسم مستخدم وكلمة مرور جاهزان يغيّرهما من «حسابي» */
if (!db.query("SELECT id FROM users WHERE lower(username) = 'mudir'").get()) {
  const mudirHash = await hashPassword("Mashareeh@2026");
  db.query(
    "INSERT INTO users (name, email, phone, username, pass_hash, role, job_title) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run("المدير العام", "mudir@mashareeh.app", "", "mudir", mudirHash, "manager", "المدير العام");
}

/* لا تُنشأ سجلات مبيعات أو ديزل تجريبية تلقائياً.
   تبقى قاعدة البيانات خالية من السجلات الوهمية عند بدء التشغيل. */


/* ======================================================= مهام العمل اليومية المخصصة */
ensureTable(`CREATE TABLE IF NOT EXISTS worker_assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  worker_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'normal',
  due_date TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'assigned',
  worker_note TEXT NOT NULL DEFAULT '',
  created_by INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+3 hours')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','+3 hours')),
  completed_at TEXT NOT NULL DEFAULT ''
)`);
addColumn("worker_assignments", "worker_note", "TEXT NOT NULL DEFAULT ''");
export type WorkerAssignment = {
  id:number; worker_id:number; title:string; description:string; priority:string;
  due_date:string; status:string; worker_note:string; created_by:number;
  created_at:string; updated_at:string; completed_at:string; worker_name?:string;
};
export const listWorkerAssignments = () => db.query(
  `SELECT t.*, u.name AS worker_name FROM worker_assignments t JOIN users u ON u.id=t.worker_id ORDER BY
   CASE t.status WHEN 'assigned' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END,
   CASE t.priority WHEN 'high' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END, t.due_date, t.id DESC`
).all() as WorkerAssignment[];
export const assignmentsForWorker = (workerId:number) => db.query(
  `SELECT * FROM worker_assignments WHERE worker_id=? ORDER BY
   CASE status WHEN 'assigned' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END, due_date, id DESC`
).all(workerId) as WorkerAssignment[];
export const createWorkerAssignment = (d:{worker_id:number;title:string;description:string;priority:string;due_date:string;created_by:number}) =>
  db.query(`INSERT INTO worker_assignments (worker_id,title,description,priority,due_date,created_by) VALUES (?,?,?,?,?,?)`)
    .run(d.worker_id,d.title,d.description,d.priority,d.due_date,d.created_by).lastInsertRowid as number;
export const updateWorkerAssignmentStatus = (id:number,workerId:number,status:string,note:string) => {
  if (!["assigned","in_progress","completed"].includes(status)) return false;
  const row = db.query("SELECT id FROM worker_assignments WHERE id=? AND worker_id=?").get(id,workerId);
  if (!row) return false;
  db.query(`UPDATE worker_assignments SET status=?,worker_note=?,updated_at=datetime('now','+3 hours'),
    completed_at=CASE WHEN ?='completed' THEN datetime('now','+3 hours') ELSE '' END WHERE id=? AND worker_id=?`)
    .run(status,note,status,id,workerId);
  return true;
};
export const deleteWorkerAssignment = (id:number) => db.query("DELETE FROM worker_assignments WHERE id=?").run(id);

/* ======================================================= مهام العمال المحددة من المدير */
ensureTable(`CREATE TABLE IF NOT EXISTS worker_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  worker_id INTEGER NOT NULL,
  task_key TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  assigned_by INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+3 hours')),
  UNIQUE(worker_id, task_key, start_date, end_date)
)`);

export type WorkerTask = { id:number; worker_id:number; task_key:string; start_date:string; end_date:string; assigned_by:number; created_at:string };
export const listWorkerTasks = () => db.query(`SELECT t.*, u.name AS worker_name FROM worker_tasks t JOIN users u ON u.id=t.worker_id ORDER BY t.start_date DESC, u.name`).all() as (WorkerTask & {worker_name:string})[];
export const saveWorkerTasks = (workerId:number, startDate:string, endDate:string, keys:string[], managerId:number) => {
  const allowed = keys.filter(k => k === "sales" || k === "diesel");
  for (const key of allowed) db.query(`INSERT INTO worker_tasks (worker_id,task_key,start_date,end_date,assigned_by) VALUES (?,?,?,?,?) ON CONFLICT(worker_id,task_key,start_date,end_date) DO UPDATE SET assigned_by=excluded.assigned_by`).run(workerId,key,startDate,endDate,managerId);
  return allowed.length;
};
export const removeWorkerTask = (id:number) => db.query("DELETE FROM worker_tasks WHERE id=?").run(id);
export const hasWorkerTask = (workerId:number, task:string, day:string) =>
  !!db.query("SELECT id FROM worker_tasks WHERE worker_id=? AND task_key=? AND start_date<=? AND end_date>=? LIMIT 1").get(workerId,task,day,day);
export const hasAnyWorkerTasks = (workerId:number) =>
  !!db.query("SELECT id FROM worker_tasks WHERE worker_id=? LIMIT 1").get(workerId);
