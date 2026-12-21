/**
 * Domain errors thrown by the service layer. Server Actions and Route Handlers
 * translate them into user-facing messages; anything else is treated as an
 * unexpected failure and logged without leaking details to the client.
 *
 * `field` optionally names the form field the error belongs to, so a form can
 * show the message next to that input instead of at the top.
 */
export class AppError extends Error {
  constructor(
    message: string,
    readonly code: "NOT_FOUND" | "CONFLICT" | "VALIDATION" | "UNAUTHORIZED" | "RATE_LIMITED",
    readonly field?: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends AppError {
  constructor(message = "The requested item could not be found.", field?: string) {
    super(message, "NOT_FOUND", field);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, field?: string) {
    super(message, "CONFLICT", field);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, field?: string) {
    super(message, "VALIDATION", field);
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Too many attempts. Please wait a moment and try again.") {
    super(message, "RATE_LIMITED");
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
