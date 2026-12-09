"use strict";
/* Shared by index.html (admin) and menu.html (customer): storage key, sample data and loader */
const KEY = "spicegarden-admin-v1";
const uid = () => Math.random().toString(36).slice(2, 8);
const ago = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };

/* ===== Sample data ===== */
function seed() {
  const cats = [["Starters", "🥗"], ["Main Course", "🍛"], ["Indian", "🍲"], ["Chinese", "🥡"], ["Pizza & Burgers", "🍕"], ["Desserts", "🍰"], ["Beverages", "🥤"]]
    .map((c, i) => ({ id: "c" + i, name: c[0], emoji: c[1], img: "" }));
  const foods = [["Paneer Tikka", 0, 249, 1, "🧀", "Smoky grilled cottage cheese"], ["Chicken Wings", 0, 299, 0, "🍗", "Crispy wings with hot sauce"],
    ["Butter Chicken", 1, 349, 0, "🍛", "Creamy tomato gravy with tender chicken"], ["Dal Makhani", 2, 229, 1, "🍲", "Slow-cooked black lentils"],
    ["Veg Hakka Noodles", 3, 199, 1, "🍜", "Wok-tossed noodles with veggies"], ["Chilli Chicken", 3, 279, 0, "🌶️", "Spicy Indo-Chinese chicken"],
    ["Margherita Pizza", 4, 299, 1, "🍕", "Mozzarella, basil and tomato"], ["Veg Cheese Burger", 4, 199, 1, "🍔", "Loaded with cheese and fresh veggies"],
    ["Chocolate Brownie", 5, 149, 1, "🍫", "Warm brownie with fudge"], ["Gulab Jamun", 5, 99, 1, "🍮", "Soft milk dumplings in syrup"],
    ["Mango Lassi", 6, 99, 1, "🥭", "Thick chilled yogurt drink"], ["Cold Coffee", 6, 129, 1, "☕", "Iced coffee with ice cream"]]
    .map((f, i) => ({ id: "f" + i, name: f[0], cat: cats[f[1]].id, price: f[2], veg: !!f[3], emoji: f[4], desc: f[5], img: "", on: i !== 5 }));
  const people = [["Aarav Sharma", "98450 11122"], ["Priya Nair", "99001 23456"], ["Rohan Mehta", "98860 77889"], ["Sneha Reddy", "97400 55120"], ["Karan Patel", "99720 31415"], ["Divya Iyer", "98800 99001"]];
  const flow = [0, 1, 2, 3, 4, 4, 4, 5];
  const orders = Array.from({ length: 18 }, (_, i) => {
    const a = foods[(i * 3) % 12], b = foods[(i * 5 + 1) % 12], p = people[i % 6];
    const items = [{ id: a.id, name: a.name, qty: 1 + (i % 3), price: a.price }, { id: b.id, name: b.name, qty: 1, price: b.price }];
    const sub = items.reduce((s, x) => s + x.qty * x.price, 0), st = i < 8 ? flow[i % 8] : 4;
    return { id: "ORD-" + (1001 + i), table: 1 + (i % 6), customer: p[0], phone: p[1], items, date: ago(Math.floor(i / 2.5)),
      time: `${12 + (i % 9)}:${String((i * 7) % 60).padStart(2, "0")}`, total: Math.round(sub * 1.05), status: st,
      pay: st === 4 ? "Paid" : "Pending", method: ["UPI", "Card", "Cash"][i % 3], note: i % 4 === 0 ? "Less spicy, please" : "" };
  });
  return { cats, foods, orders, tables: Array.from({ length: 6 }, (_, i) => ({ id: "t" + i, no: i + 1, busy: i % 3 === 0, k: uid() })),
    log: [{ t: "Dashboard ready with sample data", at: "now" }],
    set: { name: "Spice Garden", address: "12 MG Road, Bengaluru", phone: "+91 98765 43210", email: "hello@spicegarden.com", open: "10:00", close: "23:00",
      tax: 5, cur: "₹", url: "https://yourrestaurant.com/menu", admin: "Admin User", logo: "" } };
}

/* Loads saved data; on the very first visit it creates the sample data and saves it */
function loadStore() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!d || !d.foods) { d = seed(); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
  return d;
}