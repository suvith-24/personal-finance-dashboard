import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { getPageRange, getPaginationItems } from "@/lib/pagination";
import { TRANSACTIONS_PATH, buildTransactionsQuery } from "@/lib/transactions-query";
import { cn } from "@/lib/utils";
import { type TransactionFilters } from "@/lib/validations/transaction";
import { PageSizeSelect } from "./page-size-select";

type TransactionsPaginationProps = {
  filters: TransactionFilters;
  page: number;
  pageCount: number;
  totalCount: number;
};

export function TransactionsPagination({
  filters,
  page,
  pageCount,
  totalCount,
}: TransactionsPaginationProps) {
  const { from, to } = getPageRange(page, filters.pageSize, totalCount);
  const hrefFor = (target: number) =>
    `${TRANSACTIONS_PATH}${buildTransactionsQuery(filters, { page: target })}`;
  const pageLink = (disabled: boolean) =>
    cn(
      buttonVariants({ variant: "outline", size: "icon-sm" }),
      disabled && "pointer-events-none opacity-50",
    );

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        Showing <span className="font-medium text-foreground tabular-nums">{from}</span>–
        <span className="font-medium text-foreground tabular-nums">{to}</span> of{" "}
        <span className="font-medium text-foreground tabular-nums">{totalCount}</span>
      </p>

      <div className="flex flex-wrap items-center gap-4">
        <PageSizeSelect filters={filters} />
        {pageCount > 1 ? (
          <nav aria-label="Pagination" className="flex items-center gap-1">
            <Link
              href={hrefFor(page - 1)}
              scroll={false}
              aria-label="Previous page"
              aria-disabled={page <= 1}
              tabIndex={page <= 1 ? -1 : undefined}
              className={pageLink(page <= 1)}
            >
              <ChevronLeft />
            </Link>
            {getPaginationItems(page, pageCount).map((item, index) =>
              item === "ellipsis" ? (
                <span
                  key={`ellipsis-${index}`}
                  className="hidden w-8 text-center text-sm text-muted-foreground sm:inline"
                >
                  …
                </span>
              ) : (
                <Link
                  key={item}
                  href={hrefFor(item)}
                  scroll={false}
                  aria-label={`Page ${item}`}
                  aria-current={item === page ? "page" : undefined}
                  className={cn(
                    buttonVariants({
                      variant: item === page ? "default" : "ghost",
                      size: "icon-sm",
                    }),
                    "hidden tabular-nums sm:inline-flex",
                  )}
                >
                  {item}
                </Link>
              ),
            )}
            <span className="px-2 text-sm text-muted-foreground tabular-nums sm:hidden">
              {page} / {pageCount}
            </span>
            <Link
              href={hrefFor(page + 1)}
              scroll={false}
              aria-label="Next page"
              aria-disabled={page >= pageCount}
              tabIndex={page >= pageCount ? -1 : undefined}
              className={pageLink(page >= pageCount)}
            >
              <ChevronRight />
            </Link>
          </nav>
        ) : null}
      </div>
    </div>
  );
}
