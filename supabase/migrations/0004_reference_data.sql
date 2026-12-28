insert into public.roles(key,label) values ('owner','Business Owner'),('manager','Manager'),('cashier','Cashier'),
  ('waiter','Waiter'),('kitchen','Kitchen Staff'),('inventory','Inventory Manager') on conflict do nothing;
insert into public.permissions(key,label) values
 ('pos.sell','Create sales'),('pos.discount','Give discounts'),('pos.void','Void orders'),('orders.view','View orders'),
 ('tables.view','View tables'),('tables.manage','Manage tables'),('kitchen.view','Kitchen display'),('menu.manage','Manage menu'),
 ('inventory.view','View inventory'),('inventory.manage','Manage inventory'),('customers.view','View customers'),('customers.manage','Manage customers'),
 ('staff.manage','Manage staff'),('reports.view','View reports'),('expenses.manage','Manage expenses'),('cash.manage','Cash register'),
 ('settings.manage','Business settings'),('branches.manage','Manage branches') on conflict do nothing;
insert into public.role_permissions(role_key,permission_key)
select 'owner', key from public.permissions union all
select 'manager', key from public.permissions where key not in ('staff.manage','settings.manage','branches.manage') union all
select 'cashier', unnest(array['pos.sell','orders.view','tables.view','customers.view','customers.manage','cash.manage']) union all
select 'waiter', unnest(array['pos.sell','orders.view','tables.view','customers.view','kitchen.view']) union all
select 'kitchen', 'kitchen.view' union all
select 'inventory', unnest(array['inventory.view','inventory.manage','menu.manage'])
on conflict do nothing;

-- Default plans (editable in the Super Admin panel). Prices in minor units (PKR paisa).
insert into public.plans(code,name,description,monthly_price_minor,yearly_price_minor,trial_days,max_branches,max_devices,max_users,features,sort) values
 ('starter','Starter','Single branch, basic POS and reports',250000,2500000,14,1,2,3,'{pos,reports}',1),
 ('professional','Professional','Inventory, employees and multiple devices',600000,6000000,14,1,8,25,'{pos,reports,inventory,employees,advanced_pos}',2),
 ('enterprise','Enterprise','Multiple branches, advanced permissions, priority support',1500000,15000000,14,25,100,500,
   '{pos,reports,inventory,employees,advanced_pos,multi_branch,advanced_analytics,advanced_permissions,priority_support}',3)
on conflict (code) do nothing;
