import "dotenv/config";
import path from "node:path";
import { defineConfig } from "prisma/config";

// Prisma does not load `.env` automatically when a config file is present,
// so `dotenv/config` above makes DATABASE_URL available to the CLI.
export default defineConfig({
  schema: path.join("prisma", "schema.prisma"),
  migrations: {
    path: path.join("prisma", "migrations"),
    seed: "tsx prisma/seed.ts",
  },
});
