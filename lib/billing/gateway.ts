// Payment gateway integration point. No online payment is processed until you implement one of these.
export interface CheckoutRequest { businessId: string; planCode: string; cycle: 'monthly' | 'yearly'; amountMinor: number; currency: string }
export interface PaymentGateway {
  name: string;
  /** return a hosted checkout URL */
  createCheckout(req: CheckoutRequest): Promise<{ url: string }>;
  /** verify the provider signature BEFORE trusting a webhook */
  verifyWebhook(body: string, signature: string): Promise<{ businessId: string; amountMinor: number; reference: string } | null>;
}
/** null = manual billing: the customer pays you directly and the Super Admin records it. */
export const gateway: PaymentGateway | null = null;
