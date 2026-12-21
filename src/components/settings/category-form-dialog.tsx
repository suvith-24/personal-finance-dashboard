"use client";

import { Check } from "lucide-react";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { categoryIcons } from "@/components/categories/category-icon";
import {
  categoryChipClass,
  categoryColorLabel,
  categorySwatchClass,
} from "@/components/categories/category-styles";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldError, FormField, describedBy } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SubmitButton } from "@/components/ui/submit-button";
import { CATEGORY_ICONS, type CategoryIcon } from "@/config/categories";
import { CATEGORY_COLORS, type CategoryColor } from "@/config/category-palette";
import {
  clearFieldError,
  fieldNameFromEvent,
  initialFormState,
  validationErrorState,
  type FormState,
} from "@/lib/form-state";
import { cn } from "@/lib/utils";
import {
  createCategorySchema,
  updateCategorySchema,
  type CategoryField,
} from "@/lib/validations/category";
import { type TransactionTypeValue } from "@/lib/validations/transaction";
import { createCategoryAction, updateCategoryAction } from "@/server/actions/category.actions";
import { type CategoryOption } from "@/types/finance";

type CategoryFormDialogProps = {
  category?: CategoryOption;
  /** Preselected type when creating. */
  defaultType?: TransactionTypeValue;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactNode;
};

export function CategoryFormDialog({
  category,
  defaultType = "EXPENSE",
  open,
  onOpenChange,
  trigger,
}: CategoryFormDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{category ? "Edit category" : "New category"}</DialogTitle>
          <DialogDescription>
            {category
              ? "Rename the category or change how it looks. Its type can't change."
              : "Group related transactions so you can budget and report on them."}
          </DialogDescription>
        </DialogHeader>
        <CategoryForm category={category} defaultType={defaultType} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

const TYPE_OPTIONS = [
  { value: "EXPENSE", label: "Expense" },
  { value: "INCOME", label: "Income" },
] as const;

function CategoryForm({
  category,
  defaultType,
  onDone,
}: {
  category?: CategoryOption;
  defaultType: TransactionTypeValue;
  onDone: () => void;
}) {
  const [type, setType] = useState<TransactionTypeValue>(category?.type ?? defaultType);
  const [color, setColor] = useState<CategoryColor>(category?.color ?? "blue");
  const [icon, setIcon] = useState<CategoryIcon>(category?.icon ?? "circle-ellipsis");
  const [state, setState] = useState<FormState<CategoryField>>(initialFormState);
  const [pending, startTransition] = useTransition();
  const fieldError = (field: CategoryField) => state.fieldErrors?.[field]?.[0];

  function handleFieldChange(event: FormEvent<HTMLFormElement>) {
    const field = fieldNameFromEvent(event);
    if (field) setState((previous) => clearFieldError(previous, field));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const schema = category ? updateCategorySchema : createCategorySchema;
    const parsed = schema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      setState({ ...validationErrorState(parsed.error), message: undefined });
      return;
    }
    startTransition(async () => {
      const result = category
        ? await updateCategoryAction(category.id, formData)
        : await createCategoryAction(formData);
      if (result.status === "success") {
        toast.success(result.message);
        onDone();
      } else {
        setState(result);
      }
    });
  }

  const PreviewIcon = categoryIcons[icon];

  return (
    <form noValidate onSubmit={handleSubmit} onChange={handleFieldChange} className="grid gap-5">
      {state.message ? <Alert variant="error">{state.message}</Alert> : null}

      {category ? (
        <input type="hidden" name="type" value={category.type} />
      ) : (
        <SegmentedControl
          name="type"
          label="Category type"
          options={TYPE_OPTIONS}
          value={type}
          onValueChange={setType}
          disabled={pending}
        />
      )}

      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={cn(
            "mt-6 flex size-9 shrink-0 items-center justify-center rounded-lg",
            categoryChipClass[color],
          )}
        >
          <PreviewIcon className="size-4" />
        </span>
        <FormField id="category-name" label="Name" error={fieldError("name")} className="flex-1">
          <Input
            id="category-name"
            name="name"
            maxLength={40}
            placeholder="e.g. Pets"
            defaultValue={category?.name ?? ""}
            aria-invalid={Boolean(fieldError("name"))}
            aria-describedby={describedBy("category-name", fieldError("name"))}
            autoFocus
            required
          />
        </FormField>
      </div>

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Color</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_COLORS.map((value) => (
            <label
              key={value}
              title={categoryColorLabel[value]}
              className="relative cursor-pointer rounded-full has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-background"
            >
              <input
                type="radio"
                name="color"
                value={value}
                checked={color === value}
                onChange={() => setColor(value)}
                className="sr-only"
                aria-label={categoryColorLabel[value]}
              />
              <span
                className={cn(
                  "flex size-8 items-center justify-center rounded-full text-white ring-offset-2 ring-offset-background transition-shadow",
                  categorySwatchClass[value],
                  color === value && "ring-2 ring-foreground",
                )}
              >
                {color === value ? <Check className="size-4" aria-hidden="true" /> : null}
              </span>
            </label>
          ))}
        </div>
        <FieldError message={fieldError("color")} />
      </fieldset>

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Icon</legend>
        <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-11">
          {CATEGORY_ICONS.map((value) => {
            const Icon = categoryIcons[value];
            const label = value.replaceAll("-", " ");
            return (
              <label
                key={value}
                title={label}
                className={cn(
                  "flex aspect-square cursor-pointer items-center justify-center rounded-md border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring",
                  icon === value && "border-primary bg-primary/10 text-primary hover:bg-primary/10",
                )}
              >
                <input
                  type="radio"
                  name="icon"
                  value={value}
                  checked={icon === value}
                  onChange={() => setIcon(value)}
                  className="sr-only"
                  aria-label={label}
                />
                <Icon className="size-4" aria-hidden="true" />
              </label>
            );
          })}
        </div>
        <FieldError message={fieldError("icon")} />
      </fieldset>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <SubmitButton pending={pending} pendingText="Saving…">
          {category ? "Save changes" : "Create category"}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
