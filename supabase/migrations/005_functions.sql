-- ============================================================================
-- Migration 005: Secure backend functions (RPC)
-- ============================================================================
-- Security-definer functions with fixed search_path and schema-qualified refs.
-- These run with elevated privileges so the service can create organizations
-- and invitations on behalf of authenticated users.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- seed_organization — creates the agency organization + Client + Company
-- workspaces in a single transaction, and makes the caller the owner.
-- Called once when the first partner signs up.
-- ----------------------------------------------------------------------------
create or replace function public.seed_organization(
  owner_email text,
  organization_name text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  new_org_id uuid;
  new_client_workspace_id uuid;
  new_company_workspace_id uuid;
  new_owner_member_id uuid;
begin
  -- Find the auth user by email
  declare
    owner_user_id uuid;
  begin
    select id into owner_user_id
    from auth.users
    where email = owner_email
    limit 1;

    if owner_user_id is null then
      return json_build_object('error', 'User not found', 'code', 'user_not_found');
    end if;
  end;

  -- Prevent double-seeding: if the user already has an organization, return it
  if exists (
    select 1 from public.organization_members
    where user_id = owner_user_id
  ) then
    return json_build_object(
      'organization_id', (select organization_id from public.organization_members where user_id = owner_user_id limit 1),
      'message', 'Organization already exists',
      'code', 'already_exists'
    );
  end if;

  -- Create the organization
  insert into public.organizations (name, slug, created_by, created_at, updated_at)
  values (organization_name, lower(regexp_replace(organization_name, '\s+', '-', 'g')), owner_user_id, now(), now())
  returning id into new_org_id;

  -- Make the caller the owner member
  insert into public.organization_members (id, organization_id, user_id, role, invited_by, joined_at, created_at, updated_at)
  values (uuid_generate_v4(), new_org_id, owner_user_id, 'owner', owner_user_id, now(), now(), now())
  returning id into new_owner_member_id;

  -- Create Client workspace
  insert into public.workspaces (organization_id, name, slug, created_by, created_at, updated_at)
  values (new_org_id, 'Client work', 'client', owner_user_id, now(), now())
  returning id into new_client_workspace_id;

  -- Create Company workspace
  insert into public.workspaces (organization_id, name, slug, created_by, created_at, updated_at)
  values (new_org_id, 'Company', 'company', owner_user_id, now(), now())
  returning id into new_company_workspace_id;

  -- Create a profile for the owner
  insert into public.profiles (id, email, full_name, role, organization_id, created_at, updated_at)
  values (owner_user_id, owner_email, split_part(owner_email, '@', 1), 'owner', new_org_id, now(), now())
  on conflict (id) do update
  set email = excluded.email,
      role = 'owner',
      organization_id = new_org_id,
      updated_at = now();

  return json_build_object(
    'organization_id', new_org_id,
    'client_workspace_id', new_client_workspace_id,
    'company_workspace_id', new_company_workspace_id,
    'owner_member_id', new_owner_member_id,
    'message', 'Organization seeded successfully',
    'code', 'ok'
  );
end;
$$;

revoke all on function public.seed_organization(text, text) from public;
grant execute on function public.seed_organization(text, text) to authenticated;

-- ----------------------------------------------------------------------------
-- invite_partner — creates a secure, single-use, expiring invitation token.
-- Only owner/admin members of the organization may call this.
-- ----------------------------------------------------------------------------
create or replace function public.invite_partner(
  p_organization_id uuid,
  p_email text,
  p_role text,
  p_invited_by uuid
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  inviter_role text;
  existing_member uuid;
  invitation_token text;
  invitation_id uuid;
begin
  -- Verify the inviter is owner/admin of the organization
  select role into inviter_role
  from public.organization_members
  where organization_id = p_organization_id and user_id = p_invited_by;

  if inviter_role is null or inviter_role not in ('owner', 'admin') then
    return json_build_object('error', 'Not authorized to invite', 'code', 'unauthorized');
  end if;

  -- Prevent inviting someone already a member
  select user_id into existing_member
  from public.organization_members
  where organization_id = p_organization_id and user_id in (
    select id from auth.users where email = p_email
  );

  if existing_member is not null then
    return json_build_object('error', 'User is already a member', 'code', 'already_member');
  end if;

  -- Revoke any pending invitation for this email in this org
  delete from public.invitations
  where organization_id = p_organization_id and email = p_email and accepted_at is null;

  -- Create the invitation (token valid 7 days)
  invitation_token := encode(gen_random_bytes(32), 'hex');

  insert into public.invitations (id, organization_id, email, token, role, invited_by, expires_at, created_at, updated_at)
  values (uuid_generate_v4(), p_organization_id, p_email, invitation_token, p_role, p_invited_by, now() + interval '7 days', now(), now())
  returning id into invitation_id;

  return json_build_object(
    'invitation_id', invitation_id,
    'token', invitation_token,
    'email', p_email,
    'role', p_role,
    'expires_at', (now() + interval '7 days')::text,
    'message', 'Invitation created',
    'code', 'ok'
  );
end;
$$;

revoke all on function public.invite_partner(uuid, text, text, uuid) from public;
grant execute on function public.invite_partner(uuid, text, text, uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- revoke_invitation — deletes a pending invitation. Owner/admin only.
-- ----------------------------------------------------------------------------
create or replace function public.revoke_invitation(
  p_invitation_id uuid,
  p_organization_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  inviter_role text;
begin
  select role into inviter_role
  from public.organization_members
  where organization_id = p_organization_id and user_id = auth.uid();

  if inviter_role is null or inviter_role not in ('owner', 'admin') then
    raise exception 'Not authorized to revoke invitations' using errcode = '42501';
  end if;

  delete from public.invitations
  where id = p_invitation_id
    and organization_id = p_organization_id
    and accepted_at is null;
end;
$$;

revoke all on function public.revoke_invitation(uuid, uuid) from public;
grant execute on function public.revoke_invitation(uuid, uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- accept_invitation — called after the invited user signs up. Validates the
-- token, marks it accepted, and adds the user to the organization.
-- Single-use: once accepted, the token cannot be used again.
-- ----------------------------------------------------------------------------
create or replace function public.accept_invitation(
  p_token text,
  p_user_id uuid
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  inv public.invitations%rowtype;
  org_id uuid;
  role_val text;
begin
  -- Find a valid, unaccepted, unexpired invitation
  select * into inv
  from public.invitations
  where token = p_token
    and accepted_at is null
    and expires_at > now();

  if not found then
    return json_build_object('error', 'Invalid or expired invitation', 'code', 'invalid_invitation');
  end if;

  org_id := inv.organization_id;
  role_val := inv.role;

  -- Mark accepted
  update public.invitations
  set accepted_at = now()
  where id = inv.id;

  -- Add user to organization (single-use: the invitation row is now accepted)
  insert into public.organization_members (id, organization_id, user_id, role, invited_by, joined_at, created_at, updated_at)
  values (uuid_generate_v4(), org_id, p_user_id, role_val, inv.invited_by, now(), now(), now())
  on conflict (organization_id, user_id) do update
  set role = excluded.role,
      joined_at = now(),
      updated_at = now();

  -- Create/update profile
  insert into public.profiles (id, email, full_name, role, organization_id, created_at, updated_at)
  values (p_user_id, inv.email, split_part(inv.email, '@', 1), role_val, org_id, now(), now())
  on conflict (id) do update
  set email = excluded.email,
      role = excluded.role,
      organization_id = org_id,
      updated_at = now();

  return json_build_object(
    'organization_id', org_id,
    'role', role_val,
    'message', 'Invitation accepted',
    'code', 'ok'
  );
end;
$$;

revoke all on function public.accept_invitation(text, uuid) from public;
grant execute on function public.accept_invitation(text, uuid) to authenticated;
