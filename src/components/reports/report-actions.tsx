"use client";

import { ChevronDown, Download, FileSpreadsheet, Printer, Table2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type ReportActionsProps = {
  /** CSV of the month's report (totals and categories). */
  reportHref: string;
  /** CSV of every transaction in the month. */
  transactionsHref: string;
};

export function ReportActions({ reportHref, transactionsHref }: ReportActionsProps) {
  return (
    <div className="flex items-center gap-2 print:hidden">
      <Button variant="outline" onClick={() => window.print()}>
        <Printer />
        Print
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button>
            <Download />
            Export CSV
            <ChevronDown className="opacity-70" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel>Download as CSV</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <a href={reportHref} download>
              <FileSpreadsheet />
              <span className="grid">
                <span>Monthly report</span>
                <span className="text-xs text-muted-foreground">Totals and every category</span>
              </span>
            </a>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <a href={transactionsHref} download>
              <Table2 />
              <span className="grid">
                <span>Transactions</span>
                <span className="text-xs text-muted-foreground">Every transaction this month</span>
              </span>
            </a>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
