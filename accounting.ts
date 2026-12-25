import { db, ensureTable } from "../../lib/db";
import type { User } from "./core";

export type AccountContact = { id:number; name:string; phone:string; kind:"customer"|"supplier"; note:string; created_at:string };
export type AccountEntry = { id:number; contact_id:number|null; contact_name:string; kind:string; amount:number; note:string; entry_date:string; created_by:number; created_at:string };

ensureTable(`CREATE TABLE IF NOT EXISTS account_contacts (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 phone TEXT NOT NULL DEFAULT '',
 kind TEXT NOT NULL DEFAULT 'customer',
 note TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT (datetime('now','+3 hours'))
)`);
try { db.query("ALTER TABLE account_contacts ADD COLUMN assigned_worker_id INTEGER NOT NULL DEFAULT 0").run(); } catch {}
try { db.query("ALTER TABLE account_contacts ADD COLUMN archived_at TEXT NOT NULL DEFAULT ''").run(); } catch {}

ensureTable(`CREATE TABLE IF NOT EXISTS account_entries (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 contact_id INTEGER,
 contact_name TEXT NOT NULL DEFAULT '',
 kind TEXT NOT NULL,
 amount REAL NOT NULL DEFAULT 0,
 note TEXT NOT NULL DEFAULT '',
 entry_date TEXT NOT NULL,
 created_by INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT (datetime('now','+3 hours'))
)`);

ensureTable(`CREATE TABLE IF NOT EXISTS settings (
 key TEXT PRIMARY KEY,
 value TEXT NOT NULL
)`);

export const getHourlyRate = () => {
 const row = db.query("SELECT value FROM settings WHERE key='hourly_rate'").get() as {value:string}|null;
 const rate = Number(row?.value);
 return Number.isFinite(rate) && rate > 0 ? rate : 25000;
};
export const setHourlyRate = (rate:number) =>
 db.query(`INSERT INTO settings(key,value) VALUES('hourly_rate',?)
  ON CONFLICT(key) DO UPDATE SET value=excluded.value`).run(String(rate));

export const listAccountContacts = () => db.query("SELECT * FROM account_contacts ORDER BY name COLLATE NOCASE").all() as AccountContact[];
export const addAccountContact = (name:string, phone:string, kind:"customer"|"supplier", note:string) =>
 db.query("INSERT INTO account_contacts(name,phone,kind,note) VALUES(?,?,?,?)").run(name,phone,kind,note);
export const listAccountEntries = (limit=250) => db.query("SELECT * FROM account_entries ORDER BY id DESC LIMIT ?").all(limit) as AccountEntry[];
export const addAccountEntry = (d:{contact_id:number|null;contact_name:string;kind:string;amount:number;note:string;entry_date:string;user:User}) =>
 db.query("INSERT INTO account_entries(contact_id,contact_name,kind,amount,note,entry_date,created_by) VALUES(?,?,?,?,?,?,?)")
 .run(d.contact_id,d.contact_name,d.kind,d.amount,d.note,d.entry_date,d.user.id);
export const accountSummary = () => db.query(`SELECT
 COALESCE(SUM(CASE WHEN kind IN ('income','receipt') THEN amount WHEN kind IN ('expense','supplier_payment') THEN -amount ELSE 0 END),0) cash,
 COALESCE(SUM(CASE WHEN kind='sale' THEN amount WHEN kind='receipt' THEN -amount ELSE 0 END),0) receivables,
 COALESCE(SUM(CASE WHEN kind='purchase' THEN amount WHEN kind='supplier_payment' THEN -amount ELSE 0 END),0) payables,
 COALESCE(SUM(CASE WHEN kind='income' THEN amount ELSE 0 END),0) income,
 COALESCE(SUM(CASE WHEN kind='expense' THEN amount ELSE 0 END),0) expenses
 FROM account_entries`).get() as {cash:number;receivables:number;payables:number;income:number;expenses:number};
export const contactBalance = (id:number) => db.query(`SELECT
 COALESCE(SUM(CASE WHEN kind='sale' THEN amount WHEN kind='receipt' THEN -amount ELSE 0 END),0) customer_balance,
 COALESCE(SUM(CASE WHEN kind='purchase' THEN amount WHEN kind='supplier_payment' THEN -amount ELSE 0 END),0) supplier_balance
 FROM account_entries WHERE contact_id=?`).get(id) as {customer_balance:number;supplier_balance:number};


/** بطاقات العملاء: نجمع المبيعات وجهات الاتصال كلّاً على حدة لمنع تضاعف المبالغ عند وجود أكثر من ملف للعميل. */
export const listCustomerCards = () => db.query(`
 WITH sales_agg AS (
  SELECT LOWER(TRIM(client_name)) AS namekey,
         MAX(client_name) AS client_name,
         MAX(client_phone) AS client_phone,
         SUM(hours*60+minutes) AS mins,
         SUM(amount_due) AS due,
         SUM(amount_paid) AS paid,
         SUM(COALESCE(credit_applied,0)) AS credit_applied,
         COUNT(*) AS count,
         MAX(created_at) AS last_date,
         MAX(id) AS last_sale_id,
         GROUP_CONCAT(DISTINCT user_name) AS workers
  FROM sales
  WHERE TRIM(client_name)<>''
  GROUP BY LOWER(TRIM(client_name))
 ),
 contacts_agg AS (
  SELECT LOWER(TRIM(name)) AS namekey,
         MAX(name) AS name,
         MAX(phone) AS phone,
         MAX(assigned_worker_id) AS assigned_worker_id,
         MAX(created_at) AS joined_date,
         MAX(id) AS last_contact_id
  FROM account_contacts
  WHERE kind='customer' AND COALESCE(archived_at,'')=''
  GROUP BY LOWER(TRIM(name))
 ),
 keys AS (
  SELECT namekey FROM sales_agg
  UNION
  SELECT namekey FROM contacts_agg
 ),
 archived AS (
  SELECT DISTINCT LOWER(TRIM(name)) AS namekey FROM account_contacts
  WHERE kind='customer' AND COALESCE(archived_at,'')<>''
 )
 SELECT COALESCE(c.name,s.client_name) AS name,
        COALESCE(c.phone,s.client_phone,'') AS phone,
        COALESCE(s.mins,0) AS mins,
        COALESCE(s.due,0) AS due,
        COALESCE(s.paid,0) AS paid,
        COALESCE(s.due-s.paid-s.credit_applied,0) AS balance,
        COALESCE(s.count,0) AS count,
        s.last_date,
        s.workers,
        COALESCE(c.assigned_worker_id,0) AS assigned_worker_id,
        COALESCE(c.joined_date,'') AS joined_date
 FROM keys
 LEFT JOIN sales_agg s ON s.namekey=keys.namekey
 LEFT JOIN contacts_agg c ON c.namekey=keys.namekey
 WHERE NOT EXISTS (SELECT 1 FROM archived a WHERE a.namekey=keys.namekey)
 ORDER BY COALESCE(s.last_sale_id,c.last_contact_id,0) DESC, COALESCE(c.name,s.client_name) COLLATE NOCASE
`).all() as {name:string;phone:string;mins:number;due:number;paid:number;balance:number;count:number;last_date:string;workers:string;assigned_worker_id:number;joined_date:string}[];

/** أرشفة العميل دون حذف مبيعاته أو دفعاته أو قيوده. */
export const archiveCustomer = (name:string) => {
 const clean = name.trim();
 if (!clean) return false;
 const existing = db.query("SELECT id FROM account_contacts WHERE kind='customer' AND LOWER(TRIM(name))=LOWER(TRIM(?)) LIMIT 1").get(clean) as {id:number}|null;
 if (existing) {
  db.query("UPDATE account_contacts SET archived_at=datetime('now','+3 hours') WHERE id=?").run(existing.id);
 } else {
  db.query("INSERT INTO account_contacts(name,phone,kind,note,archived_at) VALUES(?,'','customer','','' || datetime('now','+3 hours'))").run(clean);
 }
 return true;
};

export const updateCustomerProfile = (name:string, phone:string, joinedDate:string, workerId:number, newName=name) => {
 const oldName=name.trim(), cleanName=newName.trim(), cleanPhone=phone.trim();
 if(!oldName||!cleanName) return false;
 const oldKey=oldName.toLocaleLowerCase(), newKey=cleanName.toLocaleLowerCase();
 if(oldKey!==newKey){
  const collision=db.query("SELECT id FROM account_contacts WHERE kind='customer' AND LOWER(TRIM(name))=LOWER(TRIM(?)) LIMIT 1").get(cleanName) as {id:number}|null;
  const saleCollision=db.query("SELECT id FROM sales WHERE LOWER(TRIM(client_name))=LOWER(TRIM(?)) LIMIT 1").get(cleanName) as {id:number}|null;
  if(collision||saleCollision) return false;
 }
 const createdAt=joinedDate?joinedDate+" 12:00:00":new Date().toISOString().slice(0,10)+" 12:00:00";
 db.transaction(()=>{
  const existing=db.query("SELECT id FROM account_contacts WHERE kind='customer' AND LOWER(TRIM(name))=LOWER(TRIM(?))").all(oldName) as Array<{id:number}>;
  if(existing.length){
   db.query("UPDATE account_contacts SET name=?,phone=?,created_at=?,assigned_worker_id=? WHERE kind='customer' AND LOWER(TRIM(name))=LOWER(TRIM(?))").run(cleanName,cleanPhone,createdAt,workerId,oldName);
  } else {
   db.query("INSERT INTO account_contacts(name,phone,kind,note,created_at,assigned_worker_id) VALUES(?,?,'customer','',?,?)").run(cleanName,cleanPhone,createdAt,workerId);
  }
  db.query("UPDATE sales SET client_name=?,client_phone=? WHERE LOWER(TRIM(client_name))=LOWER(TRIM(?))").run(cleanName,cleanPhone,oldName);
  db.query("UPDATE account_entries SET contact_name=? WHERE LOWER(TRIM(contact_name))=LOWER(TRIM(?))").run(cleanName,oldName);
 })();
 return true;
};

export const listCustomerSales = (name:string) => db.query(`
 SELECT id, client_name, client_phone, hours, minutes, amount_due, amount_paid,
 COALESCE(credit_applied,0) AS credit_applied, (amount_due-amount_paid-COALESCE(credit_applied,0)) AS remaining, note, user_id, user_name, created_at
 FROM sales WHERE LOWER(TRIM(client_name))=LOWER(TRIM(?))
 ORDER BY id DESC
`).all(name) as Array<{id:number;client_name:string;client_phone:string;hours:number;minutes:number;amount_due:number;amount_paid:number;credit_applied:number;remaining:number;note:string;user_id:number;user_name:string;created_at:string}>;

export const listProjectEntries = () => db.query("SELECT * FROM account_entries WHERE contact_id IS NULL ORDER BY id DESC LIMIT 200").all() as AccountEntry[];


/** حركات السلف والأموال المحفوظة للعميل، مستقلة عن ساعات ومبيعات العميل. */
export const listCustomerFinancialEntries = (name:string) => db.query(`
 SELECT * FROM account_entries
 WHERE LOWER(TRIM(contact_name))=LOWER(TRIM(?))
   AND kind IN ('customer_advance','customer_refund')
 ORDER BY id DESC
`).all(name) as AccountEntry[];

export const addCustomerFinancialEntry = (d:{name:string;kind:"customer_advance"|"customer_refund";amount:number;note:string;entry_date:string;user:User}) => {
 const clean=d.name.trim();
 let contact=db.query("SELECT id FROM account_contacts WHERE kind='customer' AND LOWER(TRIM(name))=LOWER(TRIM(?)) ORDER BY id LIMIT 1").get(clean) as {id:number}|null;
 if(!contact) {
  const result=db.query("INSERT INTO account_contacts(name,phone,kind,note) VALUES(?,'','customer','')").run(clean);
  contact={id:Number(result.lastInsertRowid)};
 }
 return addAccountEntry({contact_id:contact.id,contact_name:clean,kind:d.kind,amount:d.amount,note:d.note,entry_date:d.entry_date,user:d.user});
};
