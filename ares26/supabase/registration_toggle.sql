-- Admin-controlled switch for REGISTRATION ONLY (new sign-ups + registration fee / payment proof submission).
-- Independent of abstracts, abstract fees and workshops. Run once in the Supabase SQL Editor.
-- Starts CLOSED (matches the site today). Flip it from Admin panel > "Registration" button.

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;

drop policy if exists "settings read all" on public.app_settings;
create policy "settings read all" on public.app_settings for select to anon, authenticated using (true);
drop policy if exists "settings insert admin" on public.app_settings;
create policy "settings insert admin" on public.app_settings for insert to authenticated with check (public.is_admin());
drop policy if exists "settings update admin" on public.app_settings;
create policy "settings update admin" on public.app_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.app_settings (key, value) values ('registration_open', 'false'::jsonb) on conflict (key) do nothing;

create or replace function public.registration_is_open() returns boolean
language sql security definer set search_path = public stable as $$
  select coalesce((select (value)::text = 'true' from public.app_settings where key = 'registration_open'), false)
$$;

-- 1) New sign-ups: blocked while registration is closed (existing accounts keep working)
create or replace function public.block_new_signups() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.registration_is_open() then
    raise exception 'Registration for ARES''26 is closed.';
  end if;
  return new;
end $$;
drop trigger if exists block_new_signups on auth.users;
create trigger block_new_signups before insert on auth.users
for each row execute function public.block_new_signups();

-- 2) Registration fee submission: participants cannot submit/replace payment details while closed.
--    Admins (and server-side jobs) are not affected. Abstract fees / workshop fees live in other tables.
create or replace function public.block_reg_payment_when_closed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() and not public.registration_is_open() then
    if (new.tx_date, new.account_name, new.amount, new.tx_id, new.proof_path, new.ambassador_code)
       is distinct from (old.tx_date, old.account_name, old.amount, old.tx_id, old.proof_path, old.ambassador_code) then
      raise exception 'Registration payments are closed.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists block_reg_payment_trg on public.profiles;
create trigger block_reg_payment_trg before update on public.profiles
for each row execute function public.block_reg_payment_when_closed();
