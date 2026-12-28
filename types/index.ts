export type Method = 'cash' | 'card' | 'bank' | 'digital';
export type OrderType = 'dine_in' | 'takeaway' | 'delivery';
export interface Modifier { id: string; name: string; price_minor: number }
export interface Product {
  id: string; category_id: string | null; name: string; description: string | null; sku: string | null; barcode: string | null;
  image_url: string | null; unit: string; price_minor: number; tax_bp: number | null; available: boolean;
}
export interface Variant { id: string; product_id: string; name: string; price_minor: number; barcode: string | null }
export interface Catalog {
  categories: { id: string; name: string }[];
  products: Product[]; variants: Variant[];
  modifiers: (Modifier & { product_id: string | null; kind: string })[];
  tables: { id: string; number: string; floor: string; status: string }[];
  customers: { id: string; name: string; phone: string | null }[];
  cachedAt: string;
}
export interface CartLine {
  key: string; product_id: string; variant_id: string | null; name: string; variant_name: string | null;
  qty_milli: number; unit: string; unit_price_minor: number; discount_minor: number; tax_bp: number; modifiers: Modifier[]; note: string;
}
export interface PaymentInput { client_uuid: string; method: Method; amount_minor: number; tendered_minor?: number; reference?: string }
export interface OrderPayload {
  business_id: string; branch_id: string; device_id: string; cashier_id: string; client_uuid: string; receipt_no: string;
  order_type: OrderType; table_id: string | null; customer_id: string | null; note: string; created_at: string;
  discount_minor: number; service_bp: number; total_minor: number;
  items: Omit<CartLine, 'key' | 'unit'>[]; payments: PaymentInput[];
}
export interface SettlePayload { business_id: string; order_client_uuid: string; paid_at: string; payments: PaymentInput[] }
export interface Business {
  id: string; name: string; business_type: string; status: string; currency: string; timezone: string; tax_bp: number; service_bp: number;
  receipt_footer: string; paper_width: number; loyalty_per_point_minor: number; modules: string[];
}
export interface Branch { id: string; name: string; code: string; address: string | null; phone: string | null; active: boolean }
export interface AppContext {
  userId: string; email: string; name: string; isSuperAdmin: boolean; role: string; permissions: string[];
  business: Business; branches: Branch[];
  subscription: { status: string; current_period_end: string; plan: string; features: string[] };
}
