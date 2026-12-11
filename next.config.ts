import type { NextConfig } from "next";

// Choix : modèle de cache « classique » (sans cacheComponents) pour la V1.
// Plus simple à maintenir et à reprendre ; migration possible plus tard.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: { formats: ["image/avif", "image/webp"] },
  poweredByHeader: false,
};

export default nextConfig;
