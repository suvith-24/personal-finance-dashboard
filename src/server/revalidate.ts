import "server-only";
import { revalidatePath } from "next/cache";

/**
 * Invalidates every page of the signed-in app (dashboard, transactions,
 * budgets, reports, settings). They all derive from the same transactions and
 * categories, so a change to either can affect any of them. The `(app)` route
 * group must be part of the path when passing a `type`.
 */
export function revalidateApp(): void {
  revalidatePath("/(app)", "layout");
}
