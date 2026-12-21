import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";
import { FormField, describedBy } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";

describe("Button", () => {
  it("renders a button with the default variant", () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toHaveClass("bg-primary");
  });

  it("applies variant and size classes", () => {
    render(
      <Button variant="destructive" size="sm">
        Delete
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Delete" });
    expect(button).toHaveClass("bg-destructive", "h-8");
  });

  it("renders its child element when asChild is set", () => {
    render(
      <Button asChild>
        <a href="/register">Get started</a>
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Get started" });
    expect(link).toHaveAttribute("href", "/register");
    expect(link).toHaveClass("bg-primary");
  });
});

describe("Progress", () => {
  it("exposes its value to assistive technology", () => {
    render(<Progress value={42.4} label="Groceries budget" />);
    const bar = screen.getByRole("progressbar", { name: "Groceries budget" });
    expect(bar).toHaveAttribute("aria-valuenow", "42");
  });

  it("clamps the visual width but announces the real value when over 100%", () => {
    render(<Progress value={135} label="Dining budget" tone="destructive" />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "135");
    const indicator = screen.getByTestId("progress-indicator");
    expect(indicator).toHaveStyle({ width: "100%" });
    expect(indicator).toHaveClass("bg-destructive");
  });

  it("treats non-finite values as zero", () => {
    render(<Progress value={Number.NaN} />);
    expect(screen.getByTestId("progress-indicator")).toHaveStyle({ width: "0%" });
  });
});

describe("FormField", () => {
  it("associates the label with its control", () => {
    render(
      <FormField id="email" label="Email">
        <Input id="email" />
      </FormField>,
    );
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });

  it("shows the error as an alert linked to the control", () => {
    const error = "Enter a valid email address";
    render(
      <FormField id="email" label="Email" error={error} description="We never share it">
        <Input id="email" aria-invalid aria-describedby={describedBy("email", error)} />
      </FormField>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(error);
    expect(screen.queryByText("We never share it")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription(error);
  });
});

describe("describedBy", () => {
  it("prefers the error id, then the description id", () => {
    expect(describedBy("amount", "Required", "Hint")).toBe("amount-error");
    expect(describedBy("amount", undefined, "Hint")).toBe("amount-description");
    expect(describedBy("amount")).toBeUndefined();
  });
});
