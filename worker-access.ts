import { db, ensureTable } from "../../lib/db";
import { hashPassword, verifyPassword } from "../../lib/crypto";
import { createUser, getUser, type Role, type User } from "../models/core";

ensureTable(`CREATE TABLE IF NOT EXISTS worker_access_codes (
  user_id INTEGER PRIMARY KEY,
  code_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','+3 hours'))
)`);

const makeCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000);
const cleanPhone = (phone: string) => phone.replace(/[^0-9]/g, "");

export async function createWorkerWithCode(name: string, phone: string, role: Role) {
  const normalizedPhone = cleanPhone(phone);
  if (normalizedPhone.length < 7) throw new Error("رقم هاتف العامل غير صحيح.");
  const password = crypto.randomUUID() + crypto.randomUUID();
  const id = await createUser({
    name, phone: normalizedPhone,
    password, role, job_title: role === "diesel" ? "عامل الديزل والتشغيل" : "عامل المبيعات والعملاء"
  });
  const code = makeCode();
  const codeHash = await hashPassword(code);
  db.query("INSERT INTO worker_access_codes (user_id, code_hash) VALUES (?, ?)").run(id, codeHash);
  return { id, code };
}

export async function loginByWorkerCode(phone: string, code: string): Promise<User | null> {
  const normalizedPhone = cleanPhone(phone);
  const normalizedCode = code.trim();
  if (normalizedPhone.length < 7 || !/^\d{6}$/.test(normalizedCode)) return null;
  const row = db.query(
    "SELECT a.user_id, a.code_hash FROM worker_access_codes a JOIN users u ON u.id=a.user_id WHERE replace(replace(replace(u.phone,' ',''),'-',''),'+','')=? LIMIT 1"
  ).get(normalizedPhone) as {user_id:number;code_hash:string} | null;
  if (!row || !(await verifyPassword(normalizedCode, row.code_hash).catch(() => false))) return null;
  const user = getUser(row.user_id);
  return user && user.active === 1 && user.role !== "manager" ? user : null;
}

export async function resetWorkerCode(userId: number) {
  const user = getUser(userId);
  if (!user || user.role === "manager") return null;
  const code = makeCode();
  const codeHash = await hashPassword(code);
  db.query("INSERT INTO worker_access_codes (user_id, code_hash) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET code_hash=excluded.code_hash, created_at=datetime('now','+3 hours')").run(userId, codeHash);
  return code;
}
