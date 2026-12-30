# GYMLIFE — Supabase Backend Setup (3 Easy Steps)

Your app is already fully wired to **Supabase Auth + Postgres + RLS + Backend API routes** (`server.js`).

## Step 1: Create a Supabase Project
1. Go to https://supabase.com and create a free project.
2. Open **SQL Editor → New Query**.
3. Copy and paste the contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
   This creates all tables with Row Level Security (RLS):
   - `profiles` (user settings & profile, auto-created on signup)
   - `custom_exercises`
   - `routines`
   - `workout_logs`
   - `active_sessions` (syncs live workout across phone & desktop)
   - `contact_messages`
   - `newsletter_subscribers`

## Step 2: Add Your Supabase Keys to `.env`
1. Copy `.env.example` to `.env` in the `workout` folder.
2. In Supabase Dashboard go to **Project Settings → API** and copy:
   - `Project URL` → `SUPABASE_URL`
   - `anon` / `publishable` key → `SUPABASE_ANON_KEY`

```env
PORT=3000
SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

*(Never commit `.env` to GitHub — it is already added to `.gitignore`.)*

## Step 3: Restart the Server
```bash
npm start
```
You will see:
```
🗄️  Supabase:  CONNECTED
```
And on `login.html`, the footer status switches to **● Connected to Supabase**.

### Optional: Email Confirmation & OAuth
- For instant signup testing without verifying email, turn off **Confirm email** in **Supabase Dashboard → Authentication → Providers → Email**.
- For Google / Apple login buttons, enable those providers under **Authentication → Providers**.
