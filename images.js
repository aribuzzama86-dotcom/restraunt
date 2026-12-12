"use strict";
/* Free Unsplash photos used when a dish or category has no uploaded picture.
   Upload your own photo in the admin panel (Manage Menu) and it always wins over these.
   If a photo cannot load, the menu shows a clean emoji tile instead, so nothing ever looks broken. */
const U = (id, w = 640) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;
const STOCK = [
  [/paneer|tikka|starter/i, "photo-1567188040759-fb8a883dc6d8"],
  [/wing/i, "photo-1567620832903-9fc6debc209f"],
  [/butter chicken|main course|curry|masala/i, "photo-1603894584373-5ac82b2ae398"],
  [/dal|indian/i, "photo-1565557623262-b51c2513a641"],
  [/noodle|hakka|chinese/i, "photo-1585032226651-759b368d7246"],
  [/margherita/i, "photo-1574071318508-1cdbab80d002"],
  [/pizza/i, "photo-1513104890138-7c749659a591"],
  [/burger/i, "photo-1568901346375-23c9450c58cd"],
  [/brownie|dessert|chocolate|cake/i, "photo-1606313564200-e75d5e30476c"],
  [/coffee|beverage|lassi|drink/i, "photo-1461023058943-07fcbe16d735"],
    [/gulab jamun/i, "photo-1605197138881-4d7b8e7c8a0b"],
  [/chilli chicken|chili chicken/i, "photo-1603894584373-5ac82b2ae398"],
];
const stock = name => { const m = STOCK.find(s => s[0].test(name || "")); return m ? U(m[1]) : ""; };