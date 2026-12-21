# Screenshots

The main [README](../../README.md#screenshots) shows these images. They were taken from a
production build (`npm run build && npm start`) signed in to the seeded demo account, so the
Next.js development badge does not appear.

| File                   | What it shows                                               | Viewport         |
| ---------------------- | ----------------------------------------------------------- | ---------------- |
| `dashboard-light.png`  | `/dashboard` for the current month, light theme             | 1440 × 900 at 1x |
| `dashboard-dark.png`   | The same view in the dark theme                             | 1440 × 900 at 1x |
| `transactions.png`     | `/transactions` filtered to this month's expenses           | 1440 × 900 at 1x |
| `budgets.png`          | `/budgets` with over-budget, near-limit and on-track states | 1440 × 900 at 1x |
| `reports.png`          | `/reports` for the current month                            | 1440 × 900 at 1x |
| `mobile-dashboard.png` | `/dashboard` on a phone                                     | 375 × 812 at 2x  |

To update them:

1. Run `npm run db:seed` so the demo data is current, then `npm run build && npm start`.
2. Sign in with **Explore with the demo account** on the sign-in page.
3. Capture each page at the viewport above (browser developer tools can set the size and
   pixel ratio) and save it as PNG under the same file name.
