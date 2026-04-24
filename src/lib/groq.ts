import Groq from "groq-sdk";

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

interface ProductContext {
  name: string;
  category: string;
  brand: string;
  currentPrice: number;
  costPrice: number;
}

interface CompetitorData {
  comp_min: number;
  comp_avg: number;
  comp_max: number;
  sellers: string[];
}

export async function generatePriceRecommendation(
  product: ProductContext,
  competitorData: CompetitorData | null
) {
  const systemPrompt = `You are an expert dynamic pricing AI. You respond ONLY with valid JSON.
Your goal is to maximize profit margins while remaining competitive.
NEVER recommend a price lower than costPrice.
Always consider the current competitor landscape.`;

  const userPrompt = `Product Details:
Name: ${product.name}
Category: ${product.category}
Brand: ${product.brand}
Current Price: $${product.currentPrice}
Cost Price: $${product.costPrice}

Competitor Data:
${competitorData ? `Min: $${competitorData.comp_min}, Avg: $${competitorData.comp_avg}, Max: $${competitorData.comp_max}
Sellers: ${competitorData.sellers.join(', ')}` : "No direct competitors found."}

Output a valid JSON object matching this schema exactly:
{
  "recommendedPrice": number,
  "confidenceScore": number (0 to 100),
  "reasoning": "short explanation of the pricing strategy"
}`;

  try {
    const response = await groq.chat.completions.create({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      model: "llama-3.3-70b-versatile",
      response_format: { type: "json_object" },
      temperature: 0.2,
      max_tokens: 500,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error("No response from Groq");
    
    return JSON.parse(content);
  } catch (error) {
    console.error("Error generating recommendation from Groq:", error);
    throw error;
  }
}
