import { Cta, Page } from '@/components/layout/marketing';
import { Card } from '@/components/ui/misc';
export const metadata = { title: 'Solutions' };
const S = [['Restaurants', 'Tables, waiters, kitchen display, service charge and split bills.'], ['Cafes', 'Sizes, add-ons and a fast touch screen for busy mornings.'], ['Fast food', 'Takeaway and delivery flows with numbered kitchen tickets.'], ['Bakeries', 'Production batches, expiry dates and wastage.'], ['Grocery stores', 'Barcode scanning, weighed items, stock alerts and purchases.'], ['Retail', 'Variants, customer history, loyalty and stock valuation.']];
export default function P() { return <Page title="Solutions" intro="Switch on only the modules your business needs."><div className="grid gap-4 md:grid-cols-3">{S.map(([t, d]) => <Card key={t}><h2 className="font-bold">{t}</h2><p className="text-sm text-muted">{d}</p></Card>)}</div><Cta /></Page>; }
