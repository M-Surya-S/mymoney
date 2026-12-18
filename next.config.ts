import type { NextConfig } from "next";

// Host tambahan yang boleh memanggil Server Action, dipisah koma, misalnya
// "mymoney.domainmu.com". Dipakai saat aplikasi berada di balik proxy
// (nginx + Cloudflare Tunnel) yang bisa membuat header Origin berbeda dari Host. Dibaca saat
// `next build`, jadi isi di .env.local sebelum build. Lihat docs/DEPLOY.md.
const allowedOrigins = (process.env.SERVER_ACTIONS_ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((host) => host.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  ...(allowedOrigins.length > 0 && { experimental: { serverActions: { allowedOrigins } } }),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
