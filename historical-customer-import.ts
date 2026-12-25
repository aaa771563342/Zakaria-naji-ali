import { db } from "../../lib/db";

const KEY = "historical_customers_import_20261224_v1";
const rows: Array<[string,string,number,number,number]> = [
 ["2026-11-17","صدام العصيمي",2,0,50000],
 ["2026-11-23","معاذ أحمد محمد",1,0,25000],
 ["2026-11-24","معاذ أحمد محمد",1,0,25000],
 ["2026-11-26","معاذ أحمد محمد",2,0,50000],
 ["2026-11-26","هاني المحمودي",1,0,25000],
 ["2026-11-28","صدام العصيمي",4,0,100000],
 ["2026-11-29","معاذ أحمد محمد",1,0,25000],
 ["2026-11-30","البرهاني (علي)",0,30,12500],
 ["2026-11-30","معاذ أحمد محمد",1,0,25000],
 ["2026-12-01","معاذ أحمد محمد",0,30,12500],
 ["2026-12-02","موفق علي قاسم",1,0,25000],
 ["2026-12-02","معاذ أحمد محمد",0,30,12500],
 ["2026-12-03","موفق علي قاسم",1,0,25000],
 ["2026-12-03","فهد الشليل",0,15,6250],
 ["2026-12-04","عبده محمد جواس",4,0,100000],
 ["2026-12-05","موفق علي قاسم",0,30,12500],
 ["2026-12-05","معاذ أحمد محمد",1,0,25000],
 ["2026-12-05","فهد الشليل",0,15,6250],
 ["2026-12-05","صدام العصيمي",4,0,100000],
 ["2026-12-06","معاذ أحمد محمد",0,30,12500],
 ["2026-12-06","فهد الشليل",0,15,6250],
 ["2026-12-07","عبد عبد الله حسن",1,45,43750],
 ["2026-12-07","موفق علي قاسم",1,30,37500],
 ["2026-12-07","فهد الشليل",0,15,6250],
 ["2026-12-08","ياسر",0,45,18750],
 ["2026-12-08","معاذ أحمد محمد",1,0,25000],
 ["2026-12-08","هاني المحمودي",0,30,12500],
 ["2026-12-08","فهد الشليل",0,15,6250],
 ["2026-12-09","معاذ أحمد محمد",0,30,12500]
];

export function importHistoricalCustomerSales() {
 const done = db.query("SELECT migration_key FROM app_migrations WHERE migration_key=?").get(KEY) as {migration_key:string}|null;
 if (done) return;
 const names = [...new Set(rows.map(r => r[1]))];
 const addContact = db.query("INSERT INTO account_contacts(name,phone,kind,note,created_at,assigned_worker_id) SELECT ?, '', 'customer', 'استيراد سجلات تاريخية', ?, 0 WHERE NOT EXISTS (SELECT 1 FROM account_contacts WHERE kind='customer' AND LOWER(TRIM(name))=LOWER(TRIM(?)))");
 for (const name of names) addContact.run(name, "2026-12-24 12:00:00", name);
 const insert = db.query(`INSERT INTO sales
 (client_name,client_phone,hours,minutes,amount_due,amount_paid,note,user_id,user_name,created_at,client_ref,locked)
 VALUES (?, '', ?, ?, ?, 0, ?, 0, 'استيراد تاريخي', ?, ?, 1)`);
 rows.forEach((r,i) => {
   const [date,name,hours,minutes,amount] = r;
   insert.run(name,hours,minutes,amount,"سجل تاريخي مستورد؛ المدفوع غير محدد في البيانات الأصلية",date+" 12:00",KEY+"_"+(i+1));
 });
 db.query("INSERT INTO app_migrations(migration_key) VALUES(?)").run(KEY);
}
