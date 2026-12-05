# Tandem — Supabase Setup Guide

This document explains every manual step required to configure Supabase as the backend for the Tandem agency workspace.

## Overview

The Tandem application uses Supabase for:
- **Authentication** (email/password, sessions, password reset)
- **Database** (PostgreSQL with Row Level Security)
- **Realtime** (postgres_changes subscriptions for live collaboration)
- **Storage** (private buckets for files, screenshots, avatars)
- **Edge Functions / RPC** (organization seeding, partner invitations)

## 1. Create a Supabase Project

1. Go to [https://supabase.com](https://supabase.com) and create a new project.
2. Note your **Project URL** and **Anon (public) key** from Project Settings → API.
3. Note your **Project Ref** (used in the URL: `https://<project-ref>.supabase.co`).

## 2. Configure Environment Variables

Copy the example file:

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

```ini
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-anon-key>
VITE_SITE_URL=http://localhost:5173
```

> `VITE_SUPABASE_ANON_KEY` is also supported as a fallback key name.
> `.env.local` is gitignored — never commit real credentials.

## 3. Run Database Migrations

In the Supabase Dashboard, go to **SQL Editor** and run the migration files in this exact order:

```
supabase/migrations/001_initial_schema.sql
supabase/migrations/002_rls_policies.sql
supabase/migrations/003_storage_buckets.sql
supabase/migrations/004_triggers.sql
supabase/migrations/005_functions.sql
```

Each file contains `CREATE` statements that are idempotent-safe for tables, and the SQL uses `IF NOT EXISTS` patterns where applicable.

## 4. Configure Authentication

### 4.1 Enable Email/Password Auth

In the Supabase Dashboard, go to **Authentication → Settings** and ensure:

- **Enable email confirmations**: OFF (for simplicity; turn on in production)
- **Enable phone confirmations**: OFF

### 4.2 Configure Site URL and Redirect URLs

In **Authentication → URL Configuration**:

- **Site URL**: `http://localhost:5173` (development) or your production domain
- **Additional redirect URLs**: add `http://localhost:5173/auth/reset-password` and your production equivalent

### 4.3 Email Templates

Customize the password reset email template under **Authentication → Email Templates**. The reset link redirects to `/auth/reset-password` with `access_token` and `refresh_token` query parameters.

## 5. Configure Storage Buckets

Migration `003_storage_buckets.sql` creates the following private buckets:

| Bucket | Purpose | Max Size | Allowed Types |
|--------|---------|----------|---------------|
| `project-screenshots` | Project screenshots | 10 MB | Images |
| `project-files` | Project files | 50 MB | PDF, docs, text, zip |
| `document-attachments` | Document attachments | 50 MB | PDF, images, text |
| `task-attachments` | Task attachments | 20 MB | Images, PDF, text |
| `profile-avatars` | Profile avatars | 5 MB | Images |

All buckets are **private** (not public). Files are accessed via signed URLs. Storage policies enforce organization-scoped access.

## 6. Seed the Organization (First User)

When the first partner signs up:

1. The user registers at `/auth/register`.
2. After email confirmation, they are redirected to the dashboard.
3. The app detects they have no organization and prompts to create one.
4. Creating the organization calls the `seed_organization` RPC function, which:
   - Creates the organization record
   - Creates **Client** and **Company** workspaces in a single transaction
   - Makes the caller the **owner** member
   - Creates a profile for the caller

Both partners belong to the **same** organization. The second partner accepts an invitation and joins the existing organization — a second organization is never created.

## 7. Invite the Second Partner

From the **Settings** page (`/settings`), the organization owner can invite a partner:

1. Enter the partner's email address.
2. The `invite_partner` RPC creates a single-use, expiring invitation token (valid 7 days).
3. The partner receives the invitation (via email template or manual link).
4. The partner registers at `/auth/register` and accepts the invitation via `accept_invitation` RPC.
5. The partner joins the same organization with the invited role.

### Invitation Security

- Tokens are single-use (marked `accepted_at` after use).
- Tokens expire after 7 days.
- Only owner/admin members can create or revoke invitations.
- Users cannot invite themselves or escalate their own role.

## 8. Row Level Security (RLS)

RLS is enabled on **all** application tables. Policies are scoped to authenticated organization membership via the `get_my_organization_ids()` security-definer helper function.

Key security properties:
- Users can only read/write data in organizations they belong to.
- Only owners/admins can insert/update organization members and invitations.
- Task assignees are validated to belong to the relevant organization.
- No `USING (true)` policies exist on private tables.
- Security-definer functions use `set search_path = public` and schema-qualified references.

## 9. Realtime Synchronization

The app subscribes to `postgres_changes` on these tables:

- `projects` — project creation/updates
- `tasks` — task assignments, status changes, reordering
- `updates` — phase progress updates

When one partner makes a change, the other sees it in real time without refreshing. Subscriptions are scoped to the current organization and cleaned up on unmount.

### Working Now (Presence)

The `work_status` table tracks what each partner is currently working on (project + task). This is displayed in the sidebar under "Working now" and synchronized in real time.

## 10. File Attachments

File uploads use the Supabase Storage JavaScript client:

```ts
const { data, error } = await supabase.storage
  .from("project-screenshots")
  .upload(`/${orgId}/${entityType}/${entityId}/${fileName}`, file);
```

Downloads use signed URLs:

```ts
const { data } = await supabase.storage
  .from("bucket-name")
  .createSignedUrl(path, 60);
```

## 11. Production Deployment

### 11.1 Build

```bash
npm run build
```

### 11.2 Environment Variables (Production)

Set these in your hosting provider:

```ini
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-anon-key>
VITE_SITE_URL=https://your-domain.com
```

### 11.3 Auth Redirect URLs (Production)

Add to Supabase **Authentication → URL Configuration**:

- Site URL: `https://your-domain.com`
- Additional redirect URLs: `https://your-domain.com/auth/reset-password`

### 11.4 Deployment Platform

The app is built with **TanStack Start + Vite**. Deploy to any platform that supports SSR or static hosting (Vercel, Netlify, Cloudflare Pages, etc.).

Both partners access the same deployed URL — no developer computer needs to remain running.

## 12. Testing Checklist

Test with two different user accounts (Partner A and Partner B):

- [ ] Partner A registers and creates the organization (Client + Company workspaces auto-created)
- [ ] Partner A invites Partner B via Settings
- [ ] Partner B registers and accepts the invitation
- [ ] Both users log in independently
- [ ] Both users see the same projects in Client and Company workspaces
- [ ] Partner A creates a project — Partner B sees it immediately
- [ ] Partner A drags a task to "Partner's tasks" — Partner B sees it
- [ ] Task counts update automatically on both screens
- [ ] Documents are collaboratively editable (last-write-wins via versioning)
- [ ] Uploaded screenshots are accessible to both partners
- [ ] An unauthenticated user cannot access `/projects` or `/settings`
- [ ] Data persists after refresh and logout

## 13. File Reference

| File | Purpose |
|------|---------|
| `src/lib/supabase.ts` | Supabase client configuration |
| `src/lib/database.types.ts` | TypeScript database types |
| `src/lib/auth.tsx` | Auth context, session management |
| `src/routes/auth/login.tsx` | Login page |
| `src/routes/auth/register.tsx` | Registration page |
| `src/routes/auth/forgot-password.tsx` | Password reset request |
| `src/routes/auth/reset-password.tsx` | Password reset form |
| `src/routes/settings.tsx` | Organization settings & invitations |
| `src/routes/__root.tsx` | Root layout with AuthProvider |
| `src/components/WorkspaceStore.tsx` | Supabase-backed data store |
| `supabase/migrations/001_initial_schema.sql` | Core tables |
| `supabase/migrations/002_rls_policies.sql` | Row Level Security |
| `supabase/migrations/003_storage_buckets.sql` | Storage buckets & policies |
| `supabase/migrations/004_triggers.sql` | updated_at triggers |
| `supabase/migrations/005_functions.sql` | seed_organization, invite_partner, accept_invitation, revoke_invitation |
| `.env.example` | Environment variable template |
| `.gitignore` | Excludes `.env.local` |

## 14. Troubleshooting

**"supabaseUrl is required"**: Ensure `VITE_SUPABASE_URL` is set in `.env.local` and the dev server was restarted after changing it.

**User cannot see partner's projects**: Verify both users belong to the same organization_id in `organization_members`.

**Realtime not working**: Check that Realtime is enabled in Supabase Dashboard → Realtime, and that the tables are included in the replication publication.

**Invitation token invalid**: Tokens expire after 7 days and are single-use. Request a new invitation.
