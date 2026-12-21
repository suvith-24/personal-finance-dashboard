import { z } from "zod";
import { CATEGORY_ICONS } from "@/config/categories";
import { CATEGORY_COLORS } from "@/config/category-palette";
import { TRANSACTION_TYPES } from "./transaction";

const categoryFields = {
  name: z
    .string({ error: "Give the category a name." })
    .trim()
    .min(1, { error: "Give the category a name." })
    .max(40, { error: "Keep the name under 40 characters." }),
  color: z.enum(CATEGORY_COLORS, { error: "Choose a color." }),
  icon: z.enum(CATEGORY_ICONS, { error: "Choose an icon." }),
};

export const createCategorySchema = z.object({
  ...categoryFields,
  type: z.enum(TRANSACTION_TYPES, { error: "Choose income or expense." }),
});

/** A category's type is fixed after creation so existing transactions stay consistent. */
export const updateCategorySchema = z.object(categoryFields);

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CategoryField = keyof CreateCategoryInput;
