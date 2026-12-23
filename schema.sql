create table public.workspaces(
 id uuid primary key default auth.uid() references auth.users on delete cascade,
 version integer not null default 1,
 data jsonb not null check (octet_length(data::text) < 4000000)
);
alter table public.workspaces enable row level security;
revoke all on public.workspaces from anon, authenticated;
grant select, insert, update on public.workspaces to authenticated;
create policy own_data on public.workspaces for all to authenticated
 using (id=auth.uid()) with check (id=auth.uid());

create table public.usage_meter(
 id uuid primary key references auth.users on delete cascade,
 day date not null, calls int not null
);
alter table public.usage_meter enable row level security;
revoke all on public.usage_meter from anon, authenticated;
-- Count requests for monitoring only. Keep the RPC name for older deployments.
create or replace function public.take_credit() returns boolean language plpgsql security definer
set search_path='' as $$
declare n int;
begin
 insert into public.usage_meter as m values(auth.uid(),current_date,1)
 on conflict(id) do update set day=current_date,
 calls=case when m.day=current_date then m.calls+1 else 1 end
 returning calls into n;
 return n is not null;
end;
$$;
revoke all on function public.take_credit() from public, anon;
grant execute on function public.take_credit() to authenticated;

