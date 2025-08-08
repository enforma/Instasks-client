import Stripe from 'stripe';

export const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2023-10-16' })
  : (null as unknown as Stripe);

export function requireStripe() {
  if (!stripe) throw new Error('Stripe is not configured');
  return stripe;
}