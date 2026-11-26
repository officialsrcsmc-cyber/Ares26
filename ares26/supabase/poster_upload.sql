-- ARES'26: poster file upload for accepted POSTER presentations whose PKR 500 fee is Approved.
-- Run once in Supabase > SQL Editor, AFTER abstract_fee.sql and abstract_fee_email.sql. Safe to re-run.

-- 1. Where the poster is stored
alter table public.abstracts add column if not exists poster_path text;
alter table public.abstracts add column if not exists poster_at timestamptz;
alter table public.abstracts add column if not exists poster_email_sent_at timestamptz; -- when the 'upload your poster' email was sent
alter table public.abstracts drop constraint if exists poster_own_folder;
alter table public.abstracts add constraint poster_own_folder
  check (poster_path is null or poster_path like user_id::text || '/%');

-- 2. Private bucket for posters (PDF, PNG, JPG, WebP, PowerPoint; 15 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
 ('poster-files','poster-files',false,15728640,array['application/pdf','image/png','image/jpeg','image/webp',
   'application/vnd.openxmlformats-officedocument.presentationml.presentation'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types, public = false;

-- 3. Rule: this person has an Accepted POSTER abstract with an Approved fee
create or replace function public.can_upload_poster() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.abstracts a
    where a.user_id = auth.uid() and a.status = 'Accepted' and lower(a.category) = 'poster' and a.fee_status = 'Approved')
$$;

drop policy if exists "poster upload approved" on storage.objects;
create policy "poster upload approved" on storage.objects for insert to authenticated
  with check (bucket_id = 'poster-files' and (storage.foldername(name))[1] = auth.uid()::text and public.can_upload_poster());
drop policy if exists "poster read own or admin" on storage.objects;
create policy "poster read own or admin" on storage.objects for select to authenticated
  using (bucket_id = 'poster-files' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "poster delete own or admin" on storage.objects;
create policy "poster delete own or admin" on storage.objects for delete to authenticated
  using (bucket_id = 'poster-files' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- 4. The author may set poster_path ONLY on their own Accepted poster abstract with an Approved fee
drop policy if exists "abstracts poster own" on public.abstracts;
create policy "abstracts poster own" on public.abstracts for update to authenticated
  using (user_id = auth.uid() and status = 'Accepted' and lower(category) = 'poster' and fee_status = 'Approved')
  with check (user_id = auth.uid());

-- 5. Non-admins still cannot change anything else; poster fields are only kept when the poster rule holds
create or replace function public.protect_abstract() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.id := old.id; new.user_id := old.user_id; new.title := old.title; new.discipline := old.discipline;
    new.category := old.category; new.body := old.body; new.file_path := old.file_path;
    new.status := old.status; new.created_at := old.created_at; new.ref_no := old.ref_no;
    new.fee_link_at := old.fee_link_at;
    new.fee_email_sent_at := old.fee_email_sent_at;
    new.poster_email_sent_at := old.poster_email_sent_at;
    if new.fee_proof_path is distinct from old.fee_proof_path then new.fee_status := 'Pending';
    else new.fee_status := old.fee_status; end if;
    if not (old.status = 'Accepted' and lower(old.category) = 'poster' and old.fee_status = 'Approved') then
      new.poster_path := old.poster_path; new.poster_at := old.poster_at;
    else
      if new.poster_path is distinct from old.poster_path then new.poster_at := now(); else new.poster_at := old.poster_at; end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists protect_abstract_trg on public.abstracts;
create trigger protect_abstract_trg before update on public.abstracts for each row execute function public.protect_abstract();
