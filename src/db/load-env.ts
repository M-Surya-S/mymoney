// Memuat .env.local dkk. dengan aturan yang sama seperti Next.js.
// Dipakai oleh script di luar Next.js (drizzle-kit, seed).
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
