-- Game settings chosen by the host. Run once in the Supabase SQL editor, after 001.
alter table public.rooms add column settings jsonb not null
  default '{"rounds":5,"judges":2,"drawSeconds":90,"category":"Mix","difficulty":"Mix"}';

create function public.update_settings(p_code text, p_settings jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(
    (p_settings->>'rounds') in ('5','7','10')
    and (p_settings->>'judges') in ('2','3')
    and (p_settings->>'drawSeconds') in ('30','60','90','120')
    and (p_settings->>'category') in ('Mix','Animals','Food','Things','Places','Fantasy')
    and (p_settings->>'difficulty') in ('Mix','Easy','Medium','Hard'), false) then
    raise exception 'BAD_SETTINGS';
  end if;
  update rooms set settings = p_settings, updated_at = now() where code = p_code and host_id = auth.uid();
  if not found then raise exception 'NOT_HOST'; end if;
end $$;

revoke execute on function public.update_settings(text, jsonb) from public, anon;
grant execute on function public.update_settings(text, jsonb) to authenticated;
