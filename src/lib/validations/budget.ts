import { z } from "zod";
import { amountSchema } from "./transaction";

const thresholdMessage = "Choose an alert level between 1% and 100%.";

export const budgetLimitSchema = z.object({
  amount: amountSchema,
  alertThreshold: z.coerce
    .number<string>({ error: thresholdMessage })
    .int(thresholdMessage)
    .min(1, thresholdMessage)
    .max(100, thresholdMessage),
});

export const createBudgetSchema = budgetLimitSchema.extend({
  categoryId: z.string({ error: "Choose a category." }).trim().min(1, "Choose a category."),
});

export type BudgetLimitInput = z.infer<typeof budgetLimitSchema>;
export type CreateBudgetInput = z.infer<typeof createBudgetSchema>;
export type BudgetField = keyof z.input<typeof createBudgetSchema>;
