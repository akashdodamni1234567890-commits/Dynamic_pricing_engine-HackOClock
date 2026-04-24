import fs from "fs";
import path from "path";

const DB_PATH = path.join(process.cwd(), "data.json");

export interface Product {
  id: string; name: string; category: string; brand: string; keyword: string;
  current_price: number; cost_price: number; min_price: number; max_price: number;
  stock: number; units_sold: number; image_url: string;
  created_at: string; updated_at: string;
}

export interface PriceSnapshot {
  id: string; product_id: string; comp_min: number; comp_avg: number; comp_max: number;
  sellers: { name: string; price: number }[]; source: string; scraped_at: string;
}

export interface Recommendation {
  id: string; product_id: string; suggested_price: number; reasoning: string;
  confidence: string; urgency: string; status: string; created_at: string;
}

export interface Alert {
  id: string; product_id: string; alert_type: string; message: string;
  metadata: Record<string, any>; seen: boolean; created_at: string;
}

interface DbData {
  products: Product[]; snapshots: PriceSnapshot[];
  recommendations: Recommendation[]; alerts: Alert[];
}

function uuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function loadDb(): DbData {
  if (fs.existsSync(DB_PATH)) {
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    return JSON.parse(raw);
  }

  const now = new Date().toISOString();
  const ago = (mins: number) => new Date(Date.now() - mins * 60000).toISOString();
  const ids = Array.from({ length: 20 }, () => uuid());

  const products: Product[] = [
    // 🏠 Household Essentials
    { id: ids[0], name: "Lizol Floor Cleaner Citrus 2L", category: "Household Essentials", brand: "Lizol", keyword: "Lizol floor cleaner citrus 2 litre", current_price: 399, cost_price: 310, min_price: 349, max_price: 450, stock: 15, units_sold: 85, image_url: "/products/lizol.png", created_at: now, updated_at: now },
    { id: ids[1], name: "Surf Excel Matic Liquid 2L", category: "Household Essentials", brand: "Surf Excel", keyword: "Surf Excel matic front load liquid detergent 2 litre", current_price: 549, cost_price: 420, min_price: 499, max_price: 649, stock: 12, units_sold: 62, image_url: "/products/surf_excel.png", created_at: now, updated_at: now },
    { id: ids[2], name: "Milton Aqua SS Water Bottle 1L", category: "Household Essentials", brand: "Milton", keyword: "Milton aqua stainless steel water bottle 1 litre", current_price: 599, cost_price: 380, min_price: 499, max_price: 799, stock: 8, units_sold: 34, image_url: "/products/milton.png", created_at: now, updated_at: now },
    { id: ids[3], name: "Scotch-Brite Scrub Pad Pack of 6", category: "Household Essentials", brand: "Scotch-Brite", keyword: "Scotch Brite scrub pad pack of 6", current_price: 119, cost_price: 78, min_price: 99, max_price: 149, stock: 25, units_sold: 120, image_url: "/products/scotch_brite.png", created_at: now, updated_at: now },

    // 🧼 Personal Care & Hygiene
    { id: ids[4], name: "Dove Cream Beauty Bar 125g x 4", category: "Personal Care", brand: "Dove", keyword: "Dove cream beauty bathing bar 125g pack of 4", current_price: 296, cost_price: 220, min_price: 260, max_price: 340, stock: 18, units_sold: 95, image_url: "/products/dove.png", created_at: now, updated_at: now },
    { id: ids[5], name: "Colgate MaxFresh Toothpaste 300g", category: "Personal Care", brand: "Colgate", keyword: "Colgate maxfresh cooling crystals toothpaste 300g", current_price: 199, cost_price: 145, min_price: 169, max_price: 230, stock: 20, units_sold: 110, image_url: "/products/colgate.png", created_at: now, updated_at: now },
    { id: ids[6], name: "Nivea Body Lotion Cocoa Nourish 400ml", category: "Personal Care", brand: "Nivea", keyword: "Nivea cocoa nourish body lotion 400ml", current_price: 449, cost_price: 320, min_price: 389, max_price: 520, stock: 10, units_sold: 42, image_url: "/products/nivea.png", created_at: now, updated_at: now },

    // 🍽️ Groceries & Daily Consumption
    { id: ids[7], name: "Tata Sampann Toor Dal 1kg", category: "Groceries", brand: "Tata Sampann", keyword: "Tata Sampann unpolished toor dal 1 kg", current_price: 179, cost_price: 140, min_price: 155, max_price: 210, stock: 22, units_sold: 130, image_url: "/products/tata_dal.png", created_at: now, updated_at: now },
    { id: ids[8], name: "Tata Tea Gold 1kg", category: "Groceries", brand: "Tata Tea", keyword: "Tata Tea Gold 1kg loose leaf tea", current_price: 540, cost_price: 430, min_price: 489, max_price: 599, stock: 14, units_sold: 78, image_url: "/products/tata_tea.png", created_at: now, updated_at: now },
    { id: ids[9], name: "Fortune Sunlite Refined Oil 5L", category: "Groceries", brand: "Fortune", keyword: "Fortune sunlite refined sunflower oil 5 litre", current_price: 699, cost_price: 580, min_price: 629, max_price: 799, stock: 6, units_sold: 55, image_url: "/products/fortune_oil.png", created_at: now, updated_at: now },
    { id: ids[10], name: "Maggi 2-Min Masala Noodles 12 Pack", category: "Groceries", brand: "Maggi", keyword: "Maggi 2 minute masala instant noodles 12 pack", current_price: 168, cost_price: 130, min_price: 144, max_price: 190, stock: 30, units_sold: 160, image_url: "/products/maggi.png", created_at: now, updated_at: now },

    // 👕 Clothing & Daily Wear
    { id: ids[11], name: "Jockey Men Cotton T-Shirt", category: "Clothing", brand: "Jockey", keyword: "Jockey men round neck cotton t-shirt", current_price: 499, cost_price: 300, min_price: 399, max_price: 599, stock: 10, units_sold: 25, image_url: "/products/jockey.png", created_at: now, updated_at: now },
    { id: ids[12], name: "Bata Men Slippers", category: "Clothing", brand: "Bata", keyword: "Bata men hawaii flip flop slippers", current_price: 299, cost_price: 180, min_price: 249, max_price: 399, stock: 14, units_sold: 38, image_url: "/products/bata.png", created_at: now, updated_at: now },

    // 🔌 Electronics & Accessories
    { id: ids[13], name: "boAt BassHeads 100 Earphones", category: "Electronics", brand: "boAt", keyword: "boAt BassHeads 100 wired earphones with mic", current_price: 449, cost_price: 280, min_price: 349, max_price: 599, stock: 20, units_sold: 72, image_url: "/products/boat.png", created_at: now, updated_at: now },
    { id: ids[14], name: "Ambrane 10000mAh Power Bank", category: "Electronics", brand: "Ambrane", keyword: "Ambrane 10000 mAh power bank fast charging", current_price: 799, cost_price: 520, min_price: 649, max_price: 999, stock: 7, units_sold: 30, image_url: "/products/ambrane.png", created_at: now, updated_at: now },
    { id: ids[15], name: "Wipro 9W LED Bulb Pack of 4", category: "Electronics", brand: "Wipro", keyword: "Wipro 9 watt LED bulb cool day light pack of 4", current_price: 299, cost_price: 190, min_price: 249, max_price: 399, stock: 18, units_sold: 88, image_url: "/products/wipro_bulb.png", created_at: now, updated_at: now },

    // 📚 Stationery & Office
    { id: ids[16], name: "Classmate Long Notebook Pack of 6", category: "Stationery", brand: "Classmate", keyword: "Classmate long notebook 180 pages pack of 6", current_price: 270, cost_price: 180, min_price: 230, max_price: 330, stock: 25, units_sold: 65, image_url: "/products/classmate.png", created_at: now, updated_at: now },

    // 🛏️ Home Comfort
    { id: ids[17], name: "Amazon Basics Cotton Bedsheet King", category: "Home Comfort", brand: "Amazon Basics", keyword: "Amazon Basics cotton bedsheet king size 144 TC", current_price: 699, cost_price: 450, min_price: 549, max_price: 899, stock: 5, units_sold: 18, image_url: "/products/bedsheet.png", created_at: now, updated_at: now },
    { id: ids[18], name: "Trident Cotton Bath Towel Set of 2", category: "Home Comfort", brand: "Trident", keyword: "Trident cotton bath towel set of 2", current_price: 599, cost_price: 380, min_price: 499, max_price: 799, stock: 8, units_sold: 22, image_url: "/products/trident_towel.png", created_at: now, updated_at: now },
    { id: ids[19], name: "Portronics USB Extension Board 4 Socket", category: "Electronics", brand: "Portronics", keyword: "Portronics power plate USB extension board 4 socket", current_price: 599, cost_price: 380, min_price: 499, max_price: 749, stock: 9, units_sold: 40, image_url: "/products/portronics.png", created_at: now, updated_at: now },
  ];

  const snapshots: PriceSnapshot[] = products.map((p) => {
    const variance = p.current_price * 0.12;
    const compMin = Math.round(p.current_price - variance * (0.5 + Math.random() * 0.5));
    const compMax = Math.round(p.current_price + variance * (0.3 + Math.random() * 0.5));
    const compAvg = Math.round((compMin + compMax) / 2);
    const sellers = [
      { name: "Amazon India", price: Math.round(p.current_price * (0.92 + Math.random() * 0.12)) },
      { name: "Flipkart", price: Math.round(p.current_price * (0.90 + Math.random() * 0.15)) },
      { name: "Meesho", price: Math.round(p.current_price * (0.85 + Math.random() * 0.18)) },
      { name: "JioMart", price: Math.round(p.current_price * (0.93 + Math.random() * 0.10)) },
    ].sort((a, b) => a.price - b.price);
    return {
      id: uuid(), product_id: p.id, comp_min: sellers[0].price, comp_avg: compAvg,
      comp_max: sellers[sellers.length - 1].price, sellers, source: "ai_estimate", scraped_at: ago(15),
    };
  });

  const alerts: Alert[] = [
    { id: uuid(), product_id: ids[10], alert_type: "competitor_drop", message: "Flipkart dropped Maggi 12 Pack to ₹144 — 14.3% below your price of ₹168", metadata: { comp_min: 144, comp_avg: 155, your_price: 168, drop_pct: 14.3 }, seen: false, created_at: ago(5) },
    { id: uuid(), product_id: ids[7], alert_type: "competitor_drop", message: "Amazon dropped Tata Toor Dal 1kg to ₹155 — 13.4% below your ₹179", metadata: { comp_min: 155, comp_avg: 165, your_price: 179, drop_pct: 13.4 }, seen: false, created_at: ago(10) },
    { id: uuid(), product_id: ids[1], alert_type: "competitor_drop", message: "Meesho has Surf Excel 2L at ₹469 — 14.6% below your ₹549", metadata: { comp_min: 469, comp_avg: 510, your_price: 549, drop_pct: 14.6 }, seen: false, created_at: ago(18) },
    { id: uuid(), product_id: ids[17], alert_type: "restock", message: "Amazon Basics Cotton Bedsheet has only 5 units left — running low!", metadata: { stock: 5, units_sold: 18 }, seen: false, created_at: ago(8) },
    { id: uuid(), product_id: ids[9], alert_type: "restock", message: "Fortune Sunlite Oil 5L has only 6 units left — restock soon", metadata: { stock: 6, units_sold: 55 }, seen: false, created_at: ago(12) },
    { id: uuid(), product_id: ids[4], alert_type: "competitor_drop", message: "JioMart dropped Dove 4-Pack to ₹245 — 17.2% below your ₹296", metadata: { comp_min: 245, comp_avg: 270, your_price: 296, drop_pct: 17.2 }, seen: false, created_at: ago(25) },
    { id: uuid(), product_id: ids[13], alert_type: "competitor_drop", message: "Flipkart has boAt BassHeads 100 at ₹349 — 22.3% below your ₹449", metadata: { comp_min: 349, comp_avg: 399, your_price: 449, drop_pct: 22.3 }, seen: false, created_at: ago(30) },
  ];

  const data: DbData = { products, snapshots, recommendations: [], alerts };
  saveDb(data);
  console.log(`[DB] Created fresh database with ${products.length} utility products across ${new Set(products.map(p => p.category)).size} categories`);
  return data;
}

function saveDb(data: DbData): void {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

export { loadDb, saveDb, uuid };
