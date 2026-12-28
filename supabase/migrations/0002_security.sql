-- Authorisation helpers, integrity triggers and Row Level Security.
create or replace function public.is_super_admin() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from platform_admins where user_id = auth.uid()) $$;

create or replace function public.is_member(bid uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from memberships m join businesses b on b.id=m.business_id
     where m.business_id=bid and m.user_id=auth.uid() and m.active) $$;

create or replace function public.has_perm(bid uuid, perm text) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from memberships m where m.business_id=bid and m.user_id=auth.uid() and m.active and (
     m.role_key='owner' or coalesce((m.permission_overrides->>perm)::boolean,
       exists(select 1 from role_permissions rp where rp.role_key=m.role_key and rp.permission_key=perm)))) $$;

create or replace function public.can_branch(bid uuid, br uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from memberships m where m.business_id=bid and m.user_id=auth.uid() and m.active
     and (m.branch_ids is null or br = any(m.branch_ids))) $$;

create or replace function public.biz_live(bid uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from businesses b join subscriptions s on s.business_id=b.id
     where b.id=bid and b.status='active' and s.status in ('trialing','active') and s.current_period_end > now()) $$;

create or replace function public.has_feature(bid uuid, f text) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from subscriptions s join plans p on p.id=s.plan_id where s.business_id=bid and f = any(p.features)) $$;

-- Profile for every auth user.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into profiles(id,email,full_name) values (new.id, lower(new.email), new.raw_user_meta_data->>'full_name')
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.audit_row() returns trigger language plpgsql security definer set search_path=public as $$
declare r jsonb := to_jsonb(case when tg_op='DELETE' then old else new end);
begin
  -- Skip when the whole business is being removed (cascade).
  if not exists(select 1 from businesses where id=(r->>'business_id')::uuid) then return null; end if;
  insert into audit_logs(business_id,user_id,action,entity,entity_id)
  values ((r->>'business_id')::uuid, auth.uid(), lower(tg_op), tg_table_name, r->>'id');
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['products','memberships','invitations','branches','expenses','purchases','cash_registers','customers'] loop
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.audit_row()', t);
  end loop;
end $$;

create or replace function public.enforce_branch_limit() returns trigger language plpgsql security definer set search_path=public as $$
declare lim int; n int;
begin
  perform 1 from businesses where id=new.business_id for update;
  select p.max_branches into lim from subscriptions s join plans p on p.id=s.plan_id where s.business_id=new.business_id;
  select count(*) into n from branches where business_id=new.business_id and active and id<>new.id;
  if new.active and lim is not null and n >= lim then raise exception 'Your plan allows % branch(es). Upgrade to add more.', lim; end if;
  return new;
end $$;
create trigger branch_limit before insert or update of active on public.branches for each row execute function public.enforce_branch_limit();

-- Only owners may create owners or grant per-user permission overrides; the last owner cannot be removed.
create or replace function public.guard_membership() returns trigger language plpgsql security definer set search_path=public as $$
declare actor_owner boolean; bid uuid := coalesce(new.business_id, old.business_id);
begin
  if auth.uid() is null or not exists(select 1 from businesses where id=bid) then return coalesce(new,old); end if;
  -- The very first membership of a new business is its owner (register_business).
  if tg_op='INSERT' and not exists(select 1 from memberships where business_id=bid) then return new; end if;
  select exists(select 1 from memberships where business_id=bid and user_id=auth.uid() and role_key='owner' and active) into actor_owner;
  if not actor_owner and tg_op <> 'INSERT' and old.role_key='owner' then raise exception 'Only an owner can change an owner'; end if;
  if not actor_owner and tg_op <> 'DELETE' and (new.role_key='owner' or new.permission_overrides <> '{}'::jsonb
      or (tg_op='UPDATE' and new.user_id=auth.uid())) then
    -- invitation acceptance inserts the caller's own non-owner membership and is allowed
    raise exception 'Only an owner can make this change';
  end if;
  if tg_op='UPDATE' and new.permission_overrides <> old.permission_overrides and new.permission_overrides <> '{}'::jsonb
     and not has_feature(bid,'advanced_permissions') then
    raise exception 'Per-person permissions need a plan with advanced permissions';
  end if;
  if tg_op <> 'INSERT' and old.role_key='owner' and old.active and (tg_op='DELETE' or new.role_key<>'owner' or not new.active)
     and not exists(select 1 from memberships where business_id=bid and role_key='owner' and active and id<>old.id) then
    raise exception 'A business must keep at least one owner';
  end if;
  return coalesce(new,old);
end $$;
create trigger membership_guard before insert or update or delete on public.memberships for each row execute function public.guard_membership();

-- Retail "track stock" products get a 1:1 stock item and recipe.
create or replace function public.sync_tracked_product() returns trigger language plpgsql security definer set search_path=public as $$
declare ing uuid;
begin
  if new.track_stock then
    insert into ingredients(business_id,name,unit,cost_minor,product_id)
    values (new.business_id,new.name,new.unit,new.cost_minor,new.id)
    on conflict (product_id) do update set name=excluded.name, unit=excluded.unit
    returning id into ing;
    insert into recipes(business_id,product_id,ingredient_id,qty) values (new.business_id,new.id,ing,1) on conflict do nothing;
  elsif tg_op='UPDATE' and old.track_stock then
    delete from recipes where product_id=new.id and ingredient_id in (select id from ingredients where product_id=new.id);
  end if;
  return new;
end $$;
create trigger tracked_product after insert or update of track_stock,name,unit on public.products for each row execute function public.sync_tracked_product();

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();

-- Loyalty totals always start at zero; only paid orders change them.
create or replace function public.reset_customer_totals() returns trigger language plpgsql as
$$ begin new.order_count=0; new.total_spent_minor=0; new.loyalty_points=0; return new; end $$;
create trigger customer_totals before insert on public.customers for each row execute function public.reset_customer_totals();

create or replace function public.check_cash_movement() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if not exists(select 1 from cash_registers r where r.id=new.register_id and r.closed_at is null and can_branch(r.business_id,r.branch_id)) then
    raise exception 'This register is closed or not yours'; end if;
  return new;
end $$;
create trigger cash_movement_check before insert on public.cash_movements for each row execute function public.check_cash_movement();

create or replace function public.check_recipe_variant() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.variant_id is not null and not exists(select 1 from product_variants v where v.id=new.variant_id and v.product_id=new.product_id) then
    raise exception 'That variant belongs to a different product'; end if;
  return new;
end $$;
create trigger recipe_variant_check before insert or update on public.recipes for each row execute function public.check_recipe_variant();

-- Row Level Security ---------------------------------------------------------
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname='public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Generic tenant policies: (table, read permission, write permission, branch scoped, plan feature)
do $$
declare r record; rd text; wr text;
begin
  for r in select * from (values
    ('categories',null,'menu.manage',false,null),
    ('products',null,'menu.manage',false,null),
    ('product_variants',null,'menu.manage',false,null),
    ('modifiers',null,'menu.manage',false,null),
    ('customers','customers.view','customers.manage',false,null),
    ('tables','tables.view','tables.manage',true,null),
    ('suppliers','inventory.view','inventory.manage',false,'inventory'),
    ('ingredients','inventory.view','inventory.manage',false,'inventory'),
    ('recipes','inventory.view','inventory.manage',false,'inventory'),
    ('ingredient_stock','inventory.view',null,true,null),
    ('stock_batches','inventory.view',null,true,null),
    ('inventory_movements','inventory.view',null,true,null),
    ('purchases','inventory.view','inventory.manage',true,'inventory'),
    ('purchase_items','inventory.view','inventory.manage',false,'inventory'),
    ('orders','orders.view',null,true,null),
    ('order_items','orders.view',null,false,null),
    ('payments','orders.view',null,false,null),
    ('kitchen_orders','kitchen.view',null,true,null),
    ('cash_registers','cash.manage',null,true,null),
    ('cash_movements','cash.manage','cash.manage',false,null),
    ('expenses','expenses.manage','expenses.manage',true,null),
    ('sync_events','orders.view',null,false,null),
    ('devices',null,'settings.manage',true,null),
    ('invitations','staff.manage','staff.manage',false,'employees')
  ) as x(tbl,read_perm,write_perm,scoped,feature) loop
    rd := 'public.is_member(business_id)';
    if r.read_perm is not null then rd := format('public.has_perm(business_id,%L)', r.read_perm); end if;
    if r.scoped then rd := rd || ' and public.can_branch(business_id,branch_id)'; end if;
    execute format('create policy tenant_read on public.%I for select to authenticated using (%s)', r.tbl, rd);
    if r.write_perm is not null then
      wr := format('public.has_perm(business_id,%L) and public.biz_live(business_id)', r.write_perm);
      if r.scoped then wr := wr || ' and public.can_branch(business_id,branch_id)'; end if;
      if r.feature is not null then wr := wr || format(' and public.has_feature(business_id,%L)', r.feature); end if;
      execute format('create policy tenant_insert on public.%I for insert to authenticated with check (%s)', r.tbl, wr);
      execute format('create policy tenant_update on public.%I for update to authenticated using (%s) with check (%s)', r.tbl, wr, wr);
      execute format('create policy tenant_delete on public.%I for delete to authenticated using (%s)', r.tbl, wr);
    end if;
  end loop;
end $$;

create policy own_profile on public.profiles for select to authenticated using (
  id = auth.uid() or public.is_super_admin() or exists(select 1 from public.memberships m where m.user_id=profiles.id and public.is_member(m.business_id)));
create policy own_profile_update on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
create policy admin_self on public.platform_admins for select to authenticated using (user_id=auth.uid());
create policy settings_read on public.platform_settings for select to anon, authenticated using (true);
create policy settings_admin on public.platform_settings for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
create policy plans_read on public.plans for select to anon, authenticated using (active or public.is_super_admin());
create policy plans_admin on public.plans for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
create policy permissions_read on public.permissions for select to authenticated using (true);
create policy roles_read on public.roles for select to authenticated using (true);
create policy role_permissions_read on public.role_permissions for select to authenticated using (true);
create policy business_read on public.businesses for select to authenticated using (public.is_member(id) or public.is_super_admin());
create policy business_update on public.businesses for update to authenticated using (public.has_perm(id,'settings.manage') and public.biz_live(id))
  with check (public.has_perm(id,'settings.manage'));
create policy branches_read on public.branches for select to authenticated using (public.is_member(business_id));
create policy branches_insert on public.branches for insert to authenticated with check (public.has_perm(business_id,'branches.manage') and public.biz_live(business_id));
create policy branches_update on public.branches for update to authenticated using (public.has_perm(business_id,'branches.manage') and public.biz_live(business_id))
  with check (public.has_perm(business_id,'branches.manage'));
create policy memberships_read on public.memberships for select to authenticated using (user_id=auth.uid() or public.has_perm(business_id,'staff.manage'));
create policy memberships_update on public.memberships for update to authenticated using (public.has_perm(business_id,'staff.manage') and public.biz_live(business_id))
  with check (public.has_perm(business_id,'staff.manage'));
create policy memberships_delete on public.memberships for delete to authenticated using (public.has_perm(business_id,'staff.manage'));
create policy subscription_read on public.subscriptions for select to authenticated using (public.is_member(business_id) or public.is_super_admin());
create policy sub_payments_read on public.subscription_payments for select to authenticated using (public.has_perm(business_id,'settings.manage') or public.is_super_admin());
create policy audit_read on public.audit_logs for select to authenticated using (public.is_super_admin() or public.has_perm(business_id,'staff.manage'));
create policy contact_admin on public.contact_messages for select to authenticated using (public.is_super_admin());

-- Column-level protection: tenants may never edit status, counters or computed totals.
revoke update on public.businesses, public.profiles, public.customers, public.devices from anon, authenticated;
grant update (name,business_type,currency,timezone,tax_bp,service_bp,receipt_footer,paper_width,loyalty_per_point_minor,modules) on public.businesses to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant update (name,phone,email,address,notes) on public.customers to authenticated;
grant update (name,active) on public.devices to authenticated;
-- Devices are only created through register_device (plan limits). Money and stock only through RPCs.
revoke insert on public.devices from anon, authenticated;
revoke insert, update, delete on public.orders, public.order_items, public.payments, public.kitchen_orders,
  public.inventory_movements, public.ingredient_stock, public.stock_batches, public.cash_registers, public.purchases, public.purchase_items from anon, authenticated;
revoke update, delete on public.cash_movements from anon, authenticated;
