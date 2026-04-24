import { z } from "zod";

export const acceptRecommendationSchema = z.object({
  recommendationId: z.string().uuid(),
  productId: z.string().uuid(),
});

export const triggerScrapeSchema = z.object({
  productIds: z.array(z.string().uuid()).optional(), // If empty, scrape all
});

export const triggerRecommendationSchema = z.object({
  productId: z.string().uuid(),
});

export type AcceptRecommendationInput = z.infer<
  typeof acceptRecommendationSchema
>;
export type TriggerScrapeInput = z.infer<typeof triggerScrapeSchema>;
export type TriggerRecommendationInput = z.infer<
  typeof triggerRecommendationSchema
>;
