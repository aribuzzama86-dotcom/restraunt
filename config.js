"use strict";
/* ===== Online order inbox – choose ONE: Supabase (recommended) or Firebase =====
   Customers' orders and your published menu are saved here, and the admin panel reads them from here. */

/* Option A – Supabase: paste your Project URL and your publishable (anon) key between the quotes */
const SUPABASE_URL = "https://vutzvioiqijjequupifj.supabase.co";   // e.g. https://abcdxyz.supabase.co
const SUPABASE_KEY = "sb_publishable_4khQC1C8n5tbxhmfWlqaBA_f58uJGWC";   // e.g. sb_publishable_xxx  or the long "anon public" key

/* Option B – Firebase Realtime Database (leave empty if you use Supabase) */
const DB_URL = "https://restaurant-peach-eight-43.vercel.app/";         // e.g. https://my-restaurant-default-rtdb.firebaseio.com

const useSb = () => /^https:\/\//.test(SUPABASE_URL) && SUPABASE_KEY.length > 10;
const dbOn = () => useSb() || /^https:\/\//.test(DB_URL);

/* Supabase: one table "kv" (key, value). Orders are keys like orders/ORD-123, the menu is the key "menu". */
const sbBase = () => SUPABASE_URL.replace(/\/+$/, "") + "/rest/v1/kv";
const sbHead = extra => Object.assign({ apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY, "Content-Type": "application/json" }, extra);

async function dbPut(path, val) {
  if (useSb()) {
    const r = await fetch(sbBase() + "?on_conflict=key", { method: "POST", headers: sbHead({ Prefer: "resolution=merge-duplicates,return=minimal" }), body: JSON.stringify({ key: path, value: val }) });
    if (!r.ok) throw new Error("DB " + r.status); return true;
  }
  const r = await fetch(DB_URL.replace(/\/+$/, "") + "/" + path + ".json", { method: "PUT", body: JSON.stringify(val) });
  if (!r.ok) throw new Error("DB " + r.status); return r.json();
}
async function dbGet(path) {
  if (useSb()) {
    const q = path === "orders" ? "key=like." + encodeURIComponent("orders/*") : "key=eq." + encodeURIComponent(path);
    const r = await fetch(sbBase() + "?select=key,value&" + q, { headers: sbHead(), cache: "no-store" });
    if (!r.ok) throw new Error("DB " + r.status);
    const rows = await r.json();
    if (path === "orders") return Object.fromEntries(rows.map(x => [x.key.slice(7), x.value]));
    return rows.length ? rows[0].value : null;
  }
  const r = await fetch(DB_URL.replace(/\/+$/, "") + "/" + path + ".json", { cache: "no-store" });
  if (!r.ok) throw new Error("DB " + r.status); return r.json();
}