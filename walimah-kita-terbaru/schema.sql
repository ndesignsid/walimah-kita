create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  published boolean not null default false,
  data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.invitations enable row level security;
create policy "milik sendiri" on public.invitations for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());
-- Tamu hanya bisa membuka satu undangan terbit lewat alamatnya, tidak bisa melihat daftar
create function public.get_invitation(p_slug text) returns jsonb
language sql security definer set search_path = '' as
$$ select data from public.invitations where slug = p_slug and published $$;
grant execute on function public.get_invitation(text) to anon, authenticated;
-- Foto mempelai
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto','foto',true,5242880,array['image/jpeg','image/png','image/webp']);
create policy "unggah foto sendiri" on storage.objects for insert to authenticated
  with check (bucket_id = 'foto' and (storage.foldername(name))[1] = auth.uid()::text);
grant select, insert, update, delete on table public.invitations to authenticated;
