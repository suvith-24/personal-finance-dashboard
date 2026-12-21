"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { Select } from "@/components/ui/select";
import { buildTransactionsQuery } from "@/lib/transactions-query";
import { PAGE_SIZES, type TransactionFilters } from "@/lib/validations/transaction";

export function PageSizeSelect({ filters }: { filters: TransactionFilters }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  return (
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      Rows per page
      <Select
        value={String(filters.pageSize)}
        disabled={isPending}
        onChange={(event) =>
          startTransition(() =>
            router.push(
              `${pathname}${buildTransactionsQuery(filters, { pageSize: Number(event.target.value) })}`,
              { scroll: false },
            ),
          )
        }
        className="h-8 w-20"
      >
        {PAGE_SIZES.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </Select>
    </label>
  );
}
