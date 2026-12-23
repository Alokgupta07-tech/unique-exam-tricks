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

