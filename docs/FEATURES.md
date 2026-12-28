# Feature status

## Implemented
- Website: home, features, pricing, solutions, about, contact form, privacy, terms, login, register
- Multi-tenant accounts, branches, Row Level Security, branch-restricted staff
- Super Admin: counts, revenue (recorded payments), MRR, registrations, suspend/activate, plan and expiry management, prices and limits, audit log, enquiries, contact text
- Dashboard with date filters, charts, best sellers, recent transactions, low stock, branch performance
- POS: grid, categories, search, images, barcode, variants, add-ons, modifiers, notes, discounts, tax, service charge, hold/resume, split bill by item, split payment, order history, void, receipts
- Tables, transfer/merge, waiter assignment, reservation flag, kitchen display with timers
- Menu, inventory, recipes, suppliers, purchase orders, adjustments, wastage, batches with expiry (first-expiry-first-out), movement history, valuation
- Customers, loyalty points (earned only), history
- Roles, per-person permissions (Enterprise), activity log, email-based invitations
- Expenses, supplier payments, cash register and reconciliation, profit and loss
- Reports with CSV, PDF and print
- PWA, service worker, IndexedDB, sync queue

## Limits you should know before selling
- No online payment gateway; subscriptions are renewed manually
- No automatic emails for staff invitations or expiry reminders
- Voids cancel a whole order; there are no partial refunds or returns
- A sent (unpaid) order cannot be edited: add a second ticket for the table. Splitting applies before an order is sent
- Tax is added on top of prices (no tax-inclusive mode); service charge is not taxed; no FBR or other fiscal integration
- Currencies with two decimals only
- Expense categories are a fixed list
- "Floor layout" means tables grouped by floor, not a drag-and-drop map
- Loyalty points cannot be redeemed
- No stock transfer between branches; expired batches are flagged, not blocked
- Add-ons have no "choose at least / at most" rules
- Staff can be limited to one branch or all branches from the screen
- Plan feature flags that change behaviour: `inventory`, `employees`, `advanced_permissions`, plus branch, device and user limits. `advanced_pos`, `advanced_analytics`, `multi_branch`, `priority_support` and `reports` are labels only
- Cashiers cannot see cost prices in the POS, but the data is readable by any staff member of the same business through the API
- Activity log covers main records, not every table
- Rate limiting in the app is per server instance; Supabase limits are the backstop

## Needs your configuration
Supabase project, custom SMTP, Vercel plan, payment gateway (optional), legal text, real testimonials, your prices.
