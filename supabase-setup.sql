-- Supabase > SQL Editor-এ এই পুরো লেখা পেস্ট করে Run চাপুন (একবারই চালাতে হবে)

create table if not exists public.app_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.app_data enable row level security;

-- Data API-তে ব্যবহারের অনুমতি (এটা না থাকলে "permission denied for table app_data" আসে)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.app_data to authenticated;

drop policy if exists "own select" on public.app_data;
drop policy if exists "own insert" on public.app_data;
drop policy if exists "own update" on public.app_data;
drop policy if exists "own delete" on public.app_data;
create policy "own select" on public.app_data for select to authenticated using (auth.uid() = user_id);
create policy "own insert" on public.app_data for insert to authenticated with check (auth.uid() = user_id);
create policy "own update" on public.app_data for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own delete" on public.app_data for delete to authenticated using (auth.uid() = user_id);

-- ছবির জন্য ব্যক্তিগত (private) স্টোরেজ
insert into storage.buckets (id, name, public) values ('docs', 'docs', false) on conflict (id) do nothing;

drop policy if exists "docs read own" on storage.objects;
drop policy if exists "docs insert own" on storage.objects;
drop policy if exists "docs update own" on storage.objects;
drop policy if exists "docs delete own" on storage.objects;
create policy "docs read own" on storage.objects for select to authenticated using (bucket_id = 'docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "docs insert own" on storage.objects for insert to authenticated with check (bucket_id = 'docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "docs update own" on storage.objects for update to authenticated using (bucket_id = 'docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "docs delete own" on storage.objects for delete to authenticated using (bucket_id = 'docs' and (storage.foldername(name))[1] = auth.uid()::text);
