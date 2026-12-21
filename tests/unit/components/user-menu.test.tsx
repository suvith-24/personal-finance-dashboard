import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { UserMenu } from "@/components/layout/user-menu";

const logoutAction = vi.fn(async () => {});

vi.mock("@/server/actions/auth.actions", () => ({
  logoutAction: () => logoutAction(),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe("UserMenu", () => {
  const user = { name: "Alex Morgan", email: "alex@example.com" };

  it("shows the user's initials and details", async () => {
    const actor = userEvent.setup();
    render(<UserMenu user={user} />);

    const trigger = screen.getByRole("button", { name: "Account menu for Alex Morgan" });
    expect(trigger).toHaveTextContent("AM");

    await actor.click(trigger);
    expect(await screen.findByText("alex@example.com")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Settings" })).toHaveAttribute("href", "/settings");
  });

  // Regression: a <form> nested in the menu was unmounted before it could submit.
  it("signs out when 'Sign out' is selected", async () => {
    const actor = userEvent.setup();
    render(<UserMenu user={user} />);

    await actor.click(screen.getByRole("button", { name: /account menu/i }));
    await actor.click(await screen.findByRole("menuitem", { name: "Sign out" }));

    expect(logoutAction).toHaveBeenCalledTimes(1);
  });
});
