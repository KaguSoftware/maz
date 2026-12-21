-- Management: the private business records of the contracting work (jobs, quotes, money in and out,
-- workers, suppliers, material prices). Admins only: visitors can neither read nor write any of it.
-- Amounts are in the base currency (SAR), numeric(14,2).

-- ---------- people and companies ----------
create table public.mgmt_clients (
  id          bigint generated always as identity primary key,
  name        text not null check (length(btrim(name)) between 1 and 200),
  company     text not null default '',
  phone       text not null default '',
  email       text not null default '',
  notes       text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.mgmt_suppliers (
  id              bigint generated always as identity primary key,
  name            text not null check (length(btrim(name)) between 1 and 200),
  kind            text not null default 'supplier' check (kind in ('supplier', 'subcontractor', 'equipment', 'services')),
  supplies        text not null default '',          -- what they sell or do: "Riyadh limestone", "Excavation"
  contact_person  text not null default '',
  phone           text not null default '',
  email           text not null default '',
  notes           text not null default '',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.mgmt_workers (
  id          bigint generated always as identity primary key,
  name        text not null check (length(btrim(name)) between 1 and 200),
  role        text not null default '',              -- mason, labourer, foreman, driver...
  phone       text not null default '',
  pay_basis   text not null default 'daily' check (pay_basis in ('daily', 'monthly', 'fixed')),
  rate        numeric(14,2) not null default 0 check (rate >= 0),
  active      boolean not null default true,
  notes       text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- jobs: from first call to final payment ----------
create table public.mgmt_jobs (
  id              bigint generated always as identity primary key,
  code            text not null default '',          -- his own reference, e.g. J-26-04
  title           text not null check (length(btrim(title)) between 1 and 200),
  client_id       bigint references public.mgmt_clients (id) on delete restrict,
  location        text not null default '',
  status          text not null default 'lead'
                  check (status in ('lead', 'quoted', 'negotiating', 'won', 'in_progress', 'completed', 'lost', 'cancelled')),
  contract_value  numeric(14,2) check (contract_value >= 0),  -- agreed price; null until agreed
  start_date      date,
  end_date        date,
  notes           text not null default '',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index mgmt_jobs_client_id_idx on public.mgmt_jobs (client_id);

-- Prices sent to the client. items: [{ "description", "unit", "qty", "rate" }]; amount = their total when items exist.
create table public.mgmt_quotes (
  id           bigint generated always as identity primary key,
  job_id       bigint not null references public.mgmt_jobs (id) on delete cascade,
  ref          text not null default '',
  status       text not null default 'draft'
               check (status in ('draft', 'sent', 'negotiating', 'accepted', 'rejected', 'superseded')),
  sent_on      date,
  valid_until  date,
  items        jsonb not null default '[]' check (jsonb_typeof(items) = 'array'),
  amount       numeric(14,2) not null default 0 check (amount >= 0),
  notes        text not null default '',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index mgmt_quotes_job_id_idx on public.mgmt_quotes (job_id);

-- Negotiation and site log: calls, meetings, offers, visits.
create table public.mgmt_job_events (
  id           bigint generated always as identity primary key,
  job_id       bigint not null references public.mgmt_jobs (id) on delete cascade,
  happened_on  date not null default current_date,
  kind         text not null default 'note' check (kind in ('call', 'meeting', 'site_visit', 'message', 'offer', 'note')),
  summary      text not null check (length(btrim(summary)) between 1 and 2000),
  created_at   timestamptz not null default now()
);
create index mgmt_job_events_job_id_idx on public.mgmt_job_events (job_id);

-- Changes to the agreed scope. Approved ones add to (or, when negative, take from) the contract.
create table public.mgmt_variations (
  id           bigint generated always as identity primary key,
  job_id       bigint not null references public.mgmt_jobs (id) on delete cascade,
  raised_on    date not null default current_date,
  description  text not null check (length(btrim(description)) between 1 and 500),
  amount       numeric(14,2) not null,
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at   timestamptz not null default now()
);
create index mgmt_variations_job_id_idx on public.mgmt_variations (job_id);

-- Payment schedule agreed with the client: advance, stages, retention.
create table public.mgmt_milestones (
  id          bigint generated always as identity primary key,
  job_id      bigint not null references public.mgmt_jobs (id) on delete cascade,
  label       text not null check (length(btrim(label)) between 1 and 200),
  amount      numeric(14,2) not null check (amount >= 0),
  due_on      date,
  created_at  timestamptz not null default now()
);
create index mgmt_milestones_job_id_idx on public.mgmt_milestones (job_id);

-- ---------- money ----------
-- Money records block deleting the job, worker or client they belong to.

-- Payments received from the client.
create table public.mgmt_receipts (
  id           bigint generated always as identity primary key,
  job_id       bigint not null references public.mgmt_jobs (id) on delete restrict,
  received_on  date not null default current_date,
  amount       numeric(14,2) not null check (amount > 0),
  method       text not null default 'bank_transfer' check (method in ('bank_transfer', 'cash', 'cheque', 'other')),
  reference    text not null default '',
  notes        text not null default '',
  created_at   timestamptz not null default now()
);
create index mgmt_receipts_job_id_idx on public.mgmt_receipts (job_id);

-- Material prices, kept current for pricing quotes.
create table public.mgmt_materials (
  id           bigint generated always as identity primary key,
  name         text not null check (length(btrim(name)) between 1 and 200),
  category     text not null default '',
  unit         text not null default 'm²',
  unit_price   numeric(14,2) not null default 0 check (unit_price >= 0),
  supplier_id  bigint references public.mgmt_suppliers (id) on delete set null,
  priced_on    date,
  notes        text not null default '',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index mgmt_materials_supplier_id_idx on public.mgmt_materials (supplier_id);

-- What he spends: materials bought, subcontractors, equipment hire, transport, permits.
-- job_id null = general overhead. paid < amount = still owed to the supplier.
create table public.mgmt_expenses (
  id           bigint generated always as identity primary key,
  job_id       bigint references public.mgmt_jobs (id) on delete restrict,
  supplier_id  bigint references public.mgmt_suppliers (id) on delete restrict,
  spent_on     date not null default current_date,
  category     text not null default 'materials'
               check (category in ('materials', 'subcontractor', 'equipment', 'transport', 'permits', 'other')),
  description  text not null check (length(btrim(description)) between 1 and 500),
  amount       numeric(14,2) not null check (amount >= 0),
  paid         numeric(14,2) not null default 0 check (paid >= 0),
  due_on       date,
  notes        text not null default '',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index mgmt_expenses_job_id_idx on public.mgmt_expenses (job_id);
create index mgmt_expenses_supplier_id_idx on public.mgmt_expenses (supplier_id);

-- Days worked: what each worker has earned, and the labour cost of each job.
create table public.mgmt_work_logs (
  id          bigint generated always as identity primary key,
  worker_id   bigint not null references public.mgmt_workers (id) on delete restrict,
  job_id      bigint references public.mgmt_jobs (id) on delete restrict,
  worked_on   date not null default current_date,
  days        numeric(6,2) not null default 1 check (days > 0),
  amount      numeric(14,2) not null check (amount >= 0),
  notes       text not null default '',
  created_at  timestamptz not null default now()
);
create index mgmt_work_logs_worker_id_idx on public.mgmt_work_logs (worker_id);
create index mgmt_work_logs_job_id_idx on public.mgmt_work_logs (job_id);

-- Wages paid out (including advances).
create table public.mgmt_worker_payments (
  id          bigint generated always as identity primary key,
  worker_id   bigint not null references public.mgmt_workers (id) on delete restrict,
  paid_on     date not null default current_date,
  amount      numeric(14,2) not null check (amount > 0),
  method      text not null default 'cash' check (method in ('bank_transfer', 'cash', 'cheque', 'other')),
  notes       text not null default '',
  created_at  timestamptz not null default now()
);
create index mgmt_worker_payments_worker_id_idx on public.mgmt_worker_payments (worker_id);

-- ---------- updated_at, access ----------
do $$
declare t text;
begin
  foreach t in array array['mgmt_clients', 'mgmt_suppliers', 'mgmt_workers', 'mgmt_jobs', 'mgmt_quotes', 'mgmt_materials', 'mgmt_expenses'] loop
    execute format('create trigger %1$s_updated_at before update on public.%1$s for each row execute function public.set_updated_at()', t);
  end loop;

  foreach t in array array[
    'mgmt_clients', 'mgmt_suppliers', 'mgmt_workers', 'mgmt_jobs', 'mgmt_quotes', 'mgmt_job_events', 'mgmt_variations',
    'mgmt_milestones', 'mgmt_receipts', 'mgmt_materials', 'mgmt_expenses', 'mgmt_work_logs', 'mgmt_worker_payments'
  ] loop
    execute format('alter table public.%s enable row level security', t);
    execute format('revoke all on table public.%s from anon', t);
    execute format(
      'create policy "admin all" on public.%s for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))',
      t
    );
  end loop;
end $$;
