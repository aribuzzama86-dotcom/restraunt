"use strict";
/* ===== Helpers ===== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const STATUS = ["Pending Confirmation", "Accepted", "Preparing", "Ready", "Served", "Rejected"];
const bd = (t, i) => `<span class="badge s${i}">${t}</span>`;

let S = loadStore();   // data.js creates the sample data on the first visit
let pubT = 0, pubLast = "";
/* Publishes the menu to the online inbox so customers' phones always see your latest menu and tables */
function publishMenu() {
  if (!dbOn()) return; clearTimeout(pubT);
  pubT = setTimeout(() => {
    const st = S.set, m = { cats: S.cats, foods: S.foods, tables: S.tables.map(x => ({ no: x.no, off: !!x.off })),
      set: { name: st.name, address: st.address, phone: st.phone, email: st.email, open: st.open, close: st.close, tax: st.tax, cur: st.cur, logo: st.logo } };
    const j = JSON.stringify(m); if (j === pubLast) return;
    dbPut("menu", m).then(() => { pubLast = j; }).catch(() => {});
  }, 800);
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("Storage full - image too large"); } publishMenu(); };
const menuUrl = () => {                       // address the QR codes open
  const u = (S.set.url || "").trim();
  if (!u || /yourrestaurant\.com/.test(u)) return new URL("menu.html", location.href).href;   // no address saved: use this site
  return /\.html?$|\/menu$/.test(u) ? u : u.replace(/\/+$/, "") + "/menu.html";
};
/* true when the QR address is one a customer's phone cannot reach (file, localhost, home network) */
const unreachable = () => { try { const u = new URL(menuUrl()); return u.protocol === "file:" || /^(localhost|127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(u.hostname); } catch (e) { return true; } };
const money = n => S.set.cur + Number(n).toLocaleString("en-IN");
const note = t => { S.log.unshift({ t, at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) }); S.log = S.log.slice(0, 8); save(); };
const catName = id => (S.cats.find(c => c.id === id) || {}).name || "-";
const thumb = x => { const e = x.emoji || "🍽️", s = x.img || (typeof stock === "function" ? stock(x.name) : ""); return s ? `<img class="thumb" src="${s}" alt="" loading="lazy" onerror="this.outerHTML='<span class=thumb>${e}</span>'">` : `<span class="thumb">${e}</span>`; };
const sold = o => o.status !== 5;

function toast(m) { const t = document.createElement("div"); t.className = "t"; t.textContent = m; $("#toast").append(t); setTimeout(() => t.remove(), 2600); }
function openModal(title, html) { $("#mtitle").textContent = title; $("#mbody").innerHTML = html; $("#modal").classList.add("show"); }
const closeModal = () => $("#modal").classList.remove("show");

/* Generic form in a modal. fields: {k, l, t (type), o (options), r (required)} */
function form(title, fields, v, done) {
  const fk = fields.find(f => f.t === "file");
  openModal(title, `<form id="f">${fields.map(f => {
    const x = v[f.k] ?? "";
    const i = f.t === "select" ? `<select name="${f.k}">${f.o.map(o => `<option ${o == x ? "selected" : ""}>${o}</option>`).join("")}</select>`
      : f.t === "textarea" ? `<textarea name="${f.k}" rows="3">${x}</textarea>`
      : f.t === "file" ? `<input type="file" name="${f.k}" accept="image/*"><img class="prev" ${x ? `src="${x}"` : "hidden"}>`
      : `<input name="${f.k}" type="${f.t || "text"}" value="${x}" ${f.r ? "required" : ""} ${f.t === "number" ? 'min="0" step="any"' : ""}>`;
    return `<label>${f.l}${i}</label>`;
  }).join("")}<button class="btn">Save</button></form>`);
  const fm = $("#f"); let img = fk ? v[fk.k] || "" : "";
  if (fk) $("input[type=file]", fm).onchange = e => {
    const r = new FileReader();
    r.onload = () => { img = r.result; const p = $(".prev", fm); p.src = img; p.hidden = false; };
    if (e.target.files[0]) r.readAsDataURL(e.target.files[0]);
  };
  fm.onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(fm)); if (fk) d[fk.k] = img; done(d); closeModal(); render(); };
}

/* ===== Charts ===== */
let charts = [];
function chart(id, type, labels, data, label) {
  const colors = ["#d8b872", "#d8b872", "#22c55e", "#0ea5e9", "#f43f5e", "#eab308", "#14b8a6"];
  charts.push(new Chart($("#" + id), { type, data: { labels, datasets: [{ label, data, backgroundColor: type === "line" ? "rgba(216,184,114,.15)" : colors, borderColor: "#d8b872", fill: true, tension: .35 }] },
    options: { maintainAspectRatio: false, plugins: { legend: { display: type === "doughnut" } } } }));
}
function series(days) {
  const labels = [], vals = [];
  for (let i = days - 1; i >= 0; i--) { const d = ago(i); labels.push(d.slice(5)); vals.push(S.orders.filter(o => o.date === d && sold(o)).reduce((s, o) => s + o.total, 0)); }
  return [labels, vals];
}
function tally(orders, keyFn) {
  const m = {}; orders.forEach(o => o.items.forEach(i => { const k = keyFn(i); m[k] = (m[k] || 0) + i.qty; }));
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}

/* ===== Pages: html() draws it, init() adds behaviour ===== */
const pages = {
  dashboard: {
    html() {
      const o = S.orders, t = ago(0), rev = o.filter(x => x.date === t && sold(x)).reduce((s, x) => s + x.total, 0);
      const cards = [["fa-receipt", "Total Orders", o.length], ["fa-indian-rupee-sign", "Today's Revenue", money(rev)], ["fa-calendar-days", "Monthly Revenue", money(o.filter(x => x.date >= ago(29) && sold(x)).reduce((s, x) => s + x.total, 0))],
        ["fa-hourglass-half", "Pending Orders", o.filter(x => x.status < 4).length], ["fa-circle-check", "Completed Orders", o.filter(x => x.status === 4).length],
        ["fa-burger", "Total Menu Items", S.foods.length], ["fa-chair", "Total Tables", S.tables.length]];
      return `${S.foods.length ? "" : '<div class="panel" style="margin-bottom:20px"><h3>Welcome 👋 Set up your restaurant in 3 steps</h3><p>Everything is empty and ready for your own data.</p><button class="btn sm" data-page="categories">1. Add categories</button> <button class="btn sm" data-page="menu">2. Add menu items</button> <button class="btn sm" data-page="tables">3. Add tables &amp; QR codes</button></div>'}<div class="grid">${cards.map(c => `<div class="card"><span class="ic"><i class="fa-solid ${c[0]}"></i></span><div><small>${c[1]}</small><b>${c[2]}</b></div></div>`).join("")}</div>
      <div class="panel" style="margin-bottom:20px"><div class="bar"><h3 class="grow">Sales overview</h3><select id="range"><option value="7">Weekly</option><option value="30">Monthly</option></select></div><div class="canvas"><canvas id="c1"></canvas></div></div>
      <div class="panel" style="margin-bottom:20px"><h3>Recent orders</h3><div class="wrap"><table><tr><th>Order</th><th>Table</th><th>Customer</th><th>Total</th><th>Status</th></tr>
      ${o.slice(0, 5).map(x => `<tr><td>${x.id}</td><td>${x.table}</td><td>${x.customer}</td><td>${money(x.total)}</td><td>${bd(STATUS[x.status], x.status)}</td></tr>`).join("")}</table></div></div>
      <div class="two"><div class="panel"><h3>Most popular items</h3><ul class="list">${tally(o.filter(sold), i => i.name).slice(0, 5).map(p => `<li>${p[0]}<small>${p[1]} sold</small></li>`).join("")}</ul></div>
      <div class="panel"><h3>Recent transactions</h3><ul class="list">${o.filter(x => x.pay === "Paid").slice(0, 5).map(x => `<li>${x.id} · Table ${x.table}<small>${money(x.total)} · ${x.method}</small></li>`).join("") || "<li><small>No payments yet</small></li>"}</ul></div>
      <div class="panel"><h3>Recent activity</h3><ul class="list">${S.log.slice(0, 6).map(l => `<li>${l.t}<small>${l.at}</small></li>`).join("")}</ul></div></div>`;
    },
    init() { const draw = () => { charts.forEach(c => c.destroy()); charts = []; const s = series(+$("#range").value); chart("c1", "line", s[0], s[1], "Revenue"); }; $("#range").onchange = draw; draw(); }
  },

  menu: {
    html: () => `<div class="bar"><input class="grow" id="q" placeholder="Search food items..."><select id="fc"><option value="">All categories</option>${S.cats.map(c => `<option value="${c.id}">${c.name}</option>`).join("")}</select>
      <button class="btn or" data-act="publish"><i class="fa-solid fa-cloud-arrow-up"></i> Publish menu</button><button class="btn" data-act="addFood"><i class="fa-solid fa-plus"></i> Add New Food Item</button></div><div class="panel wrap" id="list"></div>`,
    init() {
      const list = () => {
        const q = $("#q").value.toLowerCase(), c = $("#fc").value;
        const r = S.foods.filter(f => (!c || f.cat === c) && (f.name + f.desc).toLowerCase().includes(q));
        $("#list").innerHTML = `<table><tr><th>Image</th><th>Name</th><th>Category</th><th>Description</th><th>Price</th><th>Type</th><th>Available</th><th>Actions</th></tr>${r.map(f => `<tr>
          <td>${thumb(f)}</td><td><b>${f.name}</b></td><td>${catName(f.cat)}</td><td>${f.desc}</td><td>${money(f.price)}</td><td><span class="veg ${f.veg ? "" : "nv"}" title="${f.veg ? "Veg" : "Non-Veg"}"></span></td>
          <td><label class="sw"><input type="checkbox" data-act="togFood" data-id="${f.id}" ${f.on ? "checked" : ""}><span></span></label></td>
          <td><button class="btn sm gh" data-act="editFood" data-id="${f.id}">Edit</button> <button class="btn sm rd" data-act="delFood" data-id="${f.id}">Delete</button></td></tr>`).join("") || '<tr><td colspan="8">No items found.</td></tr>'}</table>`;
      };
      $("#q").oninput = $("#fc").onchange = list; list();
    }
  },

  categories: {
    html: () => `<div class="bar"><input class="grow" id="q" placeholder="Search categories..."><button class="btn" data-act="addCat"><i class="fa-solid fa-plus"></i> Add Category</button></div><div class="grid" id="list"></div>`,
    init() {
      const list = () => { const q = $("#q").value.toLowerCase();
        $("#list").innerHTML = S.cats.filter(c => c.name.toLowerCase().includes(q)).map(c => `<div class="card" style="flex-wrap:wrap">${thumb(c)}<div style="flex:1"><b>${c.name}</b><small>${S.foods.filter(f => f.cat === c.id).length} items</small></div>
          <button class="btn sm gh" data-act="editCat" data-id="${c.id}">Edit</button><button class="btn sm rd" data-act="delCat" data-id="${c.id}">Delete</button></div>`).join("") || "No categories found."; };
      $("#q").oninput = list; list();
    }
  },

  orders: {
    html: () => `<div class="bar"><input class="grow" id="q" placeholder="Search by order ID or table number..."><select id="fs"><option value="">All statuses</option>${STATUS.map((s, i) => `<option value="${i}">${s}</option>`).join("")}</select><input type="date" id="fd"></div><div class="panel wrap" id="list"></div>`,
    init() {
      const list = () => {
        const q = $("#q").value.toLowerCase(), s = $("#fs").value, d = $("#fd").value;
        const r = S.orders.filter(o => (!s || o.status == s) && (!d || o.date === d) && (o.id + " " + o.table).toLowerCase().includes(q));
        $("#list").innerHTML = `<table><tr><th>Order ID</th><th>Table</th><th>Customer</th><th>Items</th><th>Date</th><th>Time</th><th>Total</th><th>Payment</th><th>Status</th><th>Action</th></tr>${r.map(o => `<tr class="${o.status === 0 ? "new" : ""}">
          <td>${o.id}</td><td>${o.table}</td><td>${o.customer}</td><td>${o.items.map(i => i.name).join(", ")}</td><td>${o.date}</td><td>${o.time}</td><td>${money(o.total)}</td>
          <td>${bd(o.pay, o.pay === "Paid" ? 4 : 2)}</td><td>${bd(STATUS[o.status], o.status)}</td>
          <td>${o.status === 0 ? `<button class="btn sm" data-act="confirmOrder" data-id="${o.id}">Accept</button> <button class="btn sm rd" data-act="rejectOrder" data-id="${o.id}">Reject</button> ` : ""}<select data-st="${o.id}">${STATUS.map((x, i) => `<option value="${i}" ${i === o.status ? "selected" : ""}>${x}</option>`).join("")}</select> <button class="btn sm" data-act="viewOrder" data-id="${o.id}">View</button>${o.status === 4 ? ` <button class="btn sm or" data-act="bill" data-id="${o.id}"><i class="fa-solid fa-print"></i> Bill</button>` : ""}</td></tr>`).join("") || '<tr><td colspan="10">No orders found.</td></tr>'}</table>`;
      };
      $("#q").oninput = $("#fs").onchange = $("#fd").onchange = list; list();
    }
  },

  tables: {
    html: () => `<div class="bar"><div class="grow"></div><button class="btn" data-act="addTable"><i class="fa-solid fa-plus"></i> Add Table</button></div><div class="grid">${S.tables.map(t => `<div class="card" style="flex-wrap:wrap">
      <span class="ic"><i class="fa-solid fa-chair"></i></span><div style="flex:1"><b>Table ${String(t.no).padStart(2, "0")}</b><small>QR: ${bd("Assigned", 4)}</small></div>${t.off ? bd("Disabled", 5) : bd(t.busy ? "Occupied" : "Available", t.busy ? 2 : 4)}
      <button class="btn sm gh" data-act="togTable" data-id="${t.id}">${t.busy ? "Mark free" : "Mark occupied"}</button><button class="btn sm gh" data-act="offTable" data-id="${t.id}">${t.off ? "Enable" : "Disable"}</button><button class="btn sm gh" data-act="editTable" data-id="${t.id}">Edit</button><button class="btn sm rd" data-act="delTable" data-id="${t.id}">Delete</button></div>`).join("")}</div>`
  },

  qr: {
    html: () => `${unreachable() ? '<p class="err">⚠ These QR codes open an address that only your own computer can reach, so a phone shows "site can\'t be reached". Type your online website address below and press Save - the QR codes update at once, then download or print them again.</p>' : ""}
      <div class="bar"><input class="grow" id="site" placeholder="Your online website address, e.g. https://my-restaurant.vercel.app" value="${/yourrestaurant\.com/.test(S.set.url) ? "" : S.set.url}"><button class="btn" data-act="saveSite">Save address</button></div><div class="bar"><div class="grow"><small style="color:var(--mu)">Each QR opens: ${menuUrl()}?table=N</small></div><a class="btn" href="menu.html" target="_blank" rel="noopener">Open customer menu</a><button class="btn or" data-act="printQR"><i class="fa-solid fa-print"></i> Print all</button></div>
      <div class="qrs">${S.tables.map(t => `<div class="card"><div class="code" data-qr="${t.id}"></div><b>Table ${t.no}</b>
      <div><button class="btn sm" data-act="dlQR" data-id="${t.id}">Download PNG</button> <button class="btn sm gh" data-act="regenQR" data-id="${t.id}">Regenerate</button></div></div>`).join("")}</div>`,
    init() { $$("[data-qr]").forEach(el => { const t = S.tables.find(x => x.id === el.dataset.qr); new QRCode(el, { text: `${menuUrl()}?table=${t.no}&k=${t.k}`, width: 128, height: 128 }); }); }
  },

  customers: {
    html: () => `<div class="bar"><input class="grow" id="q" placeholder="Search customers by name or phone..."></div><div class="panel wrap" id="list"></div>`,
    init() {
      const m = {}; S.orders.forEach(o => { const c = m[o.phone] = m[o.phone] || { name: o.customer, phone: o.phone, n: 0, spent: 0, last: "" }; c.n++; if (sold(o)) c.spent += o.total; if (o.date > c.last) c.last = o.date; });
      const list = () => { const q = $("#q").value.toLowerCase();
        $("#list").innerHTML = `<table><tr><th>Name</th><th>Phone</th><th>Orders</th><th>Total spending</th><th>Last order</th><th></th></tr>${Object.values(m).filter(c => (c.name + c.phone).toLowerCase().includes(q)).map(c =>
          `<tr><td><b>${c.name}</b></td><td>${c.phone}</td><td>${c.n}</td><td>${money(c.spent)}</td><td>${c.last}</td><td><button class="btn sm" data-act="viewCust" data-id="${c.phone}">View history</button></td></tr>`).join("")}</table>`; };
      $("#q").oninput = list; list();
    }
  },

  reports: {
    html: () => `<div class="bar"><select id="rg"><option value="1">Today</option><option value="7" selected>This Week</option><option value="30">This Month</option></select><div class="grow"></div><button class="btn or" data-act="csv"><i class="fa-solid fa-file-csv"></i> Export CSV</button></div>
      <div class="grid" id="stats"></div><div class="two"><div class="panel"><h3>Best-selling items</h3><div class="canvas"><canvas id="c1"></canvas></div></div>
      <div class="panel"><h3>Popular categories</h3><div class="canvas"><canvas id="c2"></canvas></div></div><div class="panel"><h3>Payment methods</h3><div class="canvas"><canvas id="c3"></canvas></div></div></div>`,
    init() {
      const draw = () => {
        charts.forEach(c => c.destroy()); charts = [];
        const o = reportOrders(), sum = o.reduce((s, x) => s + x.total, 0), rev = d => S.orders.filter(x => x.date >= ago(d - 1) && sold(x)).reduce((s, x) => s + x.total, 0);
        $("#stats").innerHTML = [["Daily revenue", money(rev(1))], ["Weekly revenue", money(rev(7))], ["Monthly revenue", money(rev(30))], ["Orders (selected)", o.length], ["Avg. order value", money(o.length ? Math.round(sum / o.length) : 0)]]
          .map(c => `<div class="card"><div><small>${c[0]}</small><b>${c[1]}</b></div></div>`).join("");
        const top = tally(o, i => i.name).slice(0, 6), cat = tally(o, i => catName((S.foods.find(f => f.id === i.id) || {}).cat)), pay = {};
        o.forEach(x => pay[x.method] = (pay[x.method] || 0) + x.total);
        chart("c1", "bar", top.map(x => x[0]), top.map(x => x[1]), "Sold"); chart("c2", "doughnut", cat.map(x => x[0]), cat.map(x => x[1]), "Items");
        chart("c3", "doughnut", Object.keys(pay), Object.values(pay), "Revenue");
      };
      $("#rg").onchange = draw; draw();
    }
  },

  settings: {
    html: () => { const s = S.set; const f = (k, l, t = "text") => `<label>${l}<input name="${k}" type="${t}" value="${s[k]}"></label>`;
      return `<form class="panel" id="sf" style="max-width:720px"><h3>Restaurant settings</h3>${f("name", "Restaurant name")}${f("address", "Address")}${f("phone", "Contact number (with country code, e.g. 919876543210)")}${f("email", "Email", "email")}
      ${f("open", "Opening time", "time")}${f("close", "Closing time", "time")}${f("tax", "Tax percentage", "number")}${f("cur", "Currency symbol")}${f("url", "Customer menu URL (keep the default to use menu.html)")}${f("admin", "Admin name")}
      <label>Logo<input type="file" id="lg" accept="image/*"><img class="prev" id="lp" ${s.logo ? `src="${s.logo}"` : "hidden"}></label>
      <h3 style="margin:10px 0">Change password</h3><label>New password<input type="password" id="pw" minlength="6" placeholder="At least 6 characters"></label><button class="btn">Save settings</button></form>`; },
    init() {
      let logo = S.set.logo;
      $("#lg").onchange = e => { const r = new FileReader(); r.onload = () => { logo = r.result; $("#lp").src = logo; $("#lp").hidden = false; }; if (e.target.files[0]) r.readAsDataURL(e.target.files[0]); };
      $("#sf").onsubmit = e => { e.preventDefault(); Object.assign(S.set, Object.fromEntries(new FormData($("#sf")))); S.set.logo = logo; S.set.tax = +S.set.tax; delete S.set.undefined;
        if ($("#pw").value) { S.set.auth.hash = hash($("#pw").value); toast("Password updated"); } note("Settings updated"); brand(); toast("Settings saved"); };
    }
  }
};

function reportOrders() { const d = +$("#rg").value; return S.orders.filter(o => o.date >= ago(d - 1) && sold(o)); }

/* ===== Navigation ===== */
let cur = "dashboard";
const titles = { dashboard: "Dashboard", menu: "Manage Menu", categories: "Food Categories", orders: "Orders", tables: "Table Management", qr: "QR Code Management", customers: "Customers", reports: "Sales & Reports", settings: "Settings" };
function render() {
  charts.forEach(c => c.destroy()); charts = [];
  $$(".nav button[data-page]").forEach(b => b.classList.toggle("active", b.dataset.page === cur));
  $("#title").textContent = titles[cur]; badge(); $("#view").innerHTML = pages[cur].html(); if (pages[cur].init) pages[cur].init();
}
function brand() { $("#rname").textContent = S.set.name; $("#aname").textContent = S.set.admin; $("#logo").innerHTML = S.set.logo ? `<img src="${S.set.logo}" alt="">` : '<i class="fa-solid fa-utensils"></i>'; }

/* ===== Button actions (one listener, buttons use data-act) ===== */
const foodFields = () => [{ k: "name", l: "Food name", r: 1 }, { k: "desc", l: "Description", t: "textarea" }, { k: "cat", l: "Category", t: "select", o: S.cats.map(c => c.id) }, { k: "price", l: "Price", t: "number", r: 1 },
  { k: "img", l: "Food image", t: "file" }, { k: "type", l: "Food type", t: "select", o: ["Veg", "Non-Veg"] }, { k: "avail", l: "Availability", t: "select", o: ["Available", "Unavailable"] }];
function foodForm(f) {
  if (!S.cats.length) return toast("Add a food category first");
  const fl = foodFields(); const v = f ? { ...f, type: f.veg ? "Veg" : "Non-Veg", avail: f.on ? "Available" : "Unavailable" } : {};
  form(f ? "Edit food item" : "Add food item", fl, v, d => { const x = f || { id: "f" + uid(), emoji: "" }; if (!f) S.foods.push(x);
    Object.assign(x, { name: d.name, desc: d.desc, cat: d.cat, price: +d.price, img: d.img, veg: d.type === "Veg", on: d.avail === "Available" }); note((f ? "Updated " : "Added ") + x.name); save(); toast("Food item saved"); });
  const sel = $("#f select[name=cat]"); sel.innerHTML = S.cats.map(c => `<option value="${c.id}" ${c.id === v.cat ? "selected" : ""}>${c.name}</option>`).join("");
}
/* ===== Final bill: 56mm thermal receipt (ADMIN ONLY - lives in this file, never loaded by menu.html) ===== */
const BILL_CSS = `
.bill{width:56mm;box-sizing:border-box;padding:3mm 3mm 6mm;margin:0 auto;background:#fff;color:#000;font:11px/1.4 "Courier New",monospace}
.bill *{color:#000;box-sizing:border-box}
.bill h4{margin:0 0 2px;font:700 14px/1.2 "Courier New",monospace;text-align:center;text-transform:uppercase;letter-spacing:0}
.bill .c{text-align:center}.bill .b{font-weight:700}
.bill hr{border:0;border-top:1px dashed #000;margin:5px 0;height:0}
.bill .r{display:flex;justify-content:space-between;gap:6px}
.bill .r span:last-child{text-align:right;white-space:nowrap}
.bill .it{margin-bottom:3px}.bill .nm{font-weight:700;word-break:break-word}
.bill .tot{font-size:13px;font-weight:700}
.billwrap{display:flex;justify-content:center;background:#2a3a40;padding:12px;border-radius:12px;max-height:60vh;overflow:auto;margin-bottom:12px}
.billwrap .bill{box-shadow:0 6px 20px rgba(0,0,0,.5)}`;
const esc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const amt = n => Number(n).toFixed(2);

/* Builds the receipt markup (same HTML is used for the on-screen preview and the 56mm printout) */
function billHTML(o) {
  const st = S.set, sub = o.items.reduce((s, i) => s + i.qty * i.price, 0), tax = Math.max(0, o.total - sub), cur = st.cur || "";
  const now = new Date(), printed = now.toLocaleDateString("en-IN") + " " + now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const qty = o.items.reduce((s, i) => s + i.qty, 0);
  return `<div class="bill">
    <h4>${esc(st.name)}</h4>
    <div class="c">${esc(st.address)}</div>
    ${st.phone ? `<div class="c">Ph: ${esc(st.phone)}</div>` : ""}
    <hr><div class="c b">FINAL BILL</div><hr>
    <div class="r"><span>Bill No</span><span>${esc(o.id.replace("ORD", "BILL"))}</span></div>
    <div class="r"><span>Order</span><span>${esc(o.id)}</span></div>
    <div class="r"><span>Table</span><span>${esc(o.table)}</span></div>
    <div class="r"><span>Date</span><span>${esc(o.date)} ${esc(o.time)}</span></div>
    ${o.customer ? `<div class="r"><span>Guest</span><span>${esc(o.customer)}</span></div>` : ""}
    <hr>
    <div class="r b"><span>Item</span><span>Amount</span></div><hr>
    ${o.items.map(i => `<div class="it"><div class="nm">${esc(i.name)}</div><div class="r"><span>${i.qty} x ${amt(i.price)}</span><span>${amt(i.qty * i.price)}</span></div></div>`).join("")}
    <hr>
    <div class="r"><span>Items / Qty</span><span>${o.items.length} / ${qty}</span></div>
    <div class="r"><span>Sub Total</span><span>${cur}${amt(sub)}</span></div>
    <div class="r"><span>Tax (${esc(st.tax)}%)</span><span>${cur}${amt(tax)}</span></div>
    <hr>
    <div class="r tot"><span>TOTAL</span><span>${cur}${amt(o.total)}</span></div>
    <hr>
    <div class="r"><span>Payment</span><span>${esc(o.pay)}</span></div>
    <div class="r"><span>Mode</span><span>${esc(o.method)}</span></div>
    <hr>
    <div class="c b">Thank you! Visit again</div>
    <div class="c">Printed ${printed}</div>
  </div>`;
}

/* Shows the bill preview (only for a signed-in admin) */
function showBill(id) {
  if (!document.body.classList.contains("authed")) return;
  const o = S.orders.find(x => x.id === id); if (!o) return;
  if (!$("#billcss")) { const s = document.createElement("style"); s.id = "billcss"; s.textContent = BILL_CSS; document.head.append(s); }
  openModal("Final bill · " + o.id, `<div class="billwrap">${billHTML(o)}</div>
    <div class="bar" style="margin:0"><button class="btn grow" data-act="printBill" data-id="${o.id}"><i class="fa-solid fa-print"></i> Print 56mm bill</button><button class="btn gh" data-act="close">Close</button></div>`);
}

/* Prints only the receipt on 56mm paper through a hidden frame (the dashboard is never printed) */
function printBill(id) {
  if (!document.body.classList.contains("authed")) return;
  const o = S.orders.find(x => x.id === id); if (!o) return;
  const f = document.createElement("iframe"); f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.append(f);
  const d = f.contentWindow.document; d.open();
  d.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(o.id)}</title><style>${BILL_CSS}
    @page{size:56mm auto;margin:0}html,body{margin:0;padding:0;background:#fff}.bill{margin:0}</style></head><body>${billHTML(o)}</body></html>`);
  d.close();
  const w = f.contentWindow; let done = false;
  w.onafterprint = () => {                 // fires when the print dialog closes
    if (done) return; done = true;
    setTimeout(() => { if (o.pay !== "Paid" && confirm("Was the bill printed successfully?\n\nOK = mark " + o.id + " as Paid")) markPaid(o.id); f.remove(); }, 200);
  };
  setTimeout(() => { w.focus(); w.print(); }, 300);
}
/* Payment turns to Paid only after the bill has been printed */
function markPaid(id) {
  const o = S.orders.find(x => x.id === id); if (!o || o.pay === "Paid") return;
  o.pay = "Paid"; note(`${o.id} bill printed - payment marked Paid`); save(); pushOrder(o); closeModal(); render(); toast("Bill printed - payment marked Paid");
}

function setStatus(id, st) {
  const o = S.orders.find(x => x.id === id); o.status = st; note(`${o.id} marked ${STATUS[st]}`); save(); pushOrder(o); closeModal(); render();
  toast(st === 1 ? "Order accepted" : "Order updated");
}
const A = {
  close: closeModal,
  bill: id => showBill(id), printBill: id => printBill(id),
  saveSite() {
    let v = $("#site").value.trim(); if (v && !/^https?:\/\//i.test(v)) v = "https://" + v;
    S.set.url = v || "https://yourrestaurant.com/menu"; save(); render(); toast("QR codes now open " + menuUrl() + "?table=N");
  },
  /* Downloads the menu as menu-data.json. Upload it next to menu.html so customers' phones can load the menu. */
  publish() {
    const d = { cats: S.cats, foods: S.foods, tables: S.tables.map(t => ({ no: t.no, off: !!t.off })),
      set: { name: S.set.name, address: S.set.address, phone: S.set.phone, email: S.set.email, open: S.set.open, close: S.set.close, tax: S.set.tax, cur: S.set.cur, logo: S.set.logo } };
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: "application/json" })); a.download = "menu-data.json"; a.click();
    toast("menu-data.json downloaded - upload it next to menu.html on your website");
  },
  confirmOrder: id => setStatus(id, 1), rejectOrder: id => { if (confirm("Reject this order?")) setStatus(id, 5); },
  toggle: () => innerWidth > 900 ? document.body.classList.toggle("collapsed") : document.body.classList.toggle("open"),
  logout: () => { sessionStorage.removeItem("admin-in"); gate(); toast("Logged out"); },
  addFood: () => foodForm(), editFood: id => foodForm(S.foods.find(f => f.id === id)),
  delFood: id => { if (confirm("Delete this food item?")) { S.foods = S.foods.filter(f => f.id !== id); note("Deleted a food item"); save(); render(); toast("Food item deleted"); } },
  addCat: () => catForm(), editCat: id => catForm(S.cats.find(c => c.id === id)),
  delCat: id => { if (S.foods.some(f => f.cat === id)) return toast("Move or delete its food items first"); if (confirm("Delete this category?")) { S.cats = S.cats.filter(c => c.id !== id); save(); render(); toast("Category deleted"); } },
  viewOrder(id) {
    const o = S.orders.find(x => x.id === id);
    openModal("Order " + o.id, `<p><b>${o.customer}</b> · ${o.phone}<br>Table ${o.table} · ${o.date} ${o.time}</p><ul class="list">${o.items.map(i => `<li>${i.qty} × ${i.name}${i.note ? ` <em>(${i.note})</em>` : ""}<small>${money(i.qty * i.price)}</small></li>`).join("")}</ul>
      <p><b>Total (incl. tax): ${money(o.total)}</b><br>Payment: ${bd(o.pay, o.pay === "Paid" ? 4 : 2)} via ${o.method}<br>Status: ${bd(STATUS[o.status], o.status)}<br>Special instructions: ${o.note || "None"}</p>${o.status === 4 ? `<p><button class="btn sm or" data-act="bill" data-id="${o.id}"><i class="fa-solid fa-print"></i> Final bill</button></p>` : ""}${o.status === 0 ? `<p><button class="btn sm" data-act="confirmOrder" data-id="${o.id}">Accept</button> <button class="btn sm rd" data-act="rejectOrder" data-id="${o.id}">Reject</button></p>` : ""}`);
  },
  addTable: () => tableForm(), editTable: id => tableForm(S.tables.find(t => t.id === id)),
  delTable: id => { if (confirm("Delete this table and its QR code?")) { S.tables = S.tables.filter(t => t.id !== id); save(); render(); toast("Table deleted"); } },
  offTable: id => { const t = S.tables.find(x => x.id === id); t.off = !t.off; save(); render(); toast("Table " + t.no + (t.off ? " disabled" : " enabled")); },
  togTable: id => { const t = S.tables.find(x => x.id === id); t.busy = !t.busy; save(); render(); },
  dlQR(id) { const t = S.tables.find(x => x.id === id), c = $(`[data-qr="${id}"] canvas`), a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = `table-${t.no}-qr.png`; a.click(); },
  regenQR(id) { S.tables.find(t => t.id === id).k = uid(); save(); render(); toast("QR code regenerated"); },
  printQR: () => print(),
  viewCust(p) { const r = S.orders.filter(o => o.phone === p); openModal(r[0].customer, `<p>${p}</p><ul class="list">${r.map(o => `<li>${o.id} · ${o.date}<small>${money(o.total)} ${bd(STATUS[o.status], o.status)}</small></li>`).join("")}</ul>`); },
  csv() {
    const rows = [["Order ID", "Date", "Table", "Customer", "Items", "Total", "Payment", "Method"], ...reportOrders().map(o => [o.id, o.date, o.table, o.customer, o.items.map(i => i.qty + "x " + i.name).join("; "), o.total, o.pay, o.method])];
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(c => `"${c}"`).join(",")).join("\n")], { type: "text/csv" })); a.download = "sales-report.csv"; a.click(); toast("Report exported");
  }
};
function catForm(c) { form(c ? "Edit category" : "Add category", [{ k: "name", l: "Category name", r: 1 }, { k: "img", l: "Category image", t: "file" }], c || {}, d => { const x = c || { id: "c" + uid(), emoji: "🍽️" }; if (!c) S.cats.push(x); x.name = d.name; x.img = d.img; note("Saved category " + x.name); save(); toast("Category saved"); }); }
function tableForm(t) { form(t ? "Edit table" : "Add table", [{ k: "no", l: "Table number", t: "number", r: 1 }], t || { no: S.tables.length + 1 }, d => { const x = t || { id: "t" + uid(), busy: false, k: uid() }; if (!t) S.tables.push(x); x.no = +d.no; save(); toast("Table saved"); }); }

document.addEventListener("click", e => {
  const p = e.target.closest("[data-page]"); if (p) { cur = p.dataset.page; document.body.classList.remove("open"); render(); return; }
  const b = e.target.closest("[data-act]"); if (b && b.type !== "checkbox" && A[b.dataset.act]) A[b.dataset.act](b.dataset.id);
  if (e.target.id === "modal") closeModal();
});
document.addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.act === "togFood") { const f = S.foods.find(x => x.id === t.dataset.id); f.on = t.checked; save(); toast(f.name + (f.on ? " is available" : " is unavailable")); }
  if (t.dataset.st) { const o = S.orders.find(x => x.id === t.dataset.st); const prev = o.status; o.status = +t.value; note(`${o.id} marked ${STATUS[o.status]}`); save(); pushOrder(o); render(); toast("Order status updated"); if (o.status === 4 && prev !== 4) showBill(o.id); }
});

/* ===== New orders from the customer menu page arrive here (open menu.html in another tab of this browser) ===== */
let known = S.orders.length;
function badge() { const n = S.orders.filter(o => o.status === 0).length, b = $("#nb"); b.textContent = n; b.hidden = !n; }
function beep() { try { const a = new AudioContext(), o = a.createOscillator(); o.connect(a.destination); o.frequency.value = 880; o.start(); o.stop(a.currentTime + .25); } catch (e) {} }
window.addEventListener("storage", e => {
  if (e.key !== KEY || !e.newValue) return;
  S = JSON.parse(e.newValue); brand();
  const newOrder = S.orders.length > known ? S.orders[0] : null;
  known = S.orders.length; render();
  if (newOrder) { toast(`🔔 New order ${newOrder.id} from Table ${newOrder.table}`); beep(); A.viewOrder(newOrder.id); }   // order items open in the admin panel
});

/* ===== Orders from customers' phones arrive through the online inbox (config.js) ===== */
const pushOrder = o => { if (dbOn()) dbPut("orders/" + o.id, o).catch(() => {}); };   // keeps the customer's tracking page in step
async function syncOrders() {
  if (!dbOn() || !document.body.classList.contains("authed")) return;
  let data; try { data = await dbGet("orders"); } catch (e) { return; }
  const have = new Set(S.orders.map(o => o.id));
  const fresh = Object.values(data || {}).filter(o => o && o.id && !have.has(o.id)).sort((a, b) => (a.id < b.id ? -1 : 1));
  if (!fresh.length) return;
  fresh.forEach(o => S.orders.unshift(o));
  note(`${fresh.length} new order(s) received`); known = S.orders.length; badge(); render();
  const pending = fresh.filter(o => o.status === 0), o = pending[pending.length - 1];
  if (o) { toast(`🔔 New order ${o.id} from Table ${o.table}`); beep(); A.viewOrder(o.id); }   // order items open in the admin panel
}
setInterval(syncOrders, 4000);

/* ===== Admin login (browser-only demo: it hides the dashboard but is not real security) ===== */
const hash = t => { let h = 5381; for (const c of t + "qr-salt") h = (h * 33) ^ c.charCodeAt(0); return String(h >>> 0); };
function gate() {
  const ok = sessionStorage.getItem("admin-in") === "1" && S.set.auth;
  document.body.classList.toggle("authed", !!ok);
  $("#lt").textContent = S.set.auth ? "Admin login" : "Create your admin account";
  $("#lh").textContent = S.set.auth ? "" : "First time here: choose a username and a password.";
}
$("#lf").onsubmit = e => {
  e.preventDefault(); const u = $("#lu").value.trim(), p = hash($("#lp").value);
  if (!S.set.auth) { S.set.auth = { user: u, hash: p }; save(); }
  else if (S.set.auth.user !== u || S.set.auth.hash !== p) return $("#le").textContent = "Wrong username or password";
  sessionStorage.setItem("admin-in", "1"); localStorage.setItem("sg-admin", "1"); $("#lf").reset(); $("#le").textContent = ""; gate(); render();
};

if (sessionStorage.getItem("admin-in") === "1") localStorage.setItem("sg-admin", "1");
gate(); brand(); render(); publishMenu();