'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { calculate } from '@/lib/database/calc';
import { formatMoney } from '@/lib/utils/money';
import type { Business, Branch, OrderPayload } from '@/types';

interface Props { order: OrderPayload & { tax_minor?: number; service_minor?: number }; business: Business; branch: Branch; cashier: string }
export function Receipt(props: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return <><Slip {...props} />{mounted && createPortal(<div className="print-root"><Slip {...props} /></div>, document.body)}</>;
}
function Slip({ order, business, branch, cashier }: Props) {
  const m = (v: number) => formatMoney(v, business.currency);
  const c = calculate(order.items, order.discount_minor, order.service_bp);
  // saved orders show exactly what was charged
  const t = { ...c, tax: order.tax_minor ?? c.tax, service: order.service_minor ?? c.service, total: order.total_minor };
  const Row = ({ a, b, bold }: { a: string; b: string; bold?: boolean }) =>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontWeight: bold ? 700 : 400 }}><span>{a}</span><span>{b}</span></div>;
  const hr = <div style={{ borderTop: '1px dashed #000', margin: '5px 0' }} />;
  return (
    <div className={`receipt mx-auto p-2 ${business.paper_width === 58 ? 'w58' : 'w80'}`}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '1.3em', fontWeight: 700 }}>{business.name}</div>
        <div>{branch.name}{branch.address ? `, ${branch.address}` : ''}</div>
        {branch.phone && <div>{branch.phone}</div>}
      </div>
      {hr}
      <div>Receipt: {order.receipt_no}</div>
      <div>{new Date(order.created_at).toLocaleString()} · {order.order_type.replace('_', '-')}</div>
      <div>Cashier: {cashier}</div>
      {hr}
      {order.items.map((i, n) => (
        <div key={n}>
          <Row a={`${i.qty_milli / 1000} x ${i.name}${i.variant_name ? ` (${i.variant_name})` : ''}`} b={m(t.lines[n].gross)} />
          {i.modifiers.map((x) => <div key={x.id} style={{ paddingLeft: 10 }}>+ {x.name}</div>)}
          {i.discount_minor > 0 && <div style={{ paddingLeft: 10 }}>Item discount -{m(i.discount_minor)}</div>}
          {i.note && <div style={{ paddingLeft: 10 }}>* {i.note}</div>}
        </div>
      ))}
      {hr}
      <Row a="Subtotal" b={m(t.subtotal)} />
      {t.discount > 0 && <Row a="Discount" b={`-${m(t.discount)}`} />}
      {t.tax > 0 && <Row a="Tax" b={m(t.tax)} />}
      {t.service > 0 && <Row a="Service charge" b={m(t.service)} />}
      <Row a="TOTAL" b={m(t.total)} bold />
      {order.payments.map((p) => (
        <div key={p.client_uuid}>
          <Row a={`Paid (${p.method})`} b={m(p.tendered_minor ?? p.amount_minor)} />
          {p.tendered_minor !== undefined && p.tendered_minor > p.amount_minor && <Row a="Change" b={m(p.tendered_minor - p.amount_minor)} />}
        </div>
      ))}
      {!order.payments.length && <div style={{ textAlign: 'center', fontWeight: 700, marginTop: 6 }}>** UNPAID **</div>}
      {hr}
      <div style={{ textAlign: 'center', whiteSpace: 'pre-wrap' }}>{business.receipt_footer}</div>
    </div>
  );
}
