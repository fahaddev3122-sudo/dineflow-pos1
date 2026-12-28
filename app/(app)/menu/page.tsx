'use client';
import { useState } from 'react';
import { ResourceManager, type Resource } from '@/components/layout/resource';
import { Badge, PageHeader, Tabs } from '@/components/ui/misc';
import { useApp } from '@/hooks/use-app';

const UNITS: [string, string][] = ['pcs', 'kg', 'g', 'l', 'ml', 'pack', 'dozen'].map((u) => [u, u]);
export default function MenuPage() {
  const app = useApp();
  const [tab, setTab] = useState<'products' | 'categories' | 'variants' | 'modifiers'>('products');
  const product = { table: 'products', label: 'name' };
  const res: Record<typeof tab, Resource> = {
    products: { table: 'products', singular: 'product', writePerm: 'menu.manage', orderBy: 'name', search: 'name', select: '*, categories(name)',
      fields: [
        { name: 'name', label: 'Name', required: true }, { name: 'category_id', label: 'Category', options: { table: 'categories', label: 'name' } },
        { name: 'price_minor', label: `Selling price (${app.business.currency})`, type: 'money', required: true }, { name: 'cost_minor', label: 'Cost price', type: 'money', default: '0', required: true },
        { name: 'unit', label: 'Unit', options: UNITS, required: true, default: 'pcs' }, { name: 'tax_bp', label: 'Tax %', type: 'percent', help: 'Blank = business default' },
        { name: 'sku', label: 'SKU' }, { name: 'barcode', label: 'Barcode', help: 'Click here and scan' },
        { name: 'description', label: 'Description', type: 'textarea' }, { name: 'image_url', label: 'Image', type: 'image' },
        { name: 'available', label: 'Available for sale', type: 'checkbox', default: true },
        { name: 'track_stock', label: 'Track stock of this item', type: 'checkbox', help: 'for grocery and retail goods' },
      ],
      columns: [['Name', (r) => r.name], ['Category', (r) => r.categories?.name ?? '—'], ['Price', (r) => app.money(r.price_minor)], ['Barcode', (r) => r.barcode ?? '—'],
        ['Status', (r) => <Badge tone={r.available ? 'ok' : 'warn'}>{r.available ? 'available' : 'hidden'}</Badge>]] },
    categories: { table: 'categories', singular: 'category', writePerm: 'menu.manage', orderBy: 'sort', search: 'name',
      fields: [{ name: 'name', label: 'Name', required: true }, { name: 'sort', label: 'Display order', type: 'number', default: '0', required: true }],
      columns: [['Name', (r) => r.name], ['Order', (r) => r.sort]] },
    variants: { table: 'product_variants', singular: 'variant', writePerm: 'menu.manage', orderBy: 'name', search: 'name', select: '*, products(name)',
      fields: [{ name: 'product_id', label: 'Product', options: product, required: true }, { name: 'name', label: 'Variant or size', required: true },
        { name: 'price_minor', label: 'Selling price', type: 'money', required: true }, { name: 'cost_minor', label: 'Cost price', type: 'money', default: '0', required: true },
        { name: 'sku', label: 'SKU' }, { name: 'barcode', label: 'Barcode' }],
      columns: [['Product', (r) => r.products?.name], ['Variant', (r) => r.name], ['Price', (r) => app.money(r.price_minor)]] },
    modifiers: { table: 'modifiers', singular: 'add-on', writePerm: 'menu.manage', orderBy: 'name', search: 'name', select: '*, products(name)',
      fields: [{ name: 'name', label: 'Name', required: true }, { name: 'kind', label: 'Kind', required: true, default: 'addon', options: [['addon', 'Add-on'], ['modifier', 'Modifier']] },
        { name: 'price_minor', label: 'Extra price', type: 'money', default: '0', required: true }, { name: 'product_id', label: 'Only for product', options: product, help: 'Blank = all products' }],
      columns: [['Name', (r) => r.name], ['Kind', (r) => r.kind], ['Price', (r) => app.money(r.price_minor)], ['Product', (r) => r.products?.name ?? 'All']] },
  };
  return (
    <>
      <PageHeader title="Menu & products" description="Tills refresh their offline copy automatically while online." />
      <Tabs tabs={[['products', 'Products'], ['categories', 'Categories'], ['variants', 'Variants & sizes'], ['modifiers', 'Add-ons & modifiers']] as const} value={tab} onChange={setTab} />
      <ResourceManager key={tab} {...res[tab]} />
    </>
  );
}
