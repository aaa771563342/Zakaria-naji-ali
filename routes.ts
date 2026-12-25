import type { AppRoute } from "../lib/router";
import {
  doLogin,
  doLogout,
  doRegister,
  doWorkerCodeLogin,
  iconRoute,
  icon192Route,
  icon512Route,
  manifestRoute,
  pageLogin,
  pageRoot,
  swRoute,
} from "./controllers/auth";
import {
  pageWorkers,
  postAccount,
  postDieselDelete,
  postDieselEdit,
  postRequestApprove,
  postRequestReject,
  postSaleDelete,
  postSaleEdit,
  postWorker,
  postWorkerDelete,
  postWorkerToggle,
  postWorkerUpdate,
  postWorkerTasks,
  postWorkerTaskDelete,
  postAssignmentCreate,
  postAssignmentDelete,
} from "./controllers/manager";
import { myRecords, myTasks, pageWorkerCustomer, postMyTaskStatus, postDiesel, postSale } from "./controllers/worker";
import { pageBackup, backupExport, backupDownloadLatest, postBackupRestore } from "./controllers/backup";
import { pageAccounts, pageCustomerDetail, pageAccountsPdf, pageCustomerPdf, postAccountContact, postAccountEntry, postCustomerProfile, postCustomerArchive, postCustomerFinancialEntry } from "./controllers/accounting";
import { pageHistoricalImport, postHistoricalImport } from "./controllers/historical-import";
import { pageSettings, postSettings, postWorkerPermissions } from "./controllers/settings";

const headOnly = (handler: (req: Request, ctx: any) => Response) =>
  (req: Request, ctx: any) => {
    const response = handler(req, ctx);
    return new Response(null, { status: response.status, statusText: response.statusText, headers: response.headers });
  };

export const routes: AppRoute[] = [
  { method: "GET", path: "/", handler: pageRoot },
  { method: "HEAD" as any, path: "/", handler: headOnly(pageRoot) as any },
  { method: "GET", path: "/login", handler: pageLogin },
  { method: "POST", path: "/login", handler: doLogin },
  { method: "POST", path: "/worker-login", handler: doWorkerCodeLogin },
  { method: "POST", path: "/register", handler: doRegister },
  { method: "GET", path: "/logout", handler: doLogout },


  { method: "GET", path: "/manifest.webmanifest", handler: manifestRoute },
  { method: "GET", path: "/icon.svg", handler: iconRoute },
  { method: "GET", path: "/app-icon-192.png", handler: icon192Route },
  { method: "GET", path: "/app-icon-512.png", handler: icon512Route },
  { method: "GET", path: "/sw.js", handler: swRoute },
  { method: "HEAD" as any, path: "/sw.js", handler: headOnly(swRoute) as any },

  { method: "POST", path: "/sales", handler: postSale },
  { method: "POST", path: "/diesel", handler: postDiesel },
  { method: "GET", path: "/my/records", handler: myRecords },
  { method: "GET", path: "/my/customer", handler: pageWorkerCustomer },
  { method: "GET", path: "/my/tasks", handler: myTasks },
  { method: "POST", path: "/my/tasks/:id", handler: postMyTaskStatus },

  { method: "GET", path: "/workers", handler: pageWorkers },
  { method: "GET", path: "/settings", handler: pageSettings },
  { method: "POST", path: "/settings", handler: postSettings },
  { method: "POST", path: "/workers/:id/permissions", handler: postWorkerPermissions },
  { method: "GET", path: "/accounts", handler: pageAccounts },
  { method: "GET", path: "/accounts/pdf", handler: pageAccountsPdf },
  { method: "GET", path: "/accounts/client/pdf", handler: pageCustomerPdf },
  { method: "GET", path: "/accounts/client", handler: pageCustomerDetail },
  { method: "POST", path: "/accounts/contacts", handler: postAccountContact },
  { method: "POST", path: "/accounts/customer-profile", handler: postCustomerProfile },
  { method: "POST", path: "/accounts/customer-archive", handler: postCustomerArchive },
  { method: "POST", path: "/accounts/customer-movement", handler: postCustomerFinancialEntry },
  { method: "POST", path: "/accounts/entries", handler: postAccountEntry },
  { method: "GET", path: "/backup", handler: pageBackup },
  { method: "GET", path: "/backup/export", handler: backupExport },
  { method: "GET", path: "/backup/latest", handler: backupDownloadLatest },
  { method: "POST", path: "/backup/restore", handler: postBackupRestore },
  { method: "GET", path: "/historical-import", handler: pageHistoricalImport },
  { method: "POST", path: "/historical-import", handler: postHistoricalImport },
  { method: "POST", path: "/workers", handler: postWorker },
  { method: "POST", path: "/account", handler: postAccount },
  { method: "POST", path: "/workers/:id", handler: postWorkerUpdate },
  { method: "POST", path: "/workers/:id/toggle", handler: postWorkerToggle },
  { method: "POST", path: "/workers/:id/delete", handler: postWorkerDelete },
  { method: "POST", path: "/worker-tasks", handler: postWorkerTasks },
  { method: "POST", path: "/tasks", handler: postAssignmentCreate },
  { method: "POST", path: "/tasks/:id/delete", handler: postAssignmentDelete },
  { method: "POST", path: "/worker-tasks/:id/delete", handler: postWorkerTaskDelete },
  { method: "POST", path: "/requests/:id/approve", handler: postRequestApprove },
  { method: "POST", path: "/requests/:id/reject", handler: postRequestReject },

  { method: "POST", path: "/sales/:id", handler: postSaleEdit },
  { method: "POST", path: "/sales/:id/delete", handler: postSaleDelete },
  { method: "POST", path: "/diesel/:id", handler: postDieselEdit },
  { method: "POST", path: "/diesel/:id/delete", handler: postDieselDelete },
];
