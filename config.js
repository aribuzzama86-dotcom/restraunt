"use strict";
/* Online order inbox. Paste your Firebase Realtime Database URL between the quotes, e.g.
   https://my-restaurant-default-rtdb.firebaseio.com
   Customers' orders are saved there, and the admin panel reads them from there. */
const DB_URL = "";

const dbOn = () => /^https:\/\//.test(DB_URL);
const dbUrl = p => DB_URL.replace(/\/+$/, "") + "/" + p + ".json";
async function dbPut(path, val) { const r = await fetch(dbUrl(path), { method: "PUT", body: JSON.stringify(val) }); if (!r.ok) throw new Error("DB " + r.status); return r.json(); }
async function dbGet(path) { const r = await fetch(dbUrl(path), { cache: "no-store" }); if (!r.ok) throw new Error("DB " + r.status); return r.json(); }