\set QUIET 1
create or replace function public.t_ok(cond boolean, msg text) returns void language plpgsql as
$$ begin if cond is not true then raise exception 'FAIL: %', msg; end if; raise notice 'ok - %', msg; end $$;
create or replace function public.t_fails(sql text, msg text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then raise notice 'ok - % (%)', msg, sqlerrm; return; end;
  raise exception 'FAIL: expected an error: %', msg;
end $$;
grant execute on function public.t_ok(boolean,text), public.t_fails(text,text) to authenticated, anon;

insert into auth.users(id,email) values ('00000000-0000-0000-0000-00000000000a','a@test.pk'),
 ('00000000-0000-0000-0000-00000000000b','b@test.pk'), ('00000000-0000-0000-0000-00000000000c','cashier@test.pk'),
 ('00000000-0000-0000-0000-00000000000d','admin@test.pk');
insert into platform_admins values ('00000000-0000-0000-0000-00000000000d');

set role authenticated;
-- Tenant B ----------------------------------------------------------
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select register_business('Biz B','restaurant') as bidb \gset
insert into categories(business_id,name) values (:'bidb','Secret') returning id as catb \gset
insert into customers(business_id,name,phone) values (:'bidb','Private Person','0300');
-- Tenant A ----------------------------------------------------------
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select register_business('Biz A','restaurant') as bid \gset
select t_fails($q$select register_business('Second','cafe')$q$, 'one owned business per account');
select t_ok((select count(*) from businesses)=1, 'owner sees only own business');
select t_ok((select count(*) from customers)=0, 'cannot read other tenant customers');
select t_ok((select count(*) from categories)=0, 'cannot read other tenant categories');
select t_fails(format($q$insert into categories(business_id,name) values (%L,'x')$q$, :'bidb'), 'cannot write into other tenant');
select t_fails(format($q$insert into products(business_id,category_id,name,price_minor) values (%L,%L,'x',1)$q$, :'bid', :'catb'), 'cannot link other tenant category');
select t_fails($q$update businesses set status='suspended'$q$, 'owner cannot edit business status');
update subscriptions set current_period_end=now()+interval '10 years';
select t_ok((select current_period_end < now()+interval '1 year' from subscriptions), 'subscription unchanged');
select t_fails($q$insert into platform_admins values (auth.uid())$q$, 'cannot self-promote to super admin');
select t_fails($q$select admin_overview()$q$, 'tenant cannot call admin functions');
select t_fails($q$select _move_stock(null,null,null,null,null,null,null,null)$q$, 'internal stock function not callable');

select id as br from branches \gset
select t_fails(format($q$insert into branches(business_id,name,code) values (%L,'Two','TWO')$q$, :'bid'), 'plan branch limit');
insert into ingredients(business_id,name,unit,cost_minor) values (:'bid','Chicken','kg',60000) returning id as ing \gset
insert into products(business_id,name,price_minor,cost_minor) values (:'bid','Burger',45000,20000) returning id as prod \gset
insert into recipes(business_id,product_id,ingredient_id,qty) values (:'bid',:'prod',:'ing',0.150);
select adjust_stock(:'br',:'ing','purchase',10,'opening');
select register_device(:'bid',:'br','11111111-1111-1111-1111-111111111111') as code \gset
select t_ok(:'code'='D01', 'device code assigned');
insert into tables(business_id,branch_id,number) values (:'bid',:'br','1') returning id as t1 \gset
insert into tables(business_id,branch_id,number) values (:'bid',:'br','2') returning id as t2 \gset

-- 2 burgers @450, order discount 100, tax 16%, service 5%: 900-100=800; tax 128; service 40; total 968
select jsonb_build_object('business_id',:'bid','branch_id',:'br','device_id','11111111-1111-1111-1111-111111111111',
 'client_uuid','22222222-2222-2222-2222-222222222222','receipt_no','MAIN-D01-1','order_type','takeaway','discount_minor',10000,'service_bp',500,
 'total_minor',96800,'created_at',now(),
 'items',jsonb_build_array(jsonb_build_object('product_id',:'prod','name','Burger','qty_milli',2000,'unit_price_minor',45000,'tax_bp',1600)),
 'payments',jsonb_build_array(jsonb_build_object('client_uuid','33333333-3333-3333-3333-333333333333','method','cash','amount_minor',96800))) as pay \gset
select create_order(:'pay'::jsonb);
select t_ok((create_order(:'pay'::jsonb)->>'duplicate')::boolean, 'resend returns duplicate');
select t_ok((select count(*) from orders)=1 and (select count(*) from payments)=1, 'no duplicate order or payment');
select t_ok((select total_minor=96800 and tax_minor=12800 and service_minor=4000 and cost_minor=18000 and status='paid' from orders), 'server totals and recipe cost');
select t_ok((select qty=9.700 from ingredient_stock), 'recipe stock deducted once');
select t_fails(format($q$select create_order(%L::jsonb)$q$, (:'pay'::jsonb || '{"client_uuid":"44444444-4444-4444-4444-444444444444","receipt_no":"x2","total_minor":1}')), 'wrong total rejected');
select t_fails($q$update orders set total_minor=0$q$, 'orders cannot be edited directly');
select t_fails($q$delete from payments$q$, 'payments cannot be deleted');
select void_order((select id from orders limit 1),'test');
select t_ok((select qty=10.000 from ingredient_stock) and (select count(*) from inventory_movements where kind='reversal')=1, 'void restores stock with reversal record');

-- Open table order, transfer, then settle offline-style twice
select (:'pay'::jsonb || jsonb_build_object('client_uuid','55555555-5555-5555-5555-555555555555','receipt_no','MAIN-D01-2','table_id',:'t1','order_type','dine_in','payments','[]'::jsonb)) as open \gset
select create_order(:'open'::jsonb);
select t_ok((select status='occupied' from tables where id=:'t1') and (select qty=10 from ingredient_stock), 'open order occupies table, no deduction yet');
select transfer_table(:'t1',:'t2');
select t_ok((select status='available' from tables where id=:'t1') and (select status='occupied' from tables where id=:'t2'), 'table transfer');
select jsonb_build_object('business_id',:'bid','order_client_uuid','55555555-5555-5555-5555-555555555555',
 'payments',jsonb_build_array(jsonb_build_object('client_uuid','66666666-6666-6666-6666-666666666666','method','card','amount_minor',96800))) as settle \gset
select settle_order(:'settle'::jsonb);
select t_ok((settle_order(:'settle'::jsonb)->>'duplicate')::boolean, 'settle is idempotent');
select t_ok((select status='available' from tables where id=:'t2') and (select qty=9.700 from ingredient_stock), 'settle frees table and deducts stock');
select t_fails(format($q$select settle_order(%L::jsonb)$q$, replace(:'settle','66666666-6666','77777777-7777')), 'second device cannot pay same order again');
select t_ok((select (report(:'bid',null,current_date-1,current_date+1)->>'sales')::bigint=96800), 'report sales excludes voided');

-- Cash register reconciliation
select open_register(:'br',500000) as reg \gset
insert into cash_movements(business_id,register_id,direction,amount_minor,reason) values (:'bid',:'reg','out',100000,'drop');
select t_ok(close_register(:'reg',400000)=400000, 'expected cash = opening - cash out');

-- Hardening
select t_fails(format($q$insert into cash_movements(business_id,register_id,direction,amount_minor,reason) values (%L,%L,'in',1,'late')$q$, :'bid', :'reg'), 'closed register rejects cash movement');
insert into customers(business_id,name,loyalty_points) values (:'bid','Points',999);
select t_ok((select loyalty_points=0 from customers where name='Points'), 'loyalty points cannot be seeded');
select t_fails(format($q$delete from ingredients where id=%L$q$, :'ing'), 'stock history cannot be deleted with its item');
select t_fails(format($q$insert into purchases(business_id,branch_id,status) values (%L,%L,'received')$q$, :'bid', :'br'), 'purchases only through functions');

-- Staff permissions
insert into invitations(business_id,email,role_key) values (:'bid','cashier@test.pk','cashier');
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c"}';
select t_ok(accept_invitations()=1, 'invitation accepted');
select t_fails(format($q$insert into products(business_id,name,price_minor) values (%L,'hack',1)$q$, :'bid'), 'cashier cannot manage menu');
select t_fails(format($q$select report(%L,null,current_date,current_date)$q$, :'bid'), 'cashier cannot read reports');
select t_fails(format($q$select create_order(%L::jsonb)$q$, (:'pay'::jsonb || '{"client_uuid":"88888888-8888-8888-8888-888888888888","receipt_no":"x3"}')), 'cashier cannot discount');
update memberships set role_key='owner' where user_id=auth.uid();
select t_ok((select role_key='cashier' from memberships where user_id=auth.uid()), 'cashier cannot self-promote');

-- Suspension and super admin
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d"}';
select t_ok((admin_overview()->>'total')::int=2, 'super admin overview');
select t_ok((select count(*) from orders)=0 and (select count(*) from customers)=0, 'super admin has no access to tenant sales data');
select admin_set_business(:'bid','suspended',(select id from plans where code='starter'),'active','monthly',now()+interval '30 days');
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select t_fails(format($q$insert into categories(business_id,name) values (%L,'no')$q$, :'bid'), 'suspended business cannot write');
select t_ok((create_order(:'pay'::jsonb)->>'duplicate')::boolean, 'already-synced sale still acknowledged when suspended');
set role anon;
set request.jwt.claims = '';
select t_ok((select count(*) from plans)=3, 'public can read plans');
select t_ok((select count(*) from orders)=0 and (select count(*) from businesses)=0, 'anonymous reads nothing');
select t_fails($q$select create_order('{}'::jsonb)$q$, 'anonymous cannot create orders');
