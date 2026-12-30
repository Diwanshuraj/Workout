/**
 * Vercel Serverless Function — POST /api/newsletter
 * Saves email subscribers into Supabase public.newsletter_subscribers.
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

  const email = String(body.email || "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return res.status(400).json({ ok: false, error: "Please enter a valid email address." });
  }

  if (!supabaseUrl || !apiKey) {
    return res.status(503).json({
      ok: false,
      error: "Supabase environment variables are not configured on Vercel yet."
    });
  }

  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/newsletter_subscribers`, {
      method: "POST",
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify({ email })
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      if (response.status === 409 || errText.includes("23505")) {
        return res.status(200).json({
          ok: true,
          mode: "supabase",
          message: "You are already subscribed!"
        });
      }
      return res.status(500).json({ ok: false, error: errText || `Supabase HTTP ${response.status}` });
    }

    return res.status(201).json({
      ok: true,
      mode: "supabase",
      message: "Subscribed successfully!"
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || "Failed to subscribe." });
  }
};
