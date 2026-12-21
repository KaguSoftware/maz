import createNextIntlPlugin from 'next-intl/plugin';
import type { NextConfig } from "next";

const withNextIntl = createNextIntlPlugin();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!supabaseUrl) throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set (see .env.local).");

const nextConfig: NextConfig = {
  // The contact form is a Server Function: keep submitted messages out of the dev log.
  logging: { serverFunctions: false },
  images: {
    // Every site image lives in the public `media` bucket in Supabase Storage.
    remotePatterns: [new URL(`${supabaseUrl}/storage/v1/object/public/media/**`)],
  },
  experimental: {
    // Admin uploads go straight from the browser to Storage; this only covers form posts.
    serverActions: { bodySizeLimit: "2mb" },
    // Client router cache: an admin page visited in the last 60 s opens instantly (back and
    // forth between pages). Any save (updateTag) clears it, so edits never show stale.
    staleTimes: { dynamic: 60 },
  },
};

export default withNextIntl(nextConfig);
