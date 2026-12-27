-- Everything lives in its own schema. Row security is on with no rules, as a second lock.
create schema if not exists hts;
set search_path=hts;

create table if not exists admins(
  id bigserial primary key, name text not null, username text not null unique, email text not null, pw text not null, manager boolean not null default false,
  must_change boolean not null default true, active boolean not null default true, totp bytea, totp_on boolean not null default false, totp_step bigint not null default 0,
  fails int not null default 0, locked_until timestamptz, created_at timestamptz not null default now());
create table if not exists sessions(hash text primary key, admin_id bigint not null references admins on delete cascade, seen timestamptz not null, expires timestamptz not null);
create table if not exists resets(hash text primary key, admin_id bigint not null references admins on delete cascade, expires timestamptz not null);
-- Folders. client: one client's timesheets. custom: made by the office. unknown: timesheets whose client could not be identified.
create table if not exists folders(id uuid primary key, kind text not null check(kind in('client','custom','unknown')), name bytea, parent uuid references folders, created_at timestamptz not null default now());
insert into folders(id, kind) values('00000000-0000-4000-8000-000000000001', 'unknown') on conflict do nothing;
-- Every spelling the office has accepted for a client (keyed hash, not readable), and the folder it belongs to.
create table if not exists spellings(name_key text primary key, folder_id uuid not null references folders on delete cascade);
create table if not exists sheets(
  id uuid primary key, key_hash text not null, key_expires timestamptz not null, type text not null check(type in('daily','weekly')),
  status text not null default 'draft' check(status in('draft','submitted','returned','approved')),
  data bytea not null, rev int not null default 1, version int not null default 0, caregiver_key text, start date,
  folder_id uuid references folders, why text, suggest uuid references folders on delete set null, updated_at timestamptz not null default now());
create index if not exists sheets_by_caregiver on sheets(caregiver_key, start);
create table if not exists submissions(
  id uuid primary key, sheet_id uuid not null references sheets, version int not null, no text not null unique, filed_in uuid not null,
  submitted_at timestamptz not null, start date not null, record bytea not null, summary bytea not null, unique(sheet_id, version));
create table if not exists documents(submission_id uuid primary key references submissions, pdf bytea not null, sha256 text not null);
create table if not exists decisions(
  submission_id uuid primary key references submissions, action text not null check(action in('approved','returned')), reason bytea, by_name text not null, by_id bigint not null references admins, at timestamptz not null);
create table if not exists outbox(
  id bigserial primary key, submission_id uuid not null references submissions, status text not null default 'pending' check(status in('pending','sent','failed')),
  attempts int not null default 0, next_at timestamptz not null default now(), sent_at timestamptz, last_error text);
-- Set only when the email service itself reports that the message reached the mailbox.
alter table outbox add column if not exists delivered_at timestamptz;
create index if not exists outbox_by_submission on outbox(submission_id, id desc);
create index if not exists outbox_waiting on outbox(next_at) where status='pending';
create index if not exists submissions_by_time on submissions(submitted_at desc);
create index if not exists sheets_by_folder on sheets(folder_id);
-- Office contact records for caregivers. They are linked to timesheets by a keyed hash of the name, and never change a timesheet.
create table if not exists caregivers(id uuid primary key, name_key text not null unique, info bytea not null, updated_at timestamptz not null default now());
-- Inactive clients and caregivers keep every record. Empty means active; otherwise the moment the office made them inactive.
alter table folders add column if not exists inactive_at timestamptz;
alter table caregivers add column if not exists inactive_at timestamptz;
create table if not exists office_prefs(id int primary key check(id=1), value jsonb not null);
-- Payroll. The open period keeps the office's own hours and notes. A finished payroll is one permanent record per pay period.
create table if not exists payroll_open(start date primary key, value bytea not null, updated_at timestamptz not null default now());
create table if not exists payroll_history(start date primary key, record bytea not null, finished_by bigint not null references admins, finished_at timestamptz not null);
-- Backups. The backup service writes these; the office page only reads them, or asks for one.
create table if not exists backup_runs(id bigserial primary key, kind text not null check(kind in('daily','manual','before-update','restore-test')), status text not null check(status in('requested','running','success','attention','failed')),
  started_at timestamptz not null default now(), finished_at timestamptz, message text not null default '', info jsonb not null default '{}');
create table if not exists backup_state(id int primary key check(id=1), seen_at timestamptz not null, next_at timestamptz not null, places jsonb not null);
-- The Recycle Bin. Deleted records wait here, complete and locked, until an administrator restores them or deletes them permanently.
create table if not exists bin(id uuid primary key, kind text not null check(kind in('timesheet','client','folder','caregiver','payroll')), ref uuid not null, by_id bigint not null, by_name text not null, at timestamptz not null, info bytea not null, data bytea not null);
create table if not exists bin_docs(submission_id uuid primary key, bin_id uuid not null references bin on delete cascade, pdf bytea not null, sha256 text not null);
create index if not exists bin_docs_by_bin on bin_docs(bin_id);
create table if not exists audit(id bigserial primary key, at timestamptz not null default now(), admin_id bigint, action text not null, target text, ip text);
create or replace function never_change() returns trigger language plpgsql as $$ begin
  if tg_op='DELETE' and tg_table_name in('submissions','documents','decisions','bin','bin_docs') and coalesce(current_setting('hts.delete', true),'')='on' then return old; end if; raise exception '% records are permanent', tg_table_name; end $$;
create or replace trigger keep_submissions before update or delete on submissions for each row execute function never_change();
create or replace trigger keep_documents before update or delete on documents for each row execute function never_change();
create or replace trigger keep_decisions before update or delete on decisions for each row execute function never_change();
create or replace trigger keep_bin before update or delete on bin for each row execute function never_change();
create or replace trigger keep_bin_docs before update or delete on bin_docs for each row execute function never_change();
create or replace trigger keep_payroll before update or delete on payroll_history for each row execute function never_change();
create or replace trigger keep_audit before update or delete on audit for each row execute function never_change();

-- Care requests and job applications from the website. Locked like every other record; removed 90 days after they were emailed.
create table if not exists messages(id uuid primary key, body bytea not null, status text not null default 'pending' check(status in('pending','sent')), attempts int not null default 0,
  next_at timestamptz not null default now(), created_at timestamptz not null default now(), sent_at timestamptz);
create index if not exists messages_waiting on messages(next_at) where status='pending';

-- Settings, and counters that slow down guessing.
create table if not exists config(k text primary key, v text not null);
create table if not exists rates(k text primary key, n int not null, until timestamptz not null);
alter table admins enable row level security;
alter table sessions enable row level security;
alter table resets enable row level security;
alter table folders enable row level security;
alter table spellings enable row level security;
alter table sheets enable row level security;
alter table submissions enable row level security;
alter table documents enable row level security;
alter table decisions enable row level security;
alter table outbox enable row level security;
alter table caregivers enable row level security;
alter table office_prefs enable row level security;
alter table payroll_open enable row level security;
alter table payroll_history enable row level security;
alter table backup_runs enable row level security;
alter table backup_state enable row level security;
alter table audit enable row level security;
alter table bin enable row level security;
alter table bin_docs enable row level security;
alter table config enable row level security;
alter table rates enable row level security;
alter table messages enable row level security;
set search_path=public;
