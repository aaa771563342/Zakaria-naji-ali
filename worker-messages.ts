import { db, ensureTable } from "../../lib/db";
import { addDiesel, addSale, getUser, type User } from "./core";

export type WorkerMessage = { id:number; client_id:string; worker_id:number; worker_name:string; original_text:string; edited_text:string; status:string; suggested_type:string; created_at:string; reviewed_at:string; review_note:string };
ensureTable(`CREATE TABLE IF NOT EXISTS worker_messages (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 client_id TEXT NOT NULL UNIQUE,
 worker_id INTEGER NOT NULL,
 worker_name TEXT NOT NULL,
 original_text TEXT NOT NULL,
 edited_text TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending',
 suggested_type TEXT NOT NULL DEFAULT 'unknown',
 created_at TEXT NOT NULL DEFAULT (datetime('now','+3 hours')),
 reviewed_at TEXT NOT NULL DEFAULT '',
 review_note TEXT NOT NULL DEFAULT ''
)`);
const digits=(s:string)=>s.replace(/[٠-٩]/g,c=>String("٠١٢٣٤٥٦٧٨٩".indexOf(c))).replace(/[۰-۹]/g,c=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)));
export function suggestMessage(text:string) {
 const s=digits(text).toLowerCase();
 const type=/ديزل|سولار|وقود|لتر/.test(s)?"diesel":/باع|بيع|ساع|عميل|زبون|دفع|استلم/.test(s)?"sales":"unknown";
 const money=[...s.matchAll(/(?:\d[\d,]*)\s*(?:ريال|الف|ألف)/g)].map(x=>Number(x[0].replace(/[^\d]/g,""))*(/الف|ألف/.test(x[0])?1000:1));
 const hm=s.match(/(\d+)\s*ساع/); const mm=s.match(/(\d+)\s*دقيق/);
 const liters=s.match(/(\d+(?:\.\d+)?)\s*لتر/);
 return {type,hours:hm?Number(hm[1]):0,minutes:mm?Number(mm[1]):0,liters:liters?Number(liters[1]):0,amount_due:money[0]||0,amount_paid:money[1]||0};
}
export function addWorkerMessage(worker:User,clientId:string,body:string) {
 const text=body.trim(); if(!text || text.length>4000 || !/^[a-zA-Z0-9-]{8,100}$/.test(clientId)) throw new Error("رسالة أو معرّف غير صالح.");
 const suggestion=suggestMessage(text);
 db.query("INSERT OR IGNORE INTO worker_messages (client_id,worker_id,worker_name,original_text,suggested_type) VALUES (?,?,?,?,?)").run(clientId,worker.id,worker.name,text,suggestion.type);
 return Number((db.query("SELECT id FROM worker_messages WHERE client_id=?").get(clientId) as {id:number}).id);
}
export const listPendingWorkerMessages=()=>db.query("SELECT * FROM worker_messages WHERE status='pending' ORDER BY id DESC").all() as WorkerMessage[];
export const getWorkerMessage=(id:number)=>db.query("SELECT * FROM worker_messages WHERE id=?").get(id) as WorkerMessage|null;
export function updateWorkerMessage(id:number,edited:string,note:string) {
 db.query("UPDATE worker_messages SET edited_text=?,review_note=? WHERE id=? AND status='pending'").run(edited.trim(),note.trim(),id);
}
export function rejectWorkerMessage(id:number,note:string) {
 db.query("UPDATE worker_messages SET status='rejected',review_note=?,reviewed_at=datetime('now','+3 hours') WHERE id=? AND status='pending'").run(note,id);
}
export function approveWorkerMessage(id:number,actor:User,d:{kind:string;entry_date:string;client_name:string;client_phone:string;hours:number;minutes:number;amount_due:number;amount_paid:number;liters:number;price:number;total_cost:number;run_hours:number;note:string}) {
 if(actor.role!=="manager") throw new Error("manager-only");
 const m=getWorkerMessage(id); if(!m || m.status!=="pending") throw new Error("تمت معالجة الرسالة أو أنها غير موجودة.");
 const worker=getUser(m.worker_id); if(!worker || !worker.active) throw new Error("حساب العامل غير نشط.");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(d.entry_date)) throw new Error("التاريخ غير صحيح.");
 if(d.kind==="sales") {
  if(!d.client_name.trim() || d.hours<0 || d.minutes<0 || d.minutes>59 || d.amount_due<=0 || d.amount_paid<0 || d.amount_paid>d.amount_due) throw new Error("راجع اسم العميل والمدة والمبالغ.");
  addSale({client_name:d.client_name.trim(),client_phone:d.client_phone,hours:d.hours,minutes:d.minutes,amount_due:d.amount_due,amount_paid:d.amount_paid,note:d.note||m.original_text,entry_date:d.entry_date,client_ref:"msg-"+m.client_id,user:worker});
 } else if(d.kind==="diesel") {
  if(d.liters<=0 || d.total_cost<=0 || d.price<0 || d.run_hours<0) throw new Error("راجع كمية الديزل والتكلفة وساعات التشغيل.");
  addDiesel({liters:d.liters,price:d.price>0?d.price:d.total_cost/d.liters,total_cost:d.total_cost,run_hours:d.run_hours,note:d.note||m.original_text,entry_date:d.entry_date,client_ref:"msg-"+m.client_id,user:worker});
 } else throw new Error("اختر نوع العملية.");
 db.query("UPDATE worker_messages SET status='approved',reviewed_at=datetime('now','+3 hours'),edited_text=? WHERE id=? AND status='pending'").run(d.note||m.original_text,id);
}