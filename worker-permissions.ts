export type WorkerPermissions = {
 pages:{sales:boolean;customers:boolean;records:boolean;tasks:boolean};
 actions:{add_sale:boolean};
 fields:{entry_date:boolean;client_phone:boolean;amount_paid:boolean;note:boolean};
};
export const DEFAULT_WORKER_PERMISSIONS:WorkerPermissions = {
 pages:{sales:true,customers:true,records:true,tasks:true},
 actions:{add_sale:true},
 fields:{entry_date:true,client_phone:true,amount_paid:true,note:true}
};
export function workerPermissions(raw:string):WorkerPermissions {
 try {
  const p=JSON.parse(raw||"{}");
  return {
   pages:{...DEFAULT_WORKER_PERMISSIONS.pages,...(p.pages||{})},
   actions:{...DEFAULT_WORKER_PERMISSIONS.actions,...(p.actions||{})},
   fields:{...DEFAULT_WORKER_PERMISSIONS.fields,...(p.fields||{})}
  };
 } catch { return DEFAULT_WORKER_PERMISSIONS; }
}
