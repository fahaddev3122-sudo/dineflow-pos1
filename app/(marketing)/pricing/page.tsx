import { Cta, Page } from '@/components/layout/marketing';
import { PricingCards } from '@/components/layout/pricing';
export const metadata = { title: 'Pricing' };
export default function P() { return <Page title="Pricing" intro="Start with a free trial. Pay monthly or yearly."><PricingCards /><Cta /></Page>; }
