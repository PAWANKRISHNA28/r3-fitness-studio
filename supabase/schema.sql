-- R3 Fitness Studio — Supabase Real-Time Sync Schema (Matched to Live Project)
-- Safe to run in your Supabase SQL Editor (idempotent).

-- 1. Members Table
create table if not exists public.members (
  id text primary key,
  name text not null,
  status text default 'Active',
  gender text default 'Male',
  phone text not null,
  email text,
  dob text,
  plan_name text not null,
  fee_inr numeric not null default 0,
  start_date text not null,
  expiry_date text not null,
  created_at timestamptz not null default now()
);

-- Idempotent column check for existing members tables
alter table public.members add column if not exists status text default 'Active';
alter table public.members add column if not exists gender text default 'Male';

-- 2. Payment Receipts Table
create table if not exists public.payment_receipts (
  receipt_no text primary key,
  member_id text not null,
  client_name text not null,
  phone text not null,
  email text,
  plan_name text not null,
  validity_period text,
  sub_total numeric not null default 0,
  discount numeric not null default 0,
  total_paid numeric not null default 0,
  payment_method text not null default 'UPI / GPay',
  payment_status text not null default 'PAID',
  receipt_date text,
  custom_notes text,
  created_at timestamptz not null default now()
);

-- 3. Reminder & Receipt Audit Logs Table
create table if not exists public.reminder_logs (
  id text primary key,
  member_id text not null,
  member_name text not null,
  phone text not null,
  template_type text not null,
  sent_at timestamptz not null default now()
);

-- 4. Studio Settings Table (Singleton id = 1)
create table if not exists public.studio_settings (
  id integer primary key default 1 check (id = 1),
  gym_name text not null default 'R3 Fitness Studio',
  upi_id text not null default '',
  admin_pin text not null default '202600',
  pre_expiry_template text default '',
  overdue_template text default '',
  birthday_template text default '',
  festival_template text default '',
  whatsapp_dispatch_mode text default 'web',
  updated_at timestamptz not null default now()
);

-- Idempotent column check for existing studio_settings tables
alter table public.studio_settings add column if not exists whatsapp_dispatch_mode text default 'web';

-- Seed default settings row if absent
insert into public.studio_settings (id, gym_name, admin_pin)
values (1, 'R3 Fitness Studio', '202600')
on conflict (id) do nothing;

-- Enable Row Level Security
alter table public.members enable row level security;
alter table public.payment_receipts enable row level security;
alter table public.reminder_logs enable row level security;
alter table public.studio_settings enable row level security;

-- Idempotent Studio Policies
drop policy if exists "Allow studio access on members" on public.members;
create policy "Allow studio access on members"
  on public.members for all using (true) with check (true);

drop policy if exists "Allow studio access on payment_receipts" on public.payment_receipts;
create policy "Allow studio access on payment_receipts"
  on public.payment_receipts for all using (true) with check (true);

drop policy if exists "Allow studio access on reminder_logs" on public.reminder_logs;
create policy "Allow studio access on reminder_logs"
  on public.reminder_logs for all using (true) with check (true);

drop policy if exists "Allow studio access on studio_settings" on public.studio_settings;
create policy "Allow studio access on studio_settings"
  on public.studio_settings for all using (true) with check (true);

-- Enable Supabase Realtime replication for multi-device instant sync (idempotent)
do $$
begin
  alter publication supabase_realtime add table public.members;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.payment_receipts;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.reminder_logs;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.studio_settings;
exception when duplicate_object then null;
end $$;

-- 5. Supabase Storage: 'receipts' Public Bucket & Policies
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', true)
on conflict (id) do update set public = true;

-- Idempotent Storage Access Policies for Receipts
drop policy if exists "Public Access to Receipts" on storage.objects;
create policy "Public Access to Receipts"
  on storage.objects for select
  using (bucket_id = 'receipts');

drop policy if exists "Allow receipt uploads" on storage.objects;
create policy "Allow receipt uploads"
  on storage.objects for insert
  with check (bucket_id = 'receipts');

drop policy if exists "Allow receipt updates" on storage.objects;
create policy "Allow receipt updates"
  on storage.objects for update
  using (bucket_id = 'receipts');

