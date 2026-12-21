"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

type SegmentedOption<TValue extends string> = { value: TValue; label: string };

type SegmentedControlProps<TValue extends string> = {
  name: string;
  label: string;
  options: readonly SegmentedOption<TValue>[];
  value: TValue;
  onValueChange: (value: TValue) => void;
  disabled?: boolean;
  className?: string;
};

/**
 * A pill-style single choice built on native radio inputs, so it supports
 * arrow-key navigation, form submission and screen readers out of the box.
 */
export function SegmentedControl<TValue extends string>({
  name,
  label,
  options,
  value,
  onValueChange,
  disabled,
  className,
}: SegmentedControlProps<TValue>) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-muted p-1", className)}
    >
      {options.map((option) => {
        const optionId = `${id}-${option.value}`;
        const checked = option.value === value;
        return (
          <label
            key={option.value}
            htmlFor={optionId}
            className={cn(
              "flex cursor-pointer items-center justify-center rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring",
              checked && "bg-card text-foreground shadow-sm",
              disabled && "cursor-not-allowed opacity-50",
            )}
          >
            <input
              id={optionId}
              type="radio"
              name={name}
              value={option.value}
              checked={checked}
              disabled={disabled}
              onChange={() => onValueChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        );
      })}
    </div>
  );
}
