import { loadDb } from "@/lib/db";
import Groq from "groq-sdk";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("image") as File | null;
    if (!file) return NextResponse.json({ error: "No image uploaded" }, { status: 400 });

    // Convert file to base64
    const bytes = await file.arrayBuffer();
    const base64 = Buffer.from(bytes).toString("base64");
    const mimeType = file.type || "image/jpeg";

    const data = loadDb();
    const productNames = data.products.map((p) => `${p.name} (${p.category}, ₹${p.current_price}, stock: ${p.stock})`).join("\n");

    // Use Groq Vision to identify the product
    const response = await groq.chat.completions.create({
      model: "llama-3.2-90b-vision-preview",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: { url: `data:${mimeType};base64,${base64}` },
            },
            {
              type: "text",
              text: `You are a retail product identifier. Look at this product image carefully.

MY SHOP INVENTORY:
${productNames}

Tasks:
1. Identify the product in the image (name, brand, category, estimated price range in INR)
2. Check if this EXACT product or a very similar one exists in my inventory list above
3. If found, report its stock status
4. If NOT found, suggest whether I should stock it (is it trending? popular?)
5. Suggest which existing products it could be bundled with for a combo offer

Respond in JSON format ONLY:
{
  "identified_product": "product name from image",
  "brand": "brand name",
  "category": "category",
  "estimated_price": estimated_price_number,
  "found_in_inventory": true/false,
  "matching_product": "exact name from inventory if found, null if not",
  "stock_status": "X units in stock" or "NOT IN STOCK",
  "stock_level": "good" | "low" | "out_of_stock" | "not_found",
  "recommendation": "plain English recommendation for the shopkeeper",
  "should_restock": true/false,
  "trending_score": 1-10,
  "combo_suggestions": ["product name 1 from inventory", "product name 2"]
}`,
            },
          ],
        },
      ],
      temperature: 0.3,
      max_tokens: 600,
    });

    const content = response.choices[0]?.message?.content || "{}";
    
    // Extract JSON from response
    let parsed;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : content);
    } catch {
      parsed = { identified_product: "Unknown", recommendation: content, found_in_inventory: false, stock_level: "not_found" };
    }

    // Enrich with actual inventory data if match found
    if (parsed.matching_product) {
      const match = data.products.find(
        (p) => p.name.toLowerCase().includes(parsed.matching_product?.toLowerCase()?.split(" ").slice(0, 3).join(" ") || "")
          || parsed.matching_product?.toLowerCase()?.includes(p.name.toLowerCase().split(" ").slice(0, 3).join(" "))
      );
      if (match) {
        parsed.found_in_inventory = true;
        parsed.stock_status = `${match.stock} units in stock`;
        parsed.stock_level = match.stock <= 2 ? "low" : match.stock <= 5 ? "moderate" : "good";
        parsed.current_price = match.current_price;
        parsed.units_sold = match.units_sold;
        parsed.should_restock = match.stock <= 5;
        parsed.product_id = match.id;
        parsed.image_url = match.image_url;
      }
    }

    // Find combo suggestions from similar-priced products
    if (parsed.estimated_price) {
      const price = parsed.estimated_price;
      const similar = data.products
        .filter((p) => Math.abs(p.current_price - price) / price < 0.5) // within 50% price range
        .sort((a, b) => Math.abs(a.current_price - price) - Math.abs(b.current_price - price))
        .slice(0, 3);
      if (similar.length > 0) {
        parsed.combo_products = similar.map((p) => ({
          name: p.name, price: p.current_price, image_url: p.image_url, stock: p.stock,
        }));
      }
    }

    return NextResponse.json({ result: parsed });
  } catch (error: any) {
    console.error("[API] Scan error:", error?.message || error);
    return NextResponse.json({ error: "Failed to scan image. " + (error?.message || "") }, { status: 500 });
  }
}
