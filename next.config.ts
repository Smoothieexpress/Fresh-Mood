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
  images: {
    formats: ["image/avif", "image/webp"],
    // Photos produits stockées sur Supabase Storage (bucket public)
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" }],
  },
  poweredByHeader: false,
};

export default nextConfig;
