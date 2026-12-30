/**
 * GYMLIFE Supabase Client Bootstrapper
 * Fetches public SUPABASE_URL + SUPABASE_ANON_KEY from GET /api/config
 * (never embeds secret keys in frontend source code).
 */
(function () {
  let client = null;
  let configured = false;
  let supabaseUrl = "";
  let supabaseAnonKey = "";
  let initPromise = null;

  function init() {
    if (initPromise) return initPromise;

    initPromise = (async () => {
      try {
        const res = await fetch("/api/config", { cache: "no-store" });
        if (!res.ok) return null;
        const cfg = await res.json();

        if (!cfg || !cfg.configured || !cfg.supabaseUrl || !cfg.supabaseAnonKey) {
          configured = false;
          window.dispatchEvent(new CustomEvent("supabaseStatusChanged", { detail: { configured: false } }));
          return null;
        }

        supabaseUrl = cfg.supabaseUrl;
        supabaseAnonKey = cfg.supabaseAnonKey;

        if (window.supabase && typeof window.supabase.createClient === "function") {
          client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
            auth: {
              persistSession: true,
              autoRefreshToken: true,
              detectSessionInUrl: true
            }
          });
          configured = true;
          window.supabaseClient = client;
          window.dispatchEvent(new CustomEvent("supabaseStatusChanged", { detail: { configured: true } }));
          return client;
        }
      } catch (err) {
        console.warn("Supabase config check failed (falling back to local mode):", err);
      }
      configured = false;
      window.dispatchEvent(new CustomEvent("supabaseStatusChanged", { detail: { configured: false } }));
      return null;
    })();

    return initPromise;
  }

  window.gymlifeSupabase = {
    ready: () => init(),
    getClient: () => client,
    isConfigured: () => configured,
    getConfig: () => ({ supabaseUrl, supabaseAnonKey })
  };

  init();
})();
