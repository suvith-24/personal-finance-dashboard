"use client";

import { createContext, use, type ReactNode } from "react";
import { type CategoryOption } from "@/types/finance";

type TransactionsContextValue = {
  categories: CategoryOption[];
  currency: string;
};

const TransactionsContext = createContext<TransactionsContextValue | null>(null);

/**
 * Shares the user's categories and currency with the transaction forms, so
 * they are sent to the client once rather than with every table row.
 */
export function TransactionsProvider({
  categories,
  currency,
  children,
}: TransactionsContextValue & { children: ReactNode }) {
  return <TransactionsContext value={{ categories, currency }}>{children}</TransactionsContext>;
}

export function useTransactionsContext(): TransactionsContextValue {
  const value = use(TransactionsContext);
  if (!value) throw new Error("useTransactionsContext must be used inside <TransactionsProvider>.");
  return value;
}
