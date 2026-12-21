import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoginForm } from "@/components/auth/login-form";
import { type FormState } from "@/lib/form-state";

const loginAction = vi.fn<(state: FormState, data: FormData) => Promise<FormState>>();
const demoLoginAction = vi.fn<(state: FormState) => Promise<FormState>>();

vi.mock("@/server/actions/auth.actions", () => ({
  loginAction: (state: FormState, data: FormData) => loginAction(state, data),
  demoLoginAction: (state: FormState) => demoLoginAction(state),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe("LoginForm", () => {
  beforeEach(() => {
    loginAction.mockReset();
    demoLoginAction.mockReset();
  });

  it("submits the credentials and the redirect target", async () => {
    loginAction.mockResolvedValue({ status: "idle" });
    const user = userEvent.setup();
    render(<LoginForm next="/budgets" />);

    await user.type(screen.getByLabelText("Email"), "jamie@example.com");
    await user.type(screen.getByLabelText("Password"), "s3cure-pass");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(loginAction).toHaveBeenCalledTimes(1);
    const formData = loginAction.mock.calls[0]![1];
    expect(Object.fromEntries(formData)).toEqual({
      email: "jamie@example.com",
      password: "s3cure-pass",
      next: "/budgets",
    });
  });

  it("shows field errors returned by the server and keeps the email", async () => {
    loginAction.mockResolvedValue({
      status: "error",
      fieldErrors: { email: ["Enter a valid email address."] },
      values: { email: "jamie@" },
    });
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByLabelText("Email"), "jamie@");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    const email = await screen.findByLabelText("Email");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAccessibleDescription("Enter a valid email address.");
    expect(email).toHaveValue("jamie@");
  });

  it("shows a form-level error for wrong credentials", async () => {
    loginAction.mockResolvedValue({ status: "error", message: "Incorrect email or password." });
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByLabelText("Email"), "jamie@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong-pass1");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect email or password.");
  });

  it("toggles password visibility", async () => {
    const user = userEvent.setup();
    render(<LoginForm />);
    const password = screen.getByLabelText("Password");

    expect(password).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");
  });

  it("offers the demo account", async () => {
    demoLoginAction.mockResolvedValue({ status: "idle" });
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.click(screen.getByRole("button", { name: /explore with the demo account/i }));
    expect(demoLoginAction).toHaveBeenCalledTimes(1);
  });
});
