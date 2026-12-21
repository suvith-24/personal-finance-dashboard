import { z } from "zod";
import { CURRENCY_CODES } from "@/config/currencies";

export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: "Name must be at least 2 characters." })
    .max(80, { error: "Name must be at most 80 characters." }),
  currency: z.enum(CURRENCY_CODES, { error: "Choose a supported currency." }),
});

export type ProfileInput = z.infer<typeof profileSchema>;
export type ProfileField = keyof ProfileInput;
