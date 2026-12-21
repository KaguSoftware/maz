-- The /projects wall: each project's tile size and its place in the wall (separate from the list order).
alter table public.site_projects
  add column tile_size     text not null default 'small' check (tile_size in ('big', 'tall', 'wide', 'small')),
  add column grid_position int;

create function public.set_grid(p_ids text[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  update public.site_projects p set grid_position = t.ord
  from unnest(p_ids) with ordinality as t(id, ord) where p.id = t.id;
end $$;
revoke execute on function public.set_grid(text[]) from public, anon;
grant execute on function public.set_grid(text[]) to authenticated;
