-- Business logic. Every write to money or stock goes through these SECURITY DEFINER functions.

create or replace function public.register_business(p_name text, p_type text, p_branch text default 'Main Branch', p_plan text default 'professional')
returns uuid language plpgsql security definer set search_path=public as $$
declare bid uuid; br uuid; pl plans%rowtype; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first'; end if;
  perform pg_advisory_xact_lock(hashtext(uid::text));
  if exists(select 1 from memberships where user_id=uid and role_key='owner') then
    raise exception 'This account already owns a business';
  end if;
  select * into pl from plans where code=p_plan and active;
  if not found then select * into pl from plans where active order by sort limit 1; end if;
  insert into businesses(name,business_type,modules) values (trim(p_name), p_type,
    case when p_type in ('grocery','retail') then array['inventory','batches']
         when p_type='bakery' then array['inventory','batches','kitchen']
         else array['tables','kitchen','inventory'] end) returning id into bid;
  insert into subscriptions(business_id,plan_id,status,current_period_end)
    values (bid, pl.id, 'trialing', now() + make_interval(days => pl.trial_days));
  insert into branches(business_id,name,code) values (bid, coalesce(nullif(trim(p_branch),''),'Main Branch'), 'MAIN') returning id into br;
  insert into memberships(business_id,user_id,role_key) values (bid, uid, 'owner');
  insert into audit_logs(business_id,user_id,action,entity,entity_id) values (bid,uid,'register','businesses',bid::text);
  return bid;
end $$;

create or replace function public.accept_invitations() returns int language plpgsql security definer set search_path=public as $$
declare i invitations%rowtype; n int := 0; em text; lim int; used int;
begin
  -- Only a verified email address may claim an invitation.
  select lower(email) into em from auth.users where id=auth.uid() and email_confirmed_at is not null;
  if em is null then return 0; end if;
  for i in select * from invitations where email=em and accepted_at is null for update loop
    perform 1 from businesses where id=i.business_id for update;
    select p.max_users into lim from subscriptions s join plans p on p.id=s.plan_id where s.business_id=i.business_id;
    select count(*) into used from memberships where business_id=i.business_id and active;
    continue when used >= lim or not biz_live(i.business_id);
    insert into memberships(business_id,user_id,role_key,branch_ids) values (i.business_id, auth.uid(), i.role_key, i.branch_ids)
      on conflict (business_id,user_id) do nothing;
    update invitations set accepted_at=now() where id=i.id;
    n := n+1;
  end loop;
  return n;
end $$;

create or replace function public.register_device(p_business uuid, p_branch uuid, p_device uuid, p_name text default 'Terminal')
returns text language plpgsql security definer set search_path=public as $$
declare d devices%rowtype; lim int; n int; no int; c text;
begin
  if not (has_perm(p_business,'pos.sell') and can_branch(p_business,p_branch)) then raise exception 'Not allowed' using errcode='42501'; end if;
  perform 1 from businesses where id=p_business for update;
  select * into d from devices where business_id=p_business and id=p_device;
  if found then
    if not d.active then raise exception 'This device has been deactivated'; end if;
    update devices set last_seen_at=now(), branch_id=p_branch where id=p_device;
    return d.code;
  end if;
  if not biz_live(p_business) then raise exception 'Subscription is not active'; end if;
  select p.max_devices into lim from subscriptions s join plans p on p.id=s.plan_id where s.business_id=p_business;
  select count(*) into n from devices where business_id=p_business and active;
  if n >= lim then raise exception 'Device limit (%) reached. Deactivate a device or upgrade.', lim; end if;
  update businesses set next_device_no=next_device_no+1 where id=p_business returning next_device_no-1 into no;
  c := 'D' || lpad(no::text,2,'0');
  insert into devices(id,business_id,branch_id,code,name) values (p_device,p_business,p_branch,c,left(p_name,60));
  return c;
end $$;

-- Stock ledger: single entry point. Keeps balances and consumes batches first-expiry-first-out.
create or replace function public._move_stock(p_business uuid, p_branch uuid, p_ing uuid, p_kind text, p_qty numeric, p_cost bigint, p_order uuid, p_note text)
returns numeric language plpgsql security definer set search_path=public as $$
declare bal numeric; left_qty numeric; b record; take numeric;
begin
  insert into inventory_movements(business_id,branch_id,ingredient_id,kind,qty,unit_cost_minor,order_id,note,created_by)
    values (p_business,p_branch,p_ing,p_kind,p_qty,coalesce(p_cost,0),p_order,p_note,auth.uid());
  insert into ingredient_stock(business_id,branch_id,ingredient_id,qty) values (p_business,p_branch,p_ing,p_qty)
    on conflict (branch_id,ingredient_id) do update set qty=ingredient_stock.qty+excluded.qty returning qty into bal;
  if p_qty < 0 then
    left_qty := -p_qty;
    for b in select id, remaining_qty from stock_batches where branch_id=p_branch and ingredient_id=p_ing and remaining_qty>0
             order by expiry_date nulls last, created_at for update loop
      exit when left_qty <= 0;
      take := least(b.remaining_qty, left_qty);
      update stock_batches set remaining_qty=remaining_qty-take where id=b.id;
      left_qty := left_qty - take;
    end loop;
  end if;
  return bal;
end $$;

create or replace function public._consume_order(p_order uuid) returns void language plpgsql security definer set search_path=public as $$
declare o orders%rowtype; r record; bal numeric;
begin
  select * into o from orders where id=p_order;
  if not has_feature(o.business_id,'inventory') then return; end if;
  for r in
    select rc.ingredient_id, sum(rc.qty*oi.qty) q, i.cost_minor, i.name
    from order_items oi
    join lateral (
      -- variant-specific recipe wins over the product-level recipe
      select * from recipes x where x.product_id=oi.product_id and (x.variant_id=oi.variant_id
        or (x.variant_id is null and not exists(select 1 from recipes y where y.product_id=oi.product_id and y.variant_id=oi.variant_id)))
    ) rc on true
    join ingredients i on i.id=rc.ingredient_id
    where oi.order_id=p_order group by rc.ingredient_id, i.cost_minor, i.name
  loop
    bal := _move_stock(o.business_id,o.branch_id,r.ingredient_id,'sale',-round(r.q,3),r.cost_minor,o.id,null);
    if bal < 0 then
      insert into sync_events(business_id,device_id,client_uuid,event,detail)
      values (o.business_id,o.device_id,o.client_uuid,'negative_stock',jsonb_build_object('ingredient',r.name,'balance',bal,'receipt',o.receipt_no));
    end if;
  end loop;
end $$;

create or replace function public._add_payments(p_order uuid, p_payments jsonb, p_at timestamptz) returns void
language plpgsql security definer set search_path=public as $$
declare o orders%rowtype; p jsonb; s bigint := 0; pts int; per bigint;
begin
  select * into o from orders where id=p_order for update;
  for p in select * from jsonb_array_elements(p_payments) loop
    if (p->>'amount_minor')::bigint < 0 then raise exception 'INVALID: negative payment'; end if;
    insert into payments(business_id,order_id,client_uuid,method,amount_minor,tendered_minor,reference,paid_at)
    values (o.business_id,o.id,(p->>'client_uuid')::uuid,p->>'method',(p->>'amount_minor')::bigint,
            (p->>'tendered_minor')::bigint, left(p->>'reference',100), p_at);
    s := s + (p->>'amount_minor')::bigint;
  end loop;
  if s <> o.total_minor then raise exception 'INVALID: payments (%) do not equal total (%)', s, o.total_minor; end if;
  update orders set status='paid', paid_at=p_at where id=o.id;
  perform _consume_order(o.id);
  if o.customer_id is not null then
    select loyalty_per_point_minor into per from businesses where id=o.business_id;
    pts := case when per>0 then (o.total_minor/per)::int else 0 end;
    update customers set order_count=order_count+1, total_spent_minor=total_spent_minor+o.total_minor, loyalty_points=loyalty_points+pts
      where id=o.customer_id;
  end if;
end $$;

-- Idempotent order creation used by both online and offline sales.
create or replace function public.create_order(p jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare
  bid uuid := (p->>'business_id')::uuid; br uuid := (p->>'branch_id')::uuid; cu uuid := (p->>'client_uuid')::uuid;
  dev uuid := (p->>'device_id')::uuid; h text := encode(sha256(convert_to((p - 'synced_at')::text,'UTF8')),'hex');
  o orders%rowtype; at timestamptz := least(coalesce((p->>'created_at')::timestamptz, now()), now());
  it jsonb; sub numeric := 0; disc bigint; svc_bp int := coalesce((p->>'service_bp')::int,0);
  cum numeric := 0; prev numeric := 0; alloc numeric; gross numeric; ld numeric; net numeric; tax numeric; taxsum numeric := 0;
  svc numeric; tot numeric; oid uuid := gen_random_uuid(); ono bigint; pid uuid; vid uuid; cost bigint; qty numeric; catalog bigint;
  cost_total numeric := 0; any_disc boolean; kitchen boolean; s subscriptions%rowtype; tbl uuid; cust uuid; label text;
  conflicts jsonb := '[]';
begin
  if not (has_perm(bid,'pos.sell') and can_branch(bid,br)) then raise exception 'Not allowed' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(bid::text||cu::text,0));
  select * into o from orders where business_id=bid and client_uuid=cu;
  if found then
    if o.payload_hash <> h then
      insert into sync_events(business_id,device_id,client_uuid,event,detail) values (bid,dev,cu,'duplicate_uuid_mismatch',jsonb_build_object('payload',p));
      return jsonb_build_object('id',o.id,'order_no',o.order_no,'duplicate',true,'mismatch',true);
    end if;
    return jsonb_build_object('id',o.id,'order_no',o.order_no,'duplicate',true);
  end if;

  -- Sales made while the subscription was valid are still accepted up to 7 days after expiry.
  if not biz_live(bid) then
    select * into s from subscriptions where business_id=bid;
    if not (exists(select 1 from businesses where id=bid and status='active')
            and at <= s.current_period_end and now() <= s.current_period_end + interval '7 days') then
      raise exception 'Subscription is not active';
    end if;
  end if;
  if not exists(select 1 from devices where business_id=bid and id=dev and active) then raise exception 'INVALID: unknown or deactivated device'; end if;
  if jsonb_array_length(coalesce(p->'items','[]')) not between 1 and 200 then raise exception 'INVALID: order needs 1-200 items'; end if;
  if svc_bp not between 0 and 3000 then raise exception 'INVALID: service charge'; end if;

  any_disc := coalesce((p->>'discount_minor')::bigint,0) > 0
    or exists(select 1 from jsonb_array_elements(p->'items') x where coalesce((x->>'discount_minor')::bigint,0) > 0);
  if any_disc and not has_perm(bid,'pos.discount') then raise exception 'You are not allowed to give discounts' using errcode='42501'; end if;

  for it in select * from jsonb_array_elements(p->'items') loop
    qty := (it->>'qty_milli')::numeric / 1000;
    if qty <= 0 or (it->>'unit_price_minor')::bigint < 0 or coalesce((it->>'tax_bp')::int,0) not between 0 and 10000 then
      raise exception 'INVALID: bad line item'; end if;
    gross := round((it->>'unit_price_minor')::numeric * (it->>'qty_milli')::numeric / 1000);
    ld := coalesce((it->>'discount_minor')::numeric,0);
    if ld < 0 or ld > gross then raise exception 'INVALID: line discount'; end if;
    sub := sub + gross - ld;
  end loop;
  disc := coalesce((p->>'discount_minor')::bigint,0);
  if disc < 0 or disc > sub then raise exception 'INVALID: order discount'; end if;

  -- Optional links: if the record no longer exists, keep the sale and log a conflict.
  select id into tbl from tables where business_id=bid and branch_id=br and id=(p->>'table_id')::uuid;
  if tbl is null and p->>'table_id' is not null then conflicts := conflicts || '["table_missing"]'; end if;
  select id into cust from customers where business_id=bid and id=(p->>'customer_id')::uuid;
  if cust is null and p->>'customer_id' is not null then conflicts := conflicts || '["customer_missing"]'; end if;

  update businesses set next_order_no=next_order_no+1 where id=bid returning next_order_no-1 into ono;
  insert into orders(id,business_id,branch_id,device_id,client_uuid,payload_hash,order_no,receipt_no,order_type,status,table_id,customer_id,
    cashier_id,note,subtotal_minor,discount_minor,tax_minor,service_minor,total_minor,client_created_at)
  values (oid,bid,br,dev,cu,h,ono,p->>'receipt_no',p->>'order_type','open',tbl,cust,
    -- keep the cashier who made an offline sale, even if a colleague's session uploads it
    coalesce((select user_id from memberships where business_id=bid and user_id=(p->>'cashier_id')::uuid), auth.uid()),left(p->>'note',500),sub,disc,0,0,0,at);

  for it in select * from jsonb_array_elements(p->'items') loop
    select id, price_minor, cost_minor into pid, catalog, cost from products where business_id=bid and id=(it->>'product_id')::uuid;
    if not found then pid := null; catalog := null; cost := 0; conflicts := conflicts || to_jsonb('product_missing:'||(it->>'name')); end if;
    vid := null;
    if pid is not null and it->>'variant_id' is not null then
      select id, price_minor, cost_minor into vid, catalog, cost from product_variants where business_id=bid and product_id=pid and id=(it->>'variant_id')::uuid;
      if not found then vid := null; catalog := null; cost := 0; conflicts := conflicts || '["variant_missing"]'; end if;
    end if;
    -- recipe cost overrides the manual cost price
    select coalesce(round(sum(rc.qty*i.cost_minor))::bigint, cost) into cost from recipes rc join ingredients i on i.id=rc.ingredient_id
      where rc.product_id=pid and (rc.variant_id=vid or (rc.variant_id is null and not exists(
        select 1 from recipes y where y.product_id=pid and y.variant_id=vid)));
    if catalog is not null and catalog + coalesce((select sum((m->>'price_minor')::bigint) from jsonb_array_elements(coalesce(it->'modifiers','[]')) m),0)
       <> (it->>'unit_price_minor')::bigint then
      conflicts := conflicts || to_jsonb('price_differs:'||(it->>'name'));
    end if;
    qty := (it->>'qty_milli')::numeric / 1000;
    gross := round((it->>'unit_price_minor')::numeric * (it->>'qty_milli')::numeric / 1000);
    ld := coalesce((it->>'discount_minor')::numeric,0);
    net := gross - ld;
    cum := cum + net;
    alloc := case when sub > 0 then round(disc * cum / sub) else 0 end;
    net := net - (alloc - prev); prev := alloc;
    tax := round(net * coalesce((it->>'tax_bp')::int,0) / 10000);
    taxsum := taxsum + tax;
    cost_total := cost_total + round(coalesce(cost,0)*qty);
    insert into order_items(business_id,order_id,product_id,variant_id,name,variant_name,qty,unit_price_minor,discount_minor,tax_bp,tax_minor,net_minor,cost_minor,modifiers,note)
    values (bid,oid,pid,vid,left(it->>'name',200),it->>'variant_name',qty,(it->>'unit_price_minor')::bigint,ld,
      coalesce((it->>'tax_bp')::int,0),tax,net,round(coalesce(cost,0)*qty),coalesce(it->'modifiers','[]'),left(it->>'note',300));
  end loop;

  svc := round((sub - disc) * svc_bp / 10000);
  tot := sub - disc + taxsum + svc;
  if tot <> (p->>'total_minor')::numeric then raise exception 'INVALID: total mismatch (server %, device %)', tot, p->>'total_minor'; end if;
  update orders set tax_minor=taxsum, service_minor=svc, total_minor=tot, cost_minor=cost_total where id=oid;

  if jsonb_array_length(coalesce(p->'payments','[]')) > 0 then
    perform _add_payments(oid, p->'payments', at);
  elsif tbl is not null then
    update tables set status='occupied' where id=tbl;
  end if;

  select 'kitchen' = any(modules) into kitchen from businesses where id=bid;
  if kitchen then
    label := case p->>'order_type' when 'dine_in' then 'Dine-in' when 'delivery' then 'Delivery' else 'Takeaway' end
      || coalesce(' · Table ' || (select number from tables where id=tbl), '');
    insert into kitchen_orders(business_id,branch_id,order_id,order_no,label,note,created_at,items)
    select bid,br,oid,ono,label,left(p->>'note',500),at,
      jsonb_agg(jsonb_build_object('name',x->>'name','variant',x->>'variant_name','qty',(x->>'qty_milli')::numeric/1000,'note',x->>'note',
        'modifiers',(select coalesce(jsonb_agg(m->>'name'),'[]') from jsonb_array_elements(coalesce(x->'modifiers','[]')) m)))
    from jsonb_array_elements(p->'items') x;
  end if;

  if jsonb_array_length(conflicts) > 0 then
    insert into sync_events(business_id,device_id,client_uuid,event,detail)
    values (bid,dev,cu,'conflict',jsonb_build_object('receipt',p->>'receipt_no','issues',conflicts));
  end if;
  insert into sync_events(business_id,device_id,client_uuid,event,detail) values (bid,dev,cu,'order_synced',jsonb_build_object('receipt',p->>'receipt_no'));
  insert into audit_logs(business_id,user_id,action,entity,entity_id,detail) values (bid,auth.uid(),'create','orders',oid::text,jsonb_build_object('total',tot));
  return jsonb_build_object('id',oid,'order_no',ono,'duplicate',false,'conflicts',conflicts);
end $$;

create or replace function public._free_table(p_table uuid) returns void language sql security definer set search_path=public as
$$ update tables set status='available' where id=p_table and status='occupied' and not exists(select 1 from orders where table_id=p_table and status='open') $$;

-- Pay an open (sent-to-kitchen) order. Idempotent on the payment client_uuid values.
create or replace function public.settle_order(p jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare bid uuid := (p->>'business_id')::uuid; o orders%rowtype;
begin
  select * into o from orders where business_id=bid and client_uuid=(p->>'order_client_uuid')::uuid for update;
  if not found then raise exception 'ORDER_NOT_SYNCED'; end if;
  if not (has_perm(bid,'pos.sell') and can_branch(bid,o.branch_id)) then raise exception 'Not allowed' using errcode='42501'; end if;
  if o.status='paid' then
    if exists(select 1 from payments where business_id=bid and order_id=o.id and client_uuid=(p->'payments'->0->>'client_uuid')::uuid) then
      return jsonb_build_object('id',o.id,'duplicate',true);
    end if;
    insert into sync_events(business_id,client_uuid,event,detail) values (bid,o.client_uuid,'double_settlement',p);
    raise exception 'INVALID: order % was already paid on another device. Check cash and refund if collected twice.', o.receipt_no;
  end if;
  if o.status='void' then raise exception 'INVALID: order % was voided', o.receipt_no; end if;
  perform _add_payments(o.id, p->'payments', least(coalesce((p->>'paid_at')::timestamptz,now()),now()));
  perform _free_table(o.table_id);
  return jsonb_build_object('id',o.id,'duplicate',false);
end $$;

create or replace function public.void_order(p_order uuid, p_reason text) returns void language plpgsql security definer set search_path=public as $$
declare o orders%rowtype; m record; per bigint;
begin
  select * into o from orders where id=p_order for update;
  if not found or not (has_perm(o.business_id,'pos.void') and can_branch(o.business_id,o.branch_id)) then raise exception 'Not allowed' using errcode='42501'; end if;
  if o.status='void' then return; end if;
  for m in select ingredient_id, sum(qty) q, max(unit_cost_minor) c from inventory_movements where order_id=o.id and kind='sale' group by ingredient_id loop
    perform _move_stock(o.business_id,o.branch_id,m.ingredient_id,'reversal',-m.q,m.c,o.id,p_reason);
  end loop;
  if o.status='paid' and o.customer_id is not null then
    select loyalty_per_point_minor into per from businesses where id=o.business_id;
    update customers set order_count=greatest(order_count-1,0), total_spent_minor=greatest(total_spent_minor-o.total_minor,0),
      loyalty_points=greatest(loyalty_points-case when per>0 then (o.total_minor/per)::int else 0 end,0) where id=o.customer_id;
  end if;
  update orders set status='void', voided_at=now(), void_reason=left(p_reason,300) where id=o.id;
  update kitchen_orders set status='cancelled', updated_at=now() where order_id=o.id and status <> 'completed';
  perform _free_table(o.table_id);
  insert into audit_logs(business_id,user_id,action,entity,entity_id,detail) values (o.business_id,auth.uid(),'void','orders',o.id::text,jsonb_build_object('reason',p_reason));
end $$;

create or replace function public.set_kitchen_status(p_id uuid, p_status text) returns void language plpgsql security definer set search_path=public as $$
declare k kitchen_orders%rowtype;
begin
  select * into k from kitchen_orders where id=p_id;
  if not found or not (has_perm(k.business_id,'kitchen.view') and can_branch(k.business_id,k.branch_id)) then raise exception 'Not allowed' using errcode='42501'; end if;
  if k.status='cancelled' then raise exception 'Order was cancelled'; end if;
  update kitchen_orders set status=p_status, updated_at=now() where id=p_id and p_status in ('pending','preparing','ready','completed');
end $$;

-- Move (or merge) all open orders from one table to another.
create or replace function public.transfer_table(p_from uuid, p_to uuid) returns void language plpgsql security definer set search_path=public as $$
declare a tables%rowtype; b tables%rowtype;
begin
  select * into a from tables where id=p_from for update;
  select * into b from tables where id=p_to for update;
  if a.id is null or b.id is null or a.branch_id<>b.branch_id or a.id=b.id
     or not ((has_perm(a.business_id,'tables.manage') or has_perm(a.business_id,'pos.sell')) and can_branch(a.business_id,a.branch_id)) then
    raise exception 'Not allowed' using errcode='42501'; end if;
  update orders set table_id=b.id where table_id=a.id and status='open';
  update kitchen_orders k set label='Dine-in · Table '||b.number from orders o where o.id=k.order_id and o.table_id=b.id and o.status='open';
  update tables set status='occupied' where id=b.id and exists(select 1 from orders where table_id=b.id and status='open');
  perform _free_table(a.id);
end $$;

create or replace function public.adjust_stock(p_branch uuid, p_ingredient uuid, p_kind text, p_qty numeric, p_note text,
  p_batch_no text default null, p_production date default null, p_expiry date default null)
returns numeric language plpgsql security definer set search_path=public as $$
declare i ingredients%rowtype; bal numeric;
begin
  select * into i from ingredients where id=p_ingredient;
  if not found or not (has_perm(i.business_id,'inventory.manage') and can_branch(i.business_id,p_branch) and biz_live(i.business_id)
     and has_feature(i.business_id,'inventory')) then raise exception 'Not allowed' using errcode='42501'; end if;
  if p_kind not in ('adjustment','wastage','production','purchase') or p_qty = 0 then raise exception 'Invalid stock entry'; end if;
  if p_kind='wastage' then p_qty := -abs(p_qty); end if;
  if p_kind in ('production','purchase') then p_qty := abs(p_qty); end if;
  bal := _move_stock(i.business_id,p_branch,i.id,p_kind,p_qty,i.cost_minor,null,p_note);
  if p_qty>0 and nullif(p_batch_no,'') is not null then
    insert into stock_batches(business_id,branch_id,ingredient_id,batch_no,production_date,expiry_date,initial_qty,remaining_qty)
    values (i.business_id,p_branch,i.id,p_batch_no,p_production,p_expiry,p_qty,p_qty);
  end if;
  return bal;
end $$;

create or replace function public.create_purchase(p_branch uuid, p_supplier uuid, p_items jsonb, p_note text) returns uuid
language plpgsql security definer set search_path=public as $$
declare bid uuid; pid uuid; it jsonb; tot numeric := 0;
begin
  select business_id into bid from branches where id=p_branch;
  if bid is null or not (has_perm(bid,'inventory.manage') and can_branch(bid,p_branch) and biz_live(bid) and has_feature(bid,'inventory')) then
    raise exception 'Not allowed' using errcode='42501'; end if;
  insert into purchases(business_id,branch_id,supplier_id,note) values (bid,p_branch,p_supplier,p_note) returning id into pid;
  for it in select * from jsonb_array_elements(p_items) loop
    insert into purchase_items(business_id,purchase_id,ingredient_id,qty,unit_cost_minor)
    values (bid,pid,(it->>'ingredient_id')::uuid,(it->>'qty')::numeric,(it->>'unit_cost_minor')::bigint);
    tot := tot + round((it->>'qty')::numeric*(it->>'unit_cost_minor')::numeric);
  end loop;
  update purchases set total_minor=tot where id=pid;
  return pid;
end $$;

-- Receive stock and update weighted-average cost.
create or replace function public.receive_purchase(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
declare p purchases%rowtype; it record; have numeric;
begin
  select * into p from purchases where id=p_id for update;
  if not found or not (has_perm(p.business_id,'inventory.manage') and can_branch(p.business_id,p.branch_id) and biz_live(p.business_id)) then
    raise exception 'Not allowed' using errcode='42501'; end if;
  if p.status <> 'ordered' then return; end if;
  for it in select * from purchase_items where purchase_id=p.id loop
    select greatest(coalesce(sum(qty),0),0) into have from ingredient_stock where ingredient_id=it.ingredient_id;
    update ingredients set cost_minor=round((cost_minor*have + it.unit_cost_minor*it.qty)/(have+it.qty)) where id=it.ingredient_id;
    perform _move_stock(p.business_id,p.branch_id,it.ingredient_id,'purchase',it.qty,it.unit_cost_minor,null,'Purchase received');
  end loop;
  update purchases set status='received', received_at=now() where id=p.id;
end $$;

create or replace function public.open_register(p_branch uuid, p_opening bigint) returns uuid language plpgsql security definer set search_path=public as $$
declare bid uuid; rid uuid;
begin
  select business_id into bid from branches where id=p_branch;
  if bid is null or not (has_perm(bid,'cash.manage') and can_branch(bid,p_branch) and biz_live(bid)) then raise exception 'Not allowed' using errcode='42501'; end if;
  insert into cash_registers(business_id,branch_id,opened_by,opening_minor) values (bid,p_branch,auth.uid(),p_opening) returning id into rid;
  return rid;
end $$;

create or replace function public.register_expected(p_register uuid) returns bigint language plpgsql stable security definer set search_path=public as $$
declare r cash_registers%rowtype; till timestamptz;
begin
  select * into r from cash_registers where id=p_register;
  if not found or not (has_perm(r.business_id,'cash.manage') and can_branch(r.business_id,r.branch_id)) then raise exception 'Not allowed' using errcode='42501'; end if;
  till := coalesce(r.closed_at, now() + interval '1 minute');
  return r.opening_minor
    + coalesce((select sum(p.amount_minor) from payments p join orders o on o.id=p.order_id
        where o.branch_id=r.branch_id and o.status='paid' and p.method='cash' and p.paid_at >= r.opened_at and p.paid_at < till),0)
    + coalesce((select sum(case direction when 'in' then amount_minor else -amount_minor end) from cash_movements where register_id=r.id),0)
    - coalesce((select sum(amount_minor) from expenses where branch_id=r.branch_id and method='cash' and created_at >= r.opened_at and created_at < till),0);
end $$;

create or replace function public.close_register(p_register uuid, p_counted bigint) returns bigint language plpgsql security definer set search_path=public as $$
declare e bigint;
begin
  e := register_expected(p_register);
  update cash_registers set closed_at=now(), counted_minor=p_counted, expected_minor=e where id=p_register and closed_at is null;
  return e;
end $$;

-- One aggregate used by the dashboard and every report. Dates are in the business time zone.
create or replace function public.report(p_business uuid, p_branch uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare tz text; res jsonb;
begin
  if not has_perm(p_business,'reports.view') then raise exception 'Not allowed' using errcode='42501'; end if;
  if p_branch is not null and not can_branch(p_business,p_branch) then raise exception 'Not allowed' using errcode='42501'; end if;
  select timezone into tz from businesses where id=p_business;
  with o as (
    select *, (client_created_at at time zone tz)::date d from orders
    where business_id=p_business and (p_branch is null or branch_id=p_branch) and can_branch(business_id,branch_id)
      and (client_created_at at time zone tz)::date between p_from and p_to
  ), paid as (select * from o where status='paid'),
  items as (select oi.*, p2.id as oid from order_items oi join paid p2 on p2.id=oi.order_id),
  ex as (select * from expenses where business_id=p_business and (p_branch is null or branch_id=p_branch)
      and can_branch(business_id,branch_id) and spent_on between p_from and p_to)
  select jsonb_build_object(
    'sales', coalesce((select sum(total_minor) from paid),0),
    'net_sales', coalesce((select sum(subtotal_minor-discount_minor) from paid),0),
    'tax', coalesce((select sum(tax_minor) from paid),0),
    'service', coalesce((select sum(service_minor) from paid),0),
    'discounts', coalesce((select sum(discount_minor) from paid),0) + coalesce((select sum(discount_minor) from items),0),
    'cost', coalesce((select sum(cost_minor) from paid),0),
    'orders', (select count(*) from paid),
    'pending', (select count(*) from o where status='open'),
    'voided', (select count(*) from o where status='void'),
    'expenses', coalesce((select sum(amount_minor) from ex where kind='expense'),0),
    'supplier_payments', coalesce((select sum(amount_minor) from ex where kind='supplier_payment'),0),
    'by_day', coalesce((select jsonb_agg(x order by x.day) from (select d as day, sum(total_minor) sales, count(*) orders from paid group by d) x),'[]'),
    'by_payment', coalesce((select jsonb_agg(x) from (select pm.method, sum(pm.amount_minor) amount, count(*) count from payments pm join paid on paid.id=pm.order_id group by pm.method) x),'[]'),
    'by_product', coalesce((select jsonb_agg(x order by x.sales desc) from (select name, sum(qty) qty, sum(net_minor) sales, sum(net_minor-cost_minor) profit from items group by name) x),'[]'),
    'by_category', coalesce((select jsonb_agg(x order by x.sales desc) from (select coalesce(c.name,'Uncategorised') category, sum(i.qty) qty, sum(i.net_minor) sales
        from items i left join products pr on pr.id=i.product_id left join categories c on c.id=pr.category_id group by 1) x),'[]'),
    'by_employee', coalesce((select jsonb_agg(x order by x.sales desc) from (select coalesce(pf.full_name,pf.email,'Unknown') employee, count(*) orders, sum(paid.total_minor) sales
        from paid left join profiles pf on pf.id=paid.cashier_id group by 1) x),'[]'),
    'by_branch', coalesce((select jsonb_agg(x order by x.sales desc) from (select b.name branch, count(*) orders, sum(paid.total_minor) sales
        from paid join branches b on b.id=paid.branch_id group by 1) x),'[]'),
    'by_expense', coalesce((select jsonb_agg(x order by x.amount desc) from (select category, sum(amount_minor) amount from ex where kind='expense' group by category) x),'[]')
  ) into res;
  return res;
end $$;

create or replace function public.submit_contact(p_name text, p_email text, p_message text) returns void language plpgsql security definer set search_path=public as $$
begin
  if (select count(*) from contact_messages where email=lower(p_email) and created_at > now()-interval '1 hour') >= 3
     or (select count(*) from contact_messages where created_at > now()-interval '1 hour') >= 100 then
    raise exception 'Too many messages. Please try again later.'; end if;
  insert into contact_messages(name,email,message) values (p_name,lower(p_email),p_message);
end $$;

-- Super admin ---------------------------------------------------------------
create or replace function public.admin_overview() returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
  if not is_super_admin() then raise exception 'Not allowed' using errcode='42501'; end if;
  return jsonb_build_object(
    'total', (select count(*) from businesses),
    'active', (select count(*) from businesses b where biz_live(b.id)),
    'trial', (select count(*) from subscriptions where status='trialing' and current_period_end>now()),
    'expired', (select count(*) from subscriptions where status in ('expired','canceled','past_due') or current_period_end<=now()),
    'revenue', coalesce((select sum(amount_minor) from subscription_payments),0),
    'mrr', coalesce((select sum(case s.billing_cycle when 'yearly' then p.yearly_price_minor/12 else p.monthly_price_minor end)
        from subscriptions s join plans p on p.id=s.plan_id join businesses b on b.id=s.business_id
        where s.status='active' and s.current_period_end>now() and b.status='active'),0),
    'new_30d', (select count(*) from businesses where created_at > now()-interval '30 days'),
    'signups', coalesce((select jsonb_agg(x order by x.month) from (select to_char(created_at,'YYYY-MM') as month, count(*) as count from businesses group by 1 order by 1 desc limit 12) x),'[]'),
    'businesses', coalesce((select jsonb_agg(x order by x.created_at desc) from (
        select b.id, b.name, b.business_type, b.status, b.created_at, s.status sub_status, s.current_period_end, s.billing_cycle, p.id plan_id, p.name plan,
          (select pf.email from memberships m join profiles pf on pf.id=m.user_id where m.business_id=b.id and m.role_key='owner' limit 1) owner_email
        from businesses b left join subscriptions s on s.business_id=b.id left join plans p on p.id=s.plan_id order by b.created_at desc limit 500) x),'[]'));
end $$;

create or replace function public.admin_set_business(p_business uuid, p_status text, p_plan uuid, p_sub_status text, p_cycle text, p_period_end timestamptz)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not is_super_admin() then raise exception 'Not allowed' using errcode='42501'; end if;
  update businesses set status=p_status where id=p_business;
  update subscriptions set plan_id=p_plan, status=p_sub_status, billing_cycle=p_cycle, current_period_end=p_period_end, updated_at=now() where business_id=p_business;
  insert into audit_logs(business_id,user_id,action,entity,entity_id,detail) values (p_business,auth.uid(),'admin_update','subscriptions',p_business::text,
    jsonb_build_object('status',p_status,'subscription',p_sub_status,'until',p_period_end));
end $$;

create or replace function public.admin_record_payment(p_business uuid, p_amount bigint, p_reference text) returns void
language plpgsql security definer set search_path=public as $$
begin
  if not is_super_admin() then raise exception 'Not allowed' using errcode='42501'; end if;
  insert into subscription_payments(business_id,amount_minor,reference,recorded_by) values (p_business,p_amount,p_reference,auth.uid());
  insert into audit_logs(business_id,user_id,action,entity,detail) values (p_business,auth.uid(),'admin_payment','subscription_payments',jsonb_build_object('amount',p_amount));
end $$;

-- Lock down function execution: nothing is callable unless granted here.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_super_admin(), public.is_member(uuid), public.has_perm(uuid,text), public.can_branch(uuid,uuid),
  public.biz_live(uuid), public.has_feature(uuid,text) to authenticated;
-- public pages read active plans; the policy calls is_super_admin()
grant execute on function public.is_super_admin() to anon;
grant execute on function public.register_business(text,text,text,text), public.accept_invitations(), public.register_device(uuid,uuid,uuid,text),
  public.create_order(jsonb), public.settle_order(jsonb), public.void_order(uuid,text), public.set_kitchen_status(uuid,text),
  public.transfer_table(uuid,uuid), public.adjust_stock(uuid,uuid,text,numeric,text,text,date,date), public.create_purchase(uuid,uuid,jsonb,text),
  public.receive_purchase(uuid), public.open_register(uuid,bigint), public.register_expected(uuid), public.close_register(uuid,bigint),
  public.report(uuid,uuid,date,date), public.admin_overview(), public.admin_set_business(uuid,text,uuid,text,text,timestamptz),
  public.admin_record_payment(uuid,bigint,text) to authenticated;
grant execute on function public.submit_contact(text,text,text) to anon, authenticated;
