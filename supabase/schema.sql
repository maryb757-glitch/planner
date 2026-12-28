-- À coller dans Supabase > SQL Editor, puis "Run"
create table public.items (
  user_id uuid not null references auth.users on delete cascade,
  col text not null,
  id text not null,
  data jsonb,
  t bigint not null,
  del boolean not null default false,
  primary key (user_id, col, id)
);
alter table public.items enable row level security;
create policy "chacun ses données" on public.items
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
