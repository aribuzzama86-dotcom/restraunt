"use strict";
/* Customer menu: reads the same localStorage data as the admin dashboard */
const STEPS = ["Pending Confirmation", "Accepted", "Preparing", "Ready", "Served"];
const $ = (s, r = document) => r.querySelector(s);
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
let pub = false;   // true once the restaurant's published menu is loaded (customers' phones)
const fresh = () => { if (pub) return S; const d = load(); return d && d.foods.length ? d : S; };   // this browser's own data, or the published menu
let S = loadStore(), cat = "", cart = {}, notes = {}, stream = null, raf = 0, poll = 0;
let table = new URLSearchParams(location.search).get("table") || localStorage.getItem("sg-table") || "";
if (table) localStorage.setItem("sg-table", table);

const money = n => S.set.cur + Number(n).toLocaleString("en-IN");
const food = id => S.foods.find(f => f.id === id);
const lines = () => Object.keys(cart).map(id => ({ f: food(id), n: cart[id] }));
const sub = () => lines().reduce((s, l) => s + l.f.price * l.n, 0);
const count = () => lines().reduce((s, l) => s + l.n, 0);
function toast(m, ms = 2600) { const t = document.createElement("div"); t.className = "t"; t.textContent = m; $("#toast").append(t); setTimeout(() => t.remove(), ms); }

/* ===== Menu list ===== */
const isOpen = () => {
  const p = t => { const [h, m] = String(t).split(":").map(Number); return h * 60 + (m || 0); };
  if (!S.set.open || !S.set.close) return true;
  const n = new Date(), now = n.getHours() * 60 + n.getMinutes(), a = p(S.set.open), b = p(S.set.close);
  return a <= b ? now >= a && now < b : now >= a || now < b;
};
const media = (src, emoji) => src ? `<img src="${src}" alt="" loading="lazy" onerror="this.outerHTML='<span class=em>${emoji}</span>'">` : `<span class="em">${emoji}</span>`;
const card = f => {
  const n = f.on ? cart[f.id] || 0 : 0, e = f.emoji || "🍽️";
  return `<article class="dish ${f.on ? "" : "out"}"><div class="ph">${media(f.img || stock(f.name), e)}<i class="veg ${f.veg ? "" : "nv"}"></i></div>
    <div class="di"><b>${f.name}</b><p>${f.desc || ""}</p><div class="row"><span class="pr">${money(f.price)}</span>
    ${n ? `<span class="step"><button data-dec="${f.id}" aria-label="Remove one">−</button>${n}<button data-inc="${f.id}" aria-label="Add one">+</button></span>` : f.on ? `<button class="add" data-inc="${f.id}">Add</button>` : '<span class="oos">Out of stock</span>'}</div></div></article>`;
};
function render() {
  const s = S.set, o = isOpen();
  $("#rn").textContent = s.name; $("#dn").textContent = s.name; $("#hn").textContent = s.name;
  $("#ob").textContent = o ? "Open now" : "Closed now"; $("#ob").classList.toggle("closed", !o);
  $("#ha").textContent = s.address || ""; $("#ha").parentElement.hidden = !s.address;
  $("#ht").textContent = `${s.open} – ${s.close}`;
  $("#dcats").innerHTML = S.cats.map(c => `<button data-cat="${c.id}"><span>${c.emoji || "🍽️"}</span> ${c.name}</button>`).join("");
  $("#tb").textContent = table ? "Table " + table : "Scan your table QR to start";
  $("#chips").innerHTML = [{ id: "", name: "All", emoji: "🍽️" }, ...S.cats].map(c => `<button class="chip ${c.id === cat ? "on" : ""}" data-cat="${c.id}"><span class="ci">${c.id === "" ? c.emoji : media(c.img || stock(c.name), c.emoji || "🍽️")}</span>${c.name}</button>`).join("");
  const q = $("#q").value.toLowerCase(), v = $("#vg").checked;
  const r = S.foods.filter(f => (!cat || f.cat === cat) && (!v || f.veg) && (f.name + (f.desc || "")).toLowerCase().includes(q));
  const groups = S.cats.map(c => [c, r.filter(f => f.cat === c.id)]).filter(g => g[1].length);
  const rest = r.filter(f => !S.cats.some(c => c.id === f.cat)); if (rest.length) groups.push([{ name: "More dishes", emoji: "🍽️" }, rest]);
  $("#list").innerHTML = groups.map(([c, fs]) => `<section class="grp"><h3 class="sec"><span>${c.emoji || ""}</span>${c.name}<small>${fs.length} item${fs.length > 1 ? "s" : ""}</small></h3><div class="grid">${fs.map(card).join("")}</div></section>`).join("")
    || `<p class="none">${S.foods.length ? "No dishes found." : "The menu is empty. The restaurant has not added dishes yet."}</p>`;
  const c = count(); $("#hc").textContent = c; $("#hc").hidden = !c;
  $("#bar").hidden = !c;
  $("#bar").innerHTML = `<button data-act="cart"><span>${c} item(s)</span><b>View cart · ${money(sub())}</b></button>`;
  slides();
  $("#ft").innerHTML = `<b>${s.name}</b>${[s.address, s.phone && `<a href="tel:${s.phone}">${s.phone}</a>`, s.email].filter(Boolean).map(x => `<span>${x}</span>`).join("")}`;
}


/* ===== Hero slideshow: featured dishes slide across the top of the menu ===== */
let sk = "", si = 0, st = 0;
const reduceMo = matchMedia("(prefers-reduced-motion:reduce)").matches;
function slides() {
  const box = $("#slides"); if (!box) return;
  const L = [], seen = new Set();
  for (const f of S.foods) { if (!f.on) continue; const s = f.img || stock(f.name); if (!s || seen.has(s)) continue; seen.add(s); L.push({ s, n: f.name, p: f.price }); if (L.length >= 6) break; }
  const k = L.map(x => x.s + x.n + x.p).join("|"); if (k === sk) return;   // only rebuild when the dishes change
  sk = k; si = 0; clearInterval(st);
  box.innerHTML = L.map((x, i) => `<figure class="sl2 ${i ? "" : "on"}"><img src="${x.s}" alt="${x.n}" ${i ? 'loading="lazy"' : ""} onerror="this.closest('figure').remove()"><figcaption>${x.n} · ${money(x.p)}</figcaption></figure>`).join("")
    + (L.length > 1 ? `<div class="dots">${L.map((_, i) => `<button data-sl="${i}" aria-label="Show dish ${i + 1}" class="${i ? "" : "on"}"></button>`).join("")}</div>` : "");
  if (L.length > 1 && !reduceMo) st = setInterval(() => go(si + 1), 4800);
}
function go(n) {
  const f = [...document.querySelectorAll("#slides .sl2")], d = [...document.querySelectorAll("#slides .dots button")];
  if (f.length < 2) return; const nn = (n + f.length) % f.length;
  f.forEach((el, i) => { el.classList.toggle("on", i === nn); el.classList.toggle("prev", i === si && i !== nn); });
  d.forEach((b, i) => b.classList.toggle("on", i === nn)); si = nn;
}
(() => { let x0 = null; const b = $("#slides");
  b.addEventListener("pointerdown", e => { x0 = e.clientX; });
  b.addEventListener("pointerup", e => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) { go(si + (dx < 0 ? 1 : -1)); clearInterval(st); } });
})();

/* ===== Bottom sheet ===== */
function openSheet(html) { $("#sb").innerHTML = html; $("#sheet").classList.add("show"); }
function closeSheet() {
  $("#sheet").classList.remove("show"); clearInterval(poll); cancelAnimationFrame(raf);
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
}

/* ===== Cart and placing the order ===== */
function cartView() {
  if (!count()) return toast("Your cart is empty");
  const tax = Math.round(sub() * S.set.tax / 100);
  openSheet(`<h3>Your order</h3>${lines().map(l => `<div class="line"><span>${l.f.name}<br><small>${money(l.f.price)}</small><input class="nt" data-note="${l.f.id}" placeholder="Note: no onion, extra spicy..." value="${notes[l.f.id] || ""}"></span><span class="step"><button data-dec="${l.f.id}">−</button>${l.n}<button data-inc="${l.f.id}">+</button></span></div>`).join("")}
    <div class="sum"><span>Subtotal</span><span>${money(sub())}</span></div><div class="sum"><span>Tax (${S.set.tax}%)</span><span>${money(tax)}</span></div><div class="sum t"><span>Total</span><span>${money(sub() + tax)}</span></div>
    <label>Table number<input id="ot" type="number" min="1" value="${table}" placeholder="Scan QR or type"></label><label>Your name<input id="on"></label><label>Phone<input id="op" type="tel"></label>
    <label>Pay by<select id="om"><option>UPI</option><option>Card</option><option>Cash</option></select></label><label>Special instructions<textarea id="oi" rows="2" placeholder="Less spicy, no onion..."></textarea></label>
    <button class="add go" data-act="place">Place order</button>`);
}
async function place() {
  const btn = $("[data-act=place]");
  try { await placeOrder(btn); }
  catch (e) { console.error(e); toast("Could not place the order: " + (e && e.message || e), 7000); }
  finally { if (btn && document.body.contains(btn)) { btn.disabled = false; btn.textContent = "Place order"; } }
}
async function placeOrder(btn) {
  const t = $("#ot").value.trim(), name = $("#on").value.trim(), phone = $("#op").value.trim();
  if (!t || !name || !phone) return toast("Please fill table, name and phone");
  const store = load() || S; S = fresh();                     // store = where orders are saved
  const tb = S.tables.find(x => String(x.no) === String(t));
  if (!tb || tb.off) return toast("This table is not available. Please check the table number.");
  const items = [];
  for (const id of Object.keys(cart)) {                       // prices always come from the menu, never from the cart
    const f = food(id); if (!f || !f.on) return toast("Sorry, an item in your cart is no longer available");
    items.push({ id, name: f.name, qty: cart[id], price: f.price, note: (notes[id] || "").trim() });
  }
  const sig = t + JSON.stringify(items), last = JSON.parse(localStorage.getItem("sg-sig") || "{}");
  if (last.sig === sig && Date.now() - last.at < 120000) return toast("This order was already placed");   // stops accidental double orders
  btn.disabled = true; btn.textContent = "Placing order...";
  const total = Math.round(items.reduce((s, i) => s + i.qty * i.price, 0) * (1 + S.set.tax / 100));
  const num = Date.now().toString().slice(-6), d = new Date();   // unique even when many phones order
  const time = d.toTimeString().slice(0, 5);
  const o = { id: "ORD-" + num, table: +t, customer: name, phone, items, date: d.toISOString().slice(0, 10), time, total, status: 0, pay: "Pending", method: $("#om").value, note: $("#oi").value.trim() };
  if (dbOn()) {                                               // send the order straight to the admin panel (online inbox)
    try { await dbPut("orders/" + o.id, o); }
    catch (e) { return toast(/40[13]/.test(e.message) ? "Order inbox refused the order (database rules). Please tell the staff." : "Could not send the order. Check your internet and try again.", 7000); }
  } else { store.orders.unshift(o); store.log.unshift({ t: `New order ${o.id} from table ${t}`, at: time }); localStorage.setItem(KEY, JSON.stringify(store)); }
  localStorage.setItem("sg-last", o.id); localStorage.setItem("sg-sig", JSON.stringify({ sig, at: Date.now() })); localStorage.setItem("sg-table", t); table = t;
  cart = {}; notes = {}; render(); trackView(); toast("Order placed!");
}

/* ===== Order tracking (updates when the admin changes the status) ===== */
async function getOrder(id) {                                  // from the online inbox, or this browser if no inbox is set
  if (dbOn()) { try { const o = await dbGet("orders/" + id); if (o) return o; } catch (e) {} }
  return ((load() || S).orders || []).find(x => x.id === id);
}
function trackView() {
  const id = localStorage.getItem("sg-last"); if (!id) return toast("You have no orders yet");
  const draw = async () => { const o = await getOrder(id); if (!o) return;
    $("#sb").innerHTML = `<h3>Order ${o.id}</h3><p>Table ${o.table} · Total ${money(o.total)}</p>${o.status === 5 ? '<div class="steps"><span class="on">Rejected</span></div>' : `<div class="steps">${STEPS.map((s, i) => `<span class="${i <= o.status ? "on" : ""}">${s}</span>`).join("")}</div>`}
      <ul>${o.items.map(i => `<li>${i.qty} × ${i.name}${i.note ? ` (${i.note})` : ""}</li>`).join("")}</ul>${o.status === 0 ? '<p class="hint">Waiting for the restaurant to confirm your order...</p>' : '<p class="hint">This page updates by itself.</p>'}`; };
  openSheet(""); draw(); poll = setInterval(draw, 3000);
}

/* ===== QR scanner (camera + jsQR) ===== */
async function scan() {
  openSheet(`<h3>Scan table QR</h3><video id="v" playsinline muted></video><canvas id="cv" hidden></canvas><p class="hint" id="sm">Point the camera at the QR code on your table.</p>
    <div class="row2"><input id="mt" type="number" min="1" placeholder="Or type table no."><button class="add" data-act="manual">Set</button></div>`);
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }); const v = $("#v"); v.srcObject = stream; await v.play(); tick(); }
  catch (e) { $("#sm").textContent = "Camera not available (needs https or localhost). Type your table number below."; }
}
function tick() {
  const v = $("#v"); if (!v || !stream) return;
  if (v.readyState === 4) {
    const c = $("#cv"), x = c.getContext("2d"); c.width = v.videoWidth; c.height = v.videoHeight; x.drawImage(v, 0, 0);
    const code = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    if (code) { let t = null; try { t = new URL(code.data).searchParams.get("table"); } catch (e) {}
      if (t) { setTable(t); closeSheet(); return; } $("#sm").textContent = "That is not a table QR code."; }
  }
  raf = requestAnimationFrame(tick);
}
function setTable(t) { table = t; localStorage.setItem("sg-table", t); render(); toast("Table " + t + " selected"); }

/* ===== Side menu actions ===== */
function about() {
  const s = S.set, rows = [s.address, s.phone && `<a href="tel:${s.phone}">${s.phone}</a>`, s.email, `Open ${s.open} - ${s.close}`].filter(Boolean);
  openSheet(`<h3>About ${s.name}</h3>${rows.map(r => `<p>${r}</p>`).join("")}`);
}
function home() { cat = ""; $("#q").value = ""; $("#vg").checked = false; render(); scrollTo({ top: 0, behavior: "smooth" }); }


/* ===== Add-to-cart animation: the dish hops up, then drops into the cart ===== */
function fly(btn) {
  const dish = btn.closest(".dish"); if (!dish || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const im = dish.querySelector(".ph img"), em = dish.querySelector(".ph .em"), r = btn.getBoundingClientRect();
  const sx = r.left + r.width / 2, sy = r.top + r.height / 2, src = im && im.currentSrc, ico = em ? em.textContent : "🍽️";
  requestAnimationFrame(() => {                                  // wait for render(), so the cart bar exists
    const tg = $("#bar:not([hidden]) button") || $(".pill[data-act=cart]"); if (!tg) return;
    const t = tg.getBoundingClientRect(), dx = t.left + 40 - sx, dy = t.top + t.height / 2 - sy, S = 56;
    const o = document.createElement("div");
    o.setAttribute("aria-hidden", "true");
    o.style.cssText = `position:fixed;left:${sx - S / 2}px;top:${sy - S / 2}px;width:${S}px;height:${S}px;border-radius:50%;z-index:80;pointer-events:none;display:grid;place-items:center;font-size:28px;background:#14303a ${src ? `url(${src}) center/cover` : ""};box-shadow:0 12px 26px rgba(0,0,0,.45),0 0 0 3px rgba(216,184,114,.85)`;
    if (!src) o.textContent = ico; document.body.append(o);
    const peak = Math.min(dy, 0) - 90;
    const a = o.animate([
      { transform: "translate(0,0) scale(.6)", opacity: 0, easing: "cubic-bezier(.2,.9,.3,1)" },
      { transform: `translate(${dx * .35}px,${peak}px) scale(1.12)`, opacity: 1, offset: .42, easing: "cubic-bezier(.55,0,.9,.5)" },
      { transform: `translate(${dx}px,${dy}px) scale(.28)`, opacity: .85 }
    ], { duration: 780, fill: "forwards" });
    a.onfinish = () => { o.remove();
      tg.animate([{ transform: "scale(1)" }, { transform: "scale(1.07)", offset: .4 }, { transform: "scale(.98)", offset: .7 }, { transform: "scale(1)" }], { duration: 420, easing: "ease-out" });
      const h = $(".pill[data-act=cart]"); if (h) h.animate([{ transform: "scale(1)" }, { transform: "scale(1.2) rotate(-8deg)" }, { transform: "scale(1)" }], { duration: 380 }); };
  });
}

/* ===== Events ===== */
function step(id, d) { cart[id] = (cart[id] || 0) + d; if (cart[id] <= 0) delete cart[id]; render(); if ($("#sheet").classList.contains("show") && $("#ot")) cartView(); }
document.addEventListener("click", e => {
  const b = e.target.closest("button, .dim"); if (!b) return; const d = b.dataset;
  if (b.closest("#drawer") && d.act !== "menu") document.body.classList.remove("dopen");   // close the side menu after a choice
  if (d.sl !== undefined) { go(+d.sl); clearInterval(st); } else if (d.inc) { fly(b); step(d.inc, 1); } else if (d.dec) step(d.dec, -1);
  else if (d.cat !== undefined) { cat = d.cat; document.startViewTransition ? document.startViewTransition(render) : render(); }
  else if (d.act === "scan") scan(); else if (d.act === "cart") cartView(); else if (d.act === "place") place();
  else if (d.act === "menu") document.body.classList.toggle("dopen"); else if (d.act === "home") home(); else if (d.act === "about") about();
  else if (d.act === "track") trackView(); else if (d.act === "close") closeSheet();
  else if (d.act === "manual") { const t = $("#mt").value; if (t) { setTable(t); closeSheet(); } }
});
$("#sheet").addEventListener("click", e => { if (e.target.id === "sheet") closeSheet(); });
$("#q").oninput = $("#vg").onchange = render;

/* the menu refreshes when the admin changes it */
window.addEventListener("storage", e => { if (e.key === KEY) { S = fresh(); render(); } });
document.addEventListener("input", e => { if (e.target.dataset.note) notes[e.target.dataset.note] = e.target.value; });   // note for each dish
/* Customers' phones load the restaurant's published menu: from the online inbox, else menu-data.json.
   The admin's own browser keeps using its live local data. */
const applyMenu = d => { S.cats = d.cats || []; S.foods = d.foods || []; S.tables = (d.tables || []).map((t, i) => ({ id: "t" + i, no: t.no, off: t.off })); Object.assign(S.set, d.set || {}); pub = true; };
(async () => {
  if (localStorage.getItem("sg-admin") !== "1") {
    let d = null;
    if (dbOn()) { try { d = await dbGet("menu"); } catch (e) {} }
    if (!d) { try { const r = await fetch("menu-data.json?v=" + Date.now()); if (r.ok) d = await r.json(); } catch (e) {} }
    if (d && d.foods) applyMenu(d);
  }
  render();
})();