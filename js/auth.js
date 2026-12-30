/**
 * GYMLIFE Authentication Layer
 * - Uses REAL Supabase Auth (email/password, OAuth, password reset, session persistence)
 *   whenever .env is configured with SUPABASE_URL & SUPABASE_ANON_KEY.
 * - Gracefully falls back to localStorage demo mode if Supabase is not configured yet.
 */
(function () {
  const USERS_KEY = "gymlife_auth_users";
  const SESSION_KEY = "gymlife_current_user";
  let currentSessionUser = null;

  function getLocalUsers() {
    try {
      return JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
    } catch {
      return [];
    }
  }

  function saveLocalUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  async function fetchUserRole(sb, userId) {
    try {
      const { data, error } = await sb
        .from("profiles")
        .select("role, full_name, goal")
        .eq("id", userId)
        .maybeSingle();
      if (!error && data) {
        return { role: data.role || "customer", fullName: data.full_name, goal: data.goal };
      }
      const rpcRes = await sb.rpc("get_my_role");
      return { role: rpcRes && rpcRes.data ? rpcRes.data : "customer" };
    } catch {
      return { role: "customer" };
    }
  }

  function mapSupabaseUser(sbUser, role = "customer", fullNameOverride = null, goalOverride = null) {
    if (!sbUser) return null;
    const meta = sbUser.user_metadata || {};
    return {
      id: sbUser.id,
      email: sbUser.email || "",
      name: fullNameOverride || meta.full_name || meta.name || (sbUser.email || "Athlete").split("@")[0],
      goal: goalOverride || meta.goal || "Muscle Gain",
      role: role === "admin" ? "admin" : "customer",
      provider: "supabase"
    };
  }

  function getCurrentUser() {
    if (currentSessionUser) return currentSessionUser;
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    } catch {
      return null;
    }
  }

  function setCurrentUser(user) {
    currentSessionUser = user;
    if (user) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
    syncHeaderAuthUI();
    window.dispatchEvent(new CustomEvent("authChanged", { detail: { user } }));
  }

  async function initAuthListener() {
    if (!window.gymlifeSupabase) {
      syncHeaderAuthUI();
      return;
    }
    const sb = await window.gymlifeSupabase.ready();
    if (!sb) {
      syncHeaderAuthUI();
      return;
    }

    try {
      const { data } = await sb.auth.getSession();
      if (data && data.session && data.session.user) {
        const info = await fetchUserRole(sb, data.session.user.id);
        const mapped = mapSupabaseUser(data.session.user, info.role, info.fullName, info.goal);
        setCurrentUser(mapped);
        if (window.appState && typeof window.appState.syncFromSupabase === "function") {
          window.appState.syncFromSupabase(mapped.id);
        }
      } else if (getCurrentUser() && getCurrentUser().provider === "supabase") {
        setCurrentUser(null);
      }

      sb.auth.onAuthStateChange(async (_event, session) => {
        if (session && session.user) {
          const info = await fetchUserRole(sb, session.user.id);
          const mapped = mapSupabaseUser(session.user, info.role, info.fullName, info.goal);
          setCurrentUser(mapped);
          if (window.appState && typeof window.appState.syncFromSupabase === "function") {
            window.appState.syncFromSupabase(mapped.id);
          }
        } else if (getCurrentUser() && getCurrentUser().provider === "supabase") {
          setCurrentUser(null);
        }
      });
    } catch (err) {
      console.warn("Supabase auth session check warning:", err);
    }
  }

  async function registerUser({ name, email, password, goal }) {
    const cleanEmail = (email || "").trim().toLowerCase();
    const cleanName = (name || "").trim();
    if (!cleanName || !cleanEmail || !password || password.length < 6) {
      return { ok: false, message: "Please enter a name, valid email, and password (6+ characters)." };
    }

    const sb = window.gymlifeSupabase ? await window.gymlifeSupabase.ready() : null;
    if (sb) {
      const { data, error } = await sb.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: cleanName,
            goal: goal || "Muscle Gain"
          }
        }
      });
      if (error) {
        return { ok: false, message: error.message || "Could not create account." };
      }
      if (data && data.session && data.user) {
        const mapped = mapSupabaseUser(data.user);
        setCurrentUser(mapped);
        return { ok: true, user: mapped, needsConfirmation: false };
      }
      return {
        ok: true,
        needsConfirmation: true,
        message: "Account created! Check your email to confirm your address before signing in."
      };
    }

    // Local demo fallback
    const users = getLocalUsers();
    if (users.some((u) => u.email === cleanEmail)) {
      return { ok: false, message: "An account with this email already exists. Please Sign In." };
    }
    const newUser = {
      id: "usr_" + Date.now(),
      name: cleanName,
      email: cleanEmail,
      passwordHash: btoa(unescape(encodeURIComponent(password))),
      goal: goal || "Muscle Gain",
      createdAt: new Date().toISOString()
    };
    users.push(newUser);
    saveLocalUsers(users);
    const sessionUser = {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      goal: newUser.goal,
      provider: "local"
    };
    setCurrentUser(sessionUser);
    return { ok: true, user: sessionUser };
  }

  async function loginUser({ email, password }) {
    const cleanEmail = (email || "").trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { ok: false, message: "Please enter both email and password." };
    }

    const sb = window.gymlifeSupabase ? await window.gymlifeSupabase.ready() : null;
    if (sb) {
      const { data, error } = await sb.auth.signInWithPassword({
        email: cleanEmail,
        password
      });
      if (error) {
        return { ok: false, message: error.message || "Invalid email or password." };
      }
      const info = await fetchUserRole(sb, data.user.id);
      const mapped = mapSupabaseUser(data.user, info.role, info.fullName, info.goal);
      setCurrentUser(mapped);
      return { ok: true, user: mapped };
    }

    // Local demo fallback
    const users = getLocalUsers();
    const hash = btoa(unescape(encodeURIComponent(password)));
    const found = users.find((u) => u.email === cleanEmail && u.passwordHash === hash);
    if (!found) {
      return { ok: false, message: "Invalid email or password. Try signing up or use Demo Login." };
    }
    const sessionUser = {
      id: found.id,
      name: found.name,
      email: found.email,
      goal: found.goal,
      provider: "local"
    };
    setCurrentUser(sessionUser);
    return { ok: true, user: sessionUser };
  }

  async function loginWithOAuth(provider) {
    const sb = window.gymlifeSupabase ? await window.gymlifeSupabase.ready() : null;
    if (sb) {
      const oauthProvider = provider.toLowerCase();
      // Pre-check whether provider is enabled in Supabase to avoid raw JSON redirect error
      try {
        const cfg = window.gymlifeSupabase.getConfig ? window.gymlifeSupabase.getConfig() : null;
        if (cfg && cfg.supabaseUrl && cfg.supabaseAnonKey) {
          const settingsRes = await fetch(`${cfg.supabaseUrl}/auth/v1/settings`, {
            headers: { apikey: cfg.supabaseAnonKey }
          });
          if (settingsRes.ok) {
            const settings = await settingsRes.json();
            if (settings && settings.external && settings.external[oauthProvider] === false) {
              return {
                ok: false,
                message: `${provider} Sign-In is disabled in Supabase right now. Please use Email & Password above (or enable ${provider} in Supabase Dashboard → Authentication → Providers).`
              };
            }
          }
        }
      } catch {
        // Proceed to standard OAuth call if pre-check fails
      }

      const { error } = await sb.auth.signInWithOAuth({
        provider: oauthProvider,
        options: {
          redirectTo: window.location.origin + "/customer.html"
        }
      });
      if (error) {
        return { ok: false, message: error.message || `${provider} sign-in is not enabled in Supabase.` };
      }
      return { ok: true, redirecting: true };
    }

    return loginDemo(provider);
  }

  async function resetPassword(email) {
    const cleanEmail = (email || "").trim().toLowerCase();
    if (!cleanEmail) {
      return { ok: false, message: "Enter your email above first, then click Forgot password." };
    }
    const sb = window.gymlifeSupabase ? await window.gymlifeSupabase.ready() : null;
    if (sb) {
      const { error } = await sb.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: window.location.origin + "/login.html"
      });
      if (error) {
        return { ok: false, message: error.message || "Could not send reset email." };
      }
      return { ok: true, message: `Password reset link sent to ${cleanEmail}!` };
    }
    return {
      ok: true,
      message: `Demo mode: Password reset link simulated for ${cleanEmail}. Connect Supabase in .env for real emails.`
    };
  }

  function loginDemo(provider = "Demo Athlete") {
    const sessionUser = {
      id: "usr_demo",
      name: provider === "Google" ? "Alex Sharma" : provider === "Apple" ? "Sam Verma" : "Demo Athlete",
      email: "athlete@gymlife.fit",
      goal: "Strength & Power",
      provider: "demo"
    };
    setCurrentUser(sessionUser);
    return { ok: true, user: sessionUser };
  }

  async function logout() {
    const sb = window.gymlifeSupabase ? window.gymlifeSupabase.getClient() : null;
    if (sb) {
      try {
        await sb.auth.signOut();
      } catch (err) {
        console.warn("Supabase signOut warning:", err);
      }
    }
    setCurrentUser(null);
    if (window.app && typeof window.app.showToast === "function") {
      window.app.showToast("Signed out successfully.", "info");
    }
  }

  function syncHeaderAuthUI() {
    const user = getCurrentUser();
    const slot = document.getElementById("headerAuthSlot");
    const mobileSlot = document.getElementById("mobileAuthSlot");

    if (slot) {
      if (user) {
        const initial = (user.name || "A").charAt(0).toUpperCase();
        const firstName = (user.name || "Athlete").split(" ")[0];
        const isAdmin = user.role === "admin";
        slot.innerHTML = `
          ${isAdmin ? '<a href="admin.html" class="nf-nav-admin-pill">Admin</a>' : ""}
          <a href="customer.html" class="nf-user-chip" title="Open My Panel (${escapeHtml(user.email)})">
            <span class="nf-user-avatar">${escapeHtml(initial)}</span>
            <span class="nf-user-name">${escapeHtml(firstName)}</span>
          </a>
          <button class="nf-btn-outline nf-nav-auth-btn" onclick="window.gymlifeAuth.logout()">Logout</button>
        `;
      } else {
        slot.innerHTML = `
          <a href="login.html" class="nf-nav-login-link">Sign In</a>
          <a href="login.html?mode=signup" class="nf-btn-outline nf-nav-join">Join Now</a>
        `;
      }
    }

    if (mobileSlot) {
      if (user) {
        const isAdmin = user.role === "admin";
        mobileSlot.innerHTML = `
          <a href="customer.html" class="nf-btn-outline w-full" style="margin-bottom: 8px; display: inline-flex; justify-content: center;">
            My Panel
          </a>
          ${isAdmin ? '<a href="admin.html" class="nf-btn-red w-full" style="margin-bottom: 8px; display: inline-flex; justify-content: center;">Admin Panel</a>' : ""}
          <button class="nf-btn-outline w-full" style="margin-bottom: 10px;" onclick="window.gymlifeAuth.logout(); window.app && window.app.closeMobileDrawer();">
            Logout (${escapeHtml((user.name || "Athlete").split(" ")[0])})
          </button>
        `;
      } else {
        mobileSlot.innerHTML = `
          <a href="login.html" class="nf-btn-outline w-full" style="margin-bottom: 10px; display: inline-flex; justify-content: center;">
            Sign In / Create Account
          </a>
        `;
      }
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  window.gymlifeAuth = {
    getCurrentUser,
    registerUser,
    loginUser,
    loginWithOAuth,
    resetPassword,
    loginDemo,
    logout,
    syncHeaderAuthUI
  };

  document.addEventListener("DOMContentLoaded", () => {
    syncHeaderAuthUI();
    initAuthListener();
  });
})();
