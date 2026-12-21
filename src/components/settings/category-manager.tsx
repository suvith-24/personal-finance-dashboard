"use client";

import { Ellipsis, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { CategoryChip } from "@/components/categories/category-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { type TransactionTypeValue } from "@/lib/validations/transaction";
import { type CategoryWithUsage } from "@/types/finance";
import { CategoryFormDialog } from "./category-form-dialog";
import { DeleteCategoryDialog } from "./delete-category-dialog";

const SECTIONS: { type: TransactionTypeValue; title: string }[] = [
  { type: "EXPENSE", title: "Expense categories" },
  { type: "INCOME", title: "Income categories" },
];

export function CategoryManager({ categories }: { categories: CategoryWithUsage[] }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {SECTIONS.map((section) => {
        const items = categories.filter((category) => category.type === section.type);
        return (
          <section key={section.type} aria-labelledby={`categories-${section.type}`}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 id={`categories-${section.type}`} className="text-sm font-medium">
                {section.title}{" "}
                <span className="text-muted-foreground tabular-nums">({items.length})</span>
              </h3>
              <CategoryFormDialog
                defaultType={section.type}
                trigger={
                  <Button variant="outline" size="sm">
                    <Plus />
                    Add
                  </Button>
                }
              />
            </div>
            {items.length === 0 ? (
              <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                No {section.type === "INCOME" ? "income" : "expense"} categories yet.
              </p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {items.map((category) => (
                  <CategoryRow key={category.id} category={category} categories={categories} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

function CategoryRow({
  category,
  categories,
}: {
  category: CategoryWithUsage;
  categories: CategoryWithUsage[];
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const count = category.transactionCount;

  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      <CategoryChip color={category.color} icon={category.icon} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{category.name}</p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {count} {count === 1 ? "transaction" : "transactions"}
        </p>
      </div>
      {category.hasBudget ? <Badge variant="secondary">Budgeted</Badge> : null}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${category.name}`}>
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem onSelect={() => setEditOpen(true)}>
            <Pencil />
            Edit
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CategoryFormDialog category={category} open={editOpen} onOpenChange={setEditOpen} />
      {deleteOpen ? (
        <DeleteCategoryDialog
          category={category}
          categories={categories}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
        />
      ) : null}
    </li>
  );
}
