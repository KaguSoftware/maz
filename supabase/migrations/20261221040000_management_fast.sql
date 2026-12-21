-- Management, fewer round trips (the database is far from the admin: every call counts).
-- 1. mgmt_read: a page reads all its tables in one call.
-- 2. Triggers do what the save action used to do in extra calls: price days worked, move a job along when a quote changes.
-- All functions run as the caller (security invoker), so row level security still applies: admins only.

-- ---------- 1. one call per page ----------
-- Returns { "<table>": [rows...] } for the requested tables, ordered by id.
-- p_job_id narrows a job's records (and mgmt_jobs itself) to one job; p_worker_id does the same for a worker.
create function public.mgmt_read(p_tables text[], p_job_id bigint default null, p_worker_id bigint default null) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  t text;
  rows jsonb;
  result jsonb := '{}';
  filter text;
begin
  foreach t in array p_tables loop
    if t not in ('mgmt_clients', 'mgmt_suppliers', 'mgmt_workers', 'mgmt_jobs', 'mgmt_quotes', 'mgmt_job_events', 'mgmt_variations',
                 'mgmt_milestones', 'mgmt_receipts', 'mgmt_materials', 'mgmt_expenses', 'mgmt_work_logs', 'mgmt_worker_payments') then
      raise exception 'mgmt_read: unknown table %', t;
    end if;
    filter := case
      when p_job_id is not null and t = 'mgmt_jobs' then format('where x.id = %s', p_job_id)
      when p_job_id is not null and t in ('mgmt_quotes', 'mgmt_job_events', 'mgmt_variations', 'mgmt_milestones', 'mgmt_receipts', 'mgmt_expenses', 'mgmt_work_logs')
        then format('where x.job_id = %s', p_job_id)
      when p_worker_id is not null and t = 'mgmt_workers' then format('where x.id = %s', p_worker_id)
      when p_worker_id is not null and t in ('mgmt_work_logs', 'mgmt_worker_payments') then format('where x.worker_id = %s', p_worker_id)
      else ''
    end;
    execute format('select coalesce(jsonb_agg(to_jsonb(x) order by x.id), ''[]''::jsonb) from public.%I x %s', t, filter) into rows;
    result := result || jsonb_build_object(t, rows);
  end loop;
  return result;
end $$;
revoke execute on function public.mgmt_read(text[], bigint, bigint) from public, anon;
grant execute on function public.mgmt_read(text[], bigint, bigint) to authenticated;

-- ---------- 2a. days worked are priced from the worker's rate when no amount is given ----------
create function public.mgmt_price_work_log() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  basis text;
  rate numeric;
begin
  if new.amount is null then
    select w.pay_basis, w.rate into basis, rate from public.mgmt_workers w where w.id = new.worker_id;
    if not found then
      raise exception 'mgmt: This worker no longer exists.' using errcode = 'P0001';
    end if;
    if basis = 'fixed' then
      raise exception 'mgmt: This worker is paid a fixed price per job: enter what they earned.' using errcode = 'P0001';
    end if;
    new.amount := round((case when basis = 'monthly' then rate / 30 else rate end) * new.days, 2);
  end if;
  return new;
end $$;
create trigger mgmt_work_logs_price before insert or update on public.mgmt_work_logs
  for each row execute function public.mgmt_price_work_log();

-- ---------- 2b. a quote moves its job along ----------
-- sent → "Price sent", negotiating → "Negotiating", accepted → "Won" and, if no price was agreed yet, the quote's amount.
-- Only moves forward from the pipeline stages; a job already won, running or closed keeps its stage.
create function public.mgmt_follow_quote() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.status = 'accepted' then
    update public.mgmt_jobs
      set contract_value = coalesce(contract_value, new.amount),
          status = case when status in ('lead', 'quoted', 'negotiating') then 'won' else status end
      where id = new.job_id;
  elsif new.status = 'negotiating' then
    update public.mgmt_jobs set status = 'negotiating' where id = new.job_id and status in ('lead', 'quoted');
  elsif new.status = 'sent' then
    update public.mgmt_jobs set status = 'quoted' where id = new.job_id and status = 'lead';
  end if;
  return null;
end $$;
create trigger mgmt_quotes_follow after insert or update on public.mgmt_quotes
  for each row execute function public.mgmt_follow_quote();

revoke execute on function public.mgmt_price_work_log() from public, anon;
revoke execute on function public.mgmt_follow_quote() from public, anon;
