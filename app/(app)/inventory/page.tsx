'use client';
import { useState } from 'react';
import { HistoryPanel, PurchasePanel, StockPanel } from '@/components/inventory/panels';
import { ResourceManager } from '@/components/layout/resource';
import { Empty, PageHeader, Tabs } from '@/components/ui/misc';
import { useApp } from '@/hooks/use-app';

const TABS = [['stock', 'Stock'], ['ingredients', 'Ingredients & materials'], ['recipes', 'Recipes'], ['purchases', 'Purchase orders'], ['suppliers', 'Suppliers'], ['batches', 'Batches & expiry'], ['history', 'Movement history']] as const;
export default function Inventory() {
  const app = useApp();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('stock');
  if (!app.subscription.features.includes('inventory')) return <Empty title="Inventory is not in your plan" hint="Upgrade to Professional or Enterprise." />;
  if (!app.can('inventory.view')) return <Empty title="You do not have access to inventory" />;
  return (
    <>
      <PageHeader title="Inventory" description="Stock is deducted automatically when an order is paid." />
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {tab === 'stock' && <StockPanel />}
      {tab === 'purchases' && <PurchasePanel />}
      {(tab === 'batches' || tab === 'history') && <HistoryPanel key={tab} batches={tab === 'batches'} />}
      {tab === 'ingredients' && <ResourceManager table="ingredients" singular="ingredient" writePerm="inventory.manage" orderBy="name" search="name"
        fields={[{ name: 'name', label: 'Name', required: true }, { name: 'unit', label: 'Unit', required: true, default: 'kg', options: ['kg', 'g', 'l', 'ml', 'pcs', 'pack', 'dozen'].map((u) => [u, u]) },
          { name: 'cost_minor', label: 'Cost per unit', type: 'money', required: true, default: '0' }, { name: 'low_stock', label: 'Alert when stock is at or below', type: 'number', default: '0', required: true }]}
        columns={[['Name', (r) => r.name], ['Unit', (r) => r.unit], ['Cost', (r) => app.money(r.cost_minor)], ['Alert at', (r) => Number(r.low_stock)]]} />}
      {tab === 'recipes' && <ResourceManager table="recipes" singular="recipe line" writePerm="inventory.manage" select="*, products(name), product_variants(name), ingredients(name,unit)"
        fields={[{ name: 'product_id', label: 'Product', required: true, options: { table: 'products', label: 'name' } }, { name: 'variant_id', label: 'Variant (optional)', options: { table: 'product_variants', label: 'name' }, help: 'Must belong to the product' },
          { name: 'ingredient_id', label: 'Ingredient', required: true, options: { table: 'ingredients', label: 'name' } }, { name: 'qty', label: 'Quantity used per 1 sold', type: 'number', required: true }]}
        columns={[['Product', (r) => r.products?.name], ['Variant', (r) => r.product_variants?.name ?? 'All'], ['Ingredient', (r) => r.ingredients?.name], ['Uses', (r) => `${Number(r.qty)} ${r.ingredients?.unit}`]]} />}
      {tab === 'suppliers' && <ResourceManager table="suppliers" singular="supplier" writePerm="inventory.manage" orderBy="name" search="name"
        fields={[{ name: 'name', label: 'Name', required: true }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email' }, { name: 'address', label: 'Address' }]}
        columns={[['Name', (r) => r.name], ['Phone', (r) => r.phone ?? '—'], ['Email', (r) => r.email ?? '—']]} />}
    </>
  );
}
