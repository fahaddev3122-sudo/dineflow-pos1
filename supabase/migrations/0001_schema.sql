-- DineFlow POS core schema.
-- Money = integer minor units (paisa). Quantities = numeric(14,3). Tax/service rates = basis points (1% = 100).
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  created_at timestamptz not null default now()
);
create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text not null default '',
  monthly_price_minor bigint not null check (monthly_price_minor >= 0),
  yearly_price_minor bigint not null check (yearly_price_minor >= 0),
  trial_days int not null default 14 check (trial_days between 0 and 365),
  max_branches int not null check (max_branches > 0),
  max_devices int not null check (max_devices > 0),
  max_users int not null check (max_users > 0),
  features text[] not null default '{}',
  active boolean not null default true,
  sort int not null default 0
);
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 100),
  business_type text not null default 'restaurant' check (business_type in ('restaurant','cafe','fast_food','bakery','grocery','retail')),
  status text not null default 'active' check (status in ('active','suspended')),
  currency text not null default 'PKR' check (length(currency) = 3),
  timezone text not null default 'Asia/Karachi',
  tax_bp int not null default 0 check (tax_bp between 0 and 10000),
  service_bp int not null default 0 check (service_bp between 0 and 3000),
  receipt_footer text not null default 'Thank you for your visit!',
  paper_width int not null default 80 check (paper_width in (58,80)),
  loyalty_per_point_minor bigint not null default 10000 check (loyalty_per_point_minor >= 0),
  modules text[] not null default '{tables,kitchen,inventory}',
  next_order_no bigint not null default 1,
  next_device_no int not null default 1,
  created_at timestamptz not null default now()
);
create table public.branches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  code text not null check (code ~ '^[A-Z0-9]{1,6}$'),
  address text, phone text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (business_id, id), unique (business_id, code)
);
create table public.permissions (key text primary key, label text not null);
create table public.roles (key text primary key, label text not null);
create table public.role_permissions (
  role_key text not null references public.roles(key) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  primary key (role_key, permission_key)
);
create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_key text not null references public.roles(key),
  branch_ids uuid[],               -- null = all branches
  permission_overrides jsonb not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (business_id, user_id)
);
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  email text not null check (email = lower(email) and email like '%_@_%'),
  role_key text not null references public.roles(key) check (role_key <> 'owner'),
  branch_ids uuid[],
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (business_id, email)
);
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references public.businesses(id) on delete cascade,
  plan_id uuid not null references public.plans(id),
  status text not null check (status in ('trialing','active','past_due','expired','canceled')),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly','yearly')),
  current_period_end timestamptz not null,
  updated_at timestamptz not null default now()
);
create table public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  amount_minor bigint not null check (amount_minor > 0),
  reference text,
  recorded_by uuid references public.profiles(id),
  paid_at timestamptz not null default now()
);
create table public.devices (
  id uuid primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  branch_id uuid not null,
  code text not null,
  name text not null default 'Terminal',
  active boolean not null default true,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (business_id, id), unique (business_id, code),
  foreign key (business_id, branch_id) references public.branches(business_id, id) on delete cascade
);
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  unique (business_id, id), unique (business_id, name)
);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  category_id uuid,
  name text not null,
  description text,
  sku text, barcode text, image_url text,
  unit text not null default 'pcs' check (unit in ('pcs','kg','g','l','ml','pack','dozen')),
  price_minor bigint not null check (price_minor >= 0),
  cost_minor bigint not null default 0 check (cost_minor >= 0),
  tax_bp int check (tax_bp between 0 and 10000),   -- null = business default
  track_stock boolean not null default false,
  available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, id), unique (business_id, sku), unique (business_id, barcode),
  foreign key (business_id, category_id) references public.categories(business_id, id) on delete set null (category_id)
);
create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  product_id uuid not null,
  name text not null,
  price_minor bigint not null check (price_minor >= 0),
  cost_minor bigint not null default 0 check (cost_minor >= 0),
  sku text, barcode text,
  unique (business_id, id), unique (business_id, barcode), unique (product_id, name),
  foreign key (business_id, product_id) references public.products(business_id, id) on delete cascade
);
create table public.modifiers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  product_id uuid,                 -- null = offered on every product
  kind text not null default 'addon' check (kind in ('addon','modifier')),
  name text not null,
  price_minor bigint not null default 0 check (price_minor >= 0),
  unique (business_id, id),
  foreign key (business_id, product_id) references public.products(business_id, id) on delete cascade
);
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null, phone text, email text, address text, notes text,
  order_count int not null default 0,
  total_spent_minor bigint not null default 0,
  loyalty_points int not null default 0,
  created_at timestamptz not null default now(),
  unique (business_id, id), unique (business_id, phone)
);
create table public.tables (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  branch_id uuid not null,
  number text not null,
  floor text not null default 'Main',
  capacity int not null default 4 check (capacity > 0),
  status text not null default 'available' check (status in ('available','occupied','reserved')),
  waiter_id uuid references public.profiles(id) on delete set null,
  unique (business_id, id), unique (branch_id, number),
  foreign key (business_id, branch_id) references public.branches(business_id, id) on delete cascade
);
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  branch_id uuid not null,
  device_id uuid,
  client_uuid uuid not null,
  payload_hash text not null,
  order_no bigint not null,
  receipt_no text not null,
  order_type text not null check (order_type in ('dine_in','takeaway','delivery')),
  status text not null check (status in ('open','paid','void')),
  table_id uuid, customer_id uuid,
  cashier_id uuid references public.profiles(id),
  note text,
  subtotal_minor bigint not null, discount_minor bigint not null, tax_minor bigint not null,
  service_minor bigint not null, total_minor bigint not null,
  cost_minor bigint not null default 0,
  client_created_at timestamptz not null,
  paid_at timestamptz,
  voided_at timestamptz, void_reason text,
  created_at timestamptz not null default now(),
  unique (business_id, id), unique (business_id, client_uuid), unique (business_id, order_no), unique (business_id, receipt_no),
  foreign key (business_id, branch_id) references public.branches(business_id, id),
  foreign key (business_id, table_id) references public.tables(business_id, id) on delete set null (table_id),
  foreign key (business_id, customer_id) references public.customers(business_id, id) on delete set null (customer_id)
);
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  order_id uuid not null,
  product_id uuid, variant_id uuid,
  name text not null, variant_name text,
  qty numeric(14,3) not null check (qty > 0),
  unit_price_minor bigint not null check (unit_price_minor >= 0),
  discount_minor bigint not null default 0,
  tax_bp int not null default 0,
  tax_minor bigint not null default 0,
  net_minor bigint not null,          -- after all discounts, before tax
  cost_minor bigint not null default 0,
  modifiers jsonb not null default '[]',
  note text,
  foreign key (business_id, order_id) references public.orders(business_id, id) on delete cascade
);
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  order_id uuid not null,
  client_uuid uuid not null,
  method text not null check (method in ('cash','card','bank','digital')),
  amount_minor bigint not null check (amount_minor >= 0),
  tendered_minor bigint,
  reference text,
  paid_at timestamptz not null,
  unique (business_id, client_uuid),
  foreign key (business_id, order_id) references public.orders(business_id, id) on delete cascade
);
create table public.kitchen_orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  branch_id uuid not null,
  order_id uuid not null unique,
  order_no bigint not null,
  label text not null,
  items jsonb not null,
  note text,
  status text not null default 'pending' check (status in ('pending','preparing','ready','completed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (business_id, order_id) references public.orders(business_id, id) on delete cascade
);
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null, phone text, email text, address text,
  created_at timestamptz not null default now(),
  unique (business_id, id)
);
create table public.ingredients (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  unit text not null default 'kg' check (unit in ('pcs','kg','g','l','ml','pack','dozen')),
  cost_minor bigint not null default 0 check (cost_minor >= 0),   -- cost per 1 unit
  low_stock numeric(14,3) not null default 0,
  product_id uuid unique,           -- set for directly stocked retail products
  created_at timestamptz not null default now(),
  unique (business_id, id),
  foreign key (business_id, product_id) references public.products(business_id, id) on delete set null (product_id)
);
create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  product_id uuid not null,
  variant_id uuid,
  ingredient_id uuid not null,
  qty numeric(14,3) not null check (qty > 0),
  unique nulls not distinct (product_id, variant_id, ingredient_id),
  foreign key (business_id, product_id) references public.products(business_id, id) on delete cascade,
  foreign key (business_id, variant_id) references public.product_variants(business_id, id) on delete cascade,
  foreign key (business_id, ingredient_id) references public.ingredients(business_id, id) on delete cascade
);
create table public.ingredient_stock (
  business_id uuid not null references public.businesses(id) on delete cascade,
  branch_id uuid not null,
  ingredient_id uuid not null,
  qty numeric(14,3) not null default 0,
  primary key (branch_id, ingredient_id),
  foreign key (business_id, branch_id) references public.branches(business_id, id) on delete cascade,
  foreign key (business_id, ingredient_id) references public.ingredients(business_id, id) on delete cascade
);
create table public.stock_batches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  branch_id uuid not null,
  ingredient_id uuid not null,
  batch_no text not null,
  production_date date,
  expiry_date date,
  initial_qty numeric(14,3) not null check (initial_qty > 0),
  remaining_qty numeric(14,3) not null,
  created_at timestamptz not null default now(),
  foreign key (business_id, branch_id) references public.branches(business_id, id) on delete cascade,
  foreign key (business_id, ingredient_id) references public.ingredients(business_id, id) on delete cascade
);
create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  branch_id uuid not null,
  ingredient_id uuid not null,
  kind text not null check (kind in ('sale','reversal','purchase','adjustment','wastage','production')),
  qty numeric(14,3) not null,         -- signed
  unit_cost_minor bigint not null default 0,
  order_id uuid,
  note text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  foreign key (business_id, branch_id) references public.branches(business_id, id) on delete cascade,
  -- no cascade: an item with stock history cannot be deleted
  foreign key (business_id, ingredient_id) references public.ingredients(business_id, id)
);
create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  branch_id uuid not null,
  supplier_id uuid,
  status text not null default 'ordered' check (status in ('ordered','received','cancelled')),
  total_minor bigint not null default 0,
  note text,
  created_at timestamptz not null default now(),
  received_at timestamptz,
  unique (business_id, id),
  foreign key (business_id, branch_id) references public.branches(business_id, id),
  foreign key (business_id, supplier_id) references public.suppliers(business_id, id) on delete set null (supplier_id)
);
create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  purchase_id uuid not null,
  ingredient_id uuid not null,
  qty numeric(14,3) not null check (qty > 0),
  unit_cost_minor bigint not null check (unit_cost_minor >= 0),
  foreign key (business_id, purchase_id) references public.purchases(business_id, id) on delete cascade,
  foreign key (business_id, ingredient_id) references public.ingredients(business_id, id)
);
create table public.cash_registers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  branch_id uuid not null,
  opened_by uuid references public.profiles(id),
  opened_at timestamptz not null default now(),
  opening_minor bigint not null check (opening_minor >= 0),
  closed_at timestamptz,
  counted_minor bigint,
  expected_minor bigint,
  unique (business_id, id),
  foreign key (business_id, branch_id) references public.branches(business_id, id)
);
create unique index one_open_register on public.cash_registers(branch_id) where closed_at is null;
create table public.cash_movements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  register_id uuid not null,
  direction text not null check (direction in ('in','out')),
  amount_minor bigint not null check (amount_minor > 0),
  reason text not null,
  created_at timestamptz not null default now(),
  foreign key (business_id, register_id) references public.cash_registers(business_id, id) on delete cascade
);
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  branch_id uuid not null,
  kind text not null default 'expense' check (kind in ('expense','supplier_payment')),
  category text not null default 'General',
  supplier_id uuid,
  amount_minor bigint not null check (amount_minor > 0),
  method text not null default 'cash' check (method in ('cash','card','bank','digital')),
  note text,
  spent_on date not null default current_date,
  created_at timestamptz not null default now(),
  foreign key (business_id, branch_id) references public.branches(business_id, id),
  foreign key (business_id, supplier_id) references public.suppliers(business_id, id) on delete set null (supplier_id)
);
create table public.sync_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  device_id uuid,
  client_uuid uuid,
  event text not null,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create table public.audit_logs (
  id bigint generated always as identity primary key,
  business_id uuid references public.businesses(id) on delete cascade,
  user_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 100),
  email text not null check (length(email) <= 200 and email like '%_@_%'),
  message text not null check (length(message) between 10 and 3000),
  created_at timestamptz not null default now()
);

create index on public.memberships(user_id);
create index on public.branches(business_id);
create index on public.products(business_id, category_id);
create index on public.customers(business_id, name);
create index on public.orders(business_id, branch_id, client_created_at);
create index on public.orders(business_id, status);
create index on public.order_items(order_id);
create index on public.order_items(business_id, product_id);
create index on public.payments(order_id);
create index on public.kitchen_orders(business_id, branch_id, status);
create index on public.inventory_movements(business_id, ingredient_id, created_at);
create index on public.stock_batches(branch_id, ingredient_id, expiry_date);
create index on public.expenses(business_id, spent_on);
create index on public.sync_events(business_id, created_at);
create index on public.audit_logs(business_id, created_at);
