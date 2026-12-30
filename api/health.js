/**
 * Vercel Serverless Function — GET /api/health
 */
module.exports = (req, res) => {
  const url = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const key = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  const configured = Boolean(
    url && key && !url.includes("YOUR_PROJECT_ID") && !key.includes("YOUR_SUPABASE_ANON")
  );

  res.status(200).json({
    ok: true,
    service: "GYMLIFE Backend (Vercel)",
    supabaseConfigured: configured,
    timestamp: new Date().toISOString()
  });
};
