"use client";

import { FilterX, LoaderCircle, Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useOptimistic, useRef, useState, useTransition, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { formatDateOnly, parseDateOnly } from "@/lib/dates";
import {
  buildTransactionsQuery,
  hasActiveFilters,
  matchPeriodPreset,
  type PeriodPreset,
} from "@/lib/transactions-query";
import { type TransactionFilters as Filters } from "@/lib/validations/transaction";
import { type CategoryOption } from "@/types/finance";

type TransactionFiltersProps = {
  filters: Filters;
  categories: CategoryOption[];
  periods: PeriodPreset[];
};

const SEARCH_DEBOUNCE_MS = 300;

/**
 * Filter bar for the transactions list. All state lives in the URL, so a
 * filtered view can be bookmarked or shared and the server renders it directly.
 */
export function TransactionFilters({ filters, categories, periods }: TransactionFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  // Reflect a change immediately while the server renders the new results.
  const [current, setCurrent] = useOptimistic(filters);

  function navigate(overrides: Partial<Filters>, mode: "push" | "replace" = "push") {
    startTransition(() => {
      setCurrent({ ...current, ...overrides, ...(overrides.page ? {} : { page: 1 }) });
      const href = `${pathname}${buildTransactionsQuery(current, overrides)}`;
      if (mode === "push") router.push(href, { scroll: false });
      else router.replace(href, { scroll: false });
    });
  }

  // --- Search: debounced, and kept in sync when the URL changes elsewhere ---
  const [query, setQuery] = useState(filters.q ?? "");
  const [pushedQuery, setPushedQuery] = useState(filters.q ?? "");
  const [seenQuery, setSeenQuery] = useState(filters.q ?? "");
  const incomingQuery = filters.q ?? "";
  if (incomingQuery !== seenQuery) {
    // The URL's search term changed. Only overwrite the input when the change
    // came from outside (back/forward, "Clear"), never from our own debounce.
    setSeenQuery(incomingQuery);
    if (incomingQuery !== pushedQuery) {
      setQuery(incomingQuery);
      setPushedQuery(incomingQuery);
    }
  }
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function handleSearchChange(event: ChangeEvent<HTMLInputElement>) {
    const value = event.target.value;
    setQuery(value);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const trimmed = value.trim();
      setPushedQuery(trimmed);
      navigate({ q: trimmed || undefined }, "replace");
    }, SEARCH_DEBOUNCE_MS);
  }

  // --- Period: presets plus a custom range ---
  const from = current.from ? formatDateOnly(current.from) : undefined;
  const to = current.to ? formatDateOnly(current.to) : undefined;
  const matchedPeriod = matchPeriodPreset(periods, from, to);
  const [customRange, setCustomRange] = useState(false);
  const period = customRange ? "custom" : matchedPeriod;

  function handlePeriodChange(value: string) {
    if (value === "custom") {
      setCustomRange(true);
      return;
    }
    setCustomRange(false);
    const preset = periods.find((item) => item.key === value);
    navigate({
      from: preset ? (parseDateOnly(preset.from) ?? undefined) : undefined,
      to: preset ? (parseDateOnly(preset.to) ?? undefined) : undefined,
    });
  }

  function handleTypeChange(value: string) {
    const type = value === "INCOME" || value === "EXPENSE" ? value : undefined;
    const selected = categories.find((category) => category.id === current.category);
    // Drop a category filter that no longer matches the chosen type.
    const keepCategory = !type || !selected || selected.type === type;
    navigate({ type, ...(keepCategory ? {} : { category: undefined }) });
  }

  function clearFilters() {
    clearTimeout(debounceRef.current);
    setQuery("");
    setPushedQuery("");
    setCustomRange(false);
    navigate({
      q: undefined,
      type: undefined,
      category: undefined,
      from: undefined,
      to: undefined,
    });
  }

  const visibleCategories = current.type
    ? categories.filter((category) => category.type === current.type)
    : categories;
  const expenseCategories = visibleCategories.filter((category) => category.type === "EXPENSE");
  const incomeCategories = visibleCategories.filter((category) => category.type === "INCOME");

  return (
    <div className="space-y-3" role="search" aria-label="Filter transactions">
      <div className="flex flex-col gap-3 xl:flex-row">
        <div className="relative xl:flex-1">
          <Label htmlFor="tx-search" className="sr-only">
            Search transactions
          </Label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="tx-search"
            type="search"
            placeholder="Search description, notes or category"
            value={query}
            onChange={handleSearchChange}
            className="pl-9"
            maxLength={100}
          />
          {isPending ? (
            <LoaderCircle
              aria-label="Updating results"
              className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
            />
          ) : null}
        </div>

        <div className="flex flex-wrap gap-3 xl:flex-none xl:flex-nowrap">
          <div className="min-w-36 flex-1 xl:w-36 xl:flex-none">
            <Label htmlFor="tx-filter-type" className="sr-only">
              Type
            </Label>
            <Select
              id="tx-filter-type"
              value={current.type ?? ""}
              onChange={(event) => handleTypeChange(event.target.value)}
            >
              <option value="">All types</option>
              <option value="EXPENSE">Expenses</option>
              <option value="INCOME">Income</option>
            </Select>
          </div>

          <div className="min-w-44 flex-1 xl:w-48 xl:flex-none">
            <Label htmlFor="tx-filter-category" className="sr-only">
              Category
            </Label>
            <Select
              id="tx-filter-category"
              value={current.category ?? ""}
              onChange={(event) => navigate({ category: event.target.value || undefined })}
            >
              <option value="">All categories</option>
              {expenseCategories.length > 0 ? (
                <optgroup label="Expenses">
                  {expenseCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {incomeCategories.length > 0 ? (
                <optgroup label="Income">
                  {incomeCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </Select>
          </div>

          <div className="min-w-40 flex-1 xl:w-44 xl:flex-none">
            <Label htmlFor="tx-filter-period" className="sr-only">
              Period
            </Label>
            <Select
              id="tx-filter-period"
              value={period}
              onChange={(event) => handlePeriodChange(event.target.value)}
            >
              <option value="all">All time</option>
              {periods.map((preset) => (
                <option key={preset.key} value={preset.key}>
                  {preset.label}
                </option>
              ))}
              <option value="custom">Custom range…</option>
            </Select>
          </div>

          {hasActiveFilters(current) ? (
            <Button variant="ghost" onClick={clearFilters} className="flex-none">
              <FilterX />
              Clear
            </Button>
          ) : null}
        </div>
      </div>

      {period === "custom" ? (
        <div className="flex flex-wrap items-end gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="tx-filter-from">From</Label>
            <Input
              id="tx-filter-from"
              type="date"
              value={from ?? ""}
              max={to}
              onChange={(event) =>
                navigate({ from: parseDateOnly(event.target.value) ?? undefined })
              }
              className="w-44"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="tx-filter-to">To</Label>
            <Input
              id="tx-filter-to"
              type="date"
              value={to ?? ""}
              min={from}
              onChange={(event) => navigate({ to: parseDateOnly(event.target.value) ?? undefined })}
              className="w-44"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
