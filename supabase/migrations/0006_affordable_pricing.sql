-- DineFlow affordable Pakistan pricing refresh (prices are PKR paisa).
-- Existing plan codes are retained so current subscriptions and references remain valid.
update public.plans set
  name = 'Starter',
  description = 'Essential billing and daily reports for a single outlet',
  monthly_price_minor = 100000,
  yearly_price_minor = 1000000,
  max_branches = 1, max_devices = 2, max_users = 3,
  features = '{pos,reports}', sort = 1
where code = 'starter';

update public.plans set
  name = 'Professional',
  description = 'A complete toolkit for busy cafés, restaurants and shops',
  monthly_price_minor = 175000,
  yearly_price_minor = 1750000,
  max_branches = 1, max_devices = 8, max_users = 25,
  features = '{pos,reports,inventory,employees,advanced_pos}', sort = 2
where code = 'professional';

update public.plans set
  name = 'Business',
  description = 'For growing teams and multi-branch operations',
  monthly_price_minor = 250000,
  yearly_price_minor = 2500000,
  max_branches = 25, max_devices = 100, max_users = 500,
  features = '{pos,reports,inventory,employees,advanced_pos,multi_branch,advanced_analytics,advanced_permissions,priority_support}', sort = 3
where code = 'enterprise';
