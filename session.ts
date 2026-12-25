import { sessionUser, type Role, type User } from "../models/core";
import { errorAlert, okAlert } from "../views/shell";

export const HTML = { "Content-Type": "text/html; charset=utf-8" };

export const send = (body: string, headers: Record<string, string> = {}) =>
  new Response(String(body), { headers: { ...HTML, ...headers } });

/** بعد كل عملية ناجحة: تحديث الصفحة ليرى الجميع البيانات نفسها. */
export const refresh = () => new Response("", { headers: { ...HTML, "HX-Refresh": "true", "X-App-Action-Saved": "1" } });

export const fail = (text: string) => send(errorAlert(text), { "HX-Reswap": "innerHTML" });

export const done = (text: string) => send(okAlert(text));

export const forbidden = () => send(errorAlert("هذه العملية خارج صلاحيتك."), { "HX-Reswap": "innerHTML" });

export const goLogin = () => new Response(null, { status: 303, headers: { Location: "/login" } });

export const sidOf = (req: Request) => {
  const match = (req.headers.get("cookie") ?? "").match(/__Host-sid=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
};

export function currentUser(req: Request): User | null {
  const sid = sidOf(req);
  if (!sid) return null;
  return sessionUser(sid);
}

/** هل الجهاز مقفل برمز PIN الآن؟ */
export const isLocked = (_req: Request) => false;

export const isRole = (u: User, ...roles: Role[]) => roles.includes(u.role);

export const str = (f: FormData, key: string, fallback = "") => String(f.get(key) ?? fallback).trim();

export const num = (f: FormData, key: string, fallback = 0) => {
  const raw = String(f.get(key) ?? "").replace(/[^0-9.\-]/g, "");
  const v = Number(raw);
  return Number.isFinite(v) && raw !== "" ? v : fallback;
};
