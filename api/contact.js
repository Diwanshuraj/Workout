/**
 * Vercel Serverless Function — POST /api/contact
 * Validates and saves contact / support inquiries into Supabase public.contact_messages.
 */
module.exports = async (req, res) => {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const apiKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";

  let body = req.body || {};
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ ok: false, error: "Invalid JSON body" });
    }
  }

  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const phoneOrWebsite = String(body.phoneOrWebsite || body.website || "").trim();
  const message = String(body.message || "").trim();

  if (!name || !email || !email.includes("@") || !message) {
    return res.status(400).json({ ok: false, error: "Name, valid email, and message are required." });
  }

  if (!supabaseUrl || !apiKey) {
    return res.status(503).json({
      ok: false,
      error: "Supabase environment variables are not configured on Vercel yet."
    });
  }

  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/contact_messages`, {
      method: "POST",
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify({
        name,
        email,
        phone_or_website: phoneOrWebsite,
        message
      })
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      return res.status(500).json({ ok: false, error: errText || `Supabase HTTP ${response.status}` });
    }

    return res.status(201).json({
      ok: true,
      mode: "supabase",
      message: "Message saved to Supabase database!"
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || "Failed to save message." });
  }
};
