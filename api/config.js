/**
 * Vercel Serverless Function — GET /api/config
 * Safely serves only public SUPABASE_URL & publishable/anon key (never SERVICE_ROLE_KEY).
 */
module.exports = (req, res) => {
  const url = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const key = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  const configured = Boolean(
    url && key && !url.includes("YOUR_PROJECT_ID") && !key.includes("YOUR_SUPABASE_ANON")
  );

  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    configured,
    supabaseUrl: configured ? url : "",
    supabaseAnonKey: configured ? key : ""
  });
};
