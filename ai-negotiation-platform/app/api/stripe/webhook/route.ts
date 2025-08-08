import { NextRequest, NextResponse } from 'next/server';
import { requireStripe } from '@/lib/stripe';

export async function POST(req: NextRequest) {
  try {
    const stripe = requireStripe();
    const sig = req.headers.get('stripe-signature');
    if (!sig) throw new Error('Missing signature');
    const body = await req.text();
    const event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!);

    // TODO: handle payment_intent.succeeded, payment_intent.captured, payment_intent.canceled
    console.log('Stripe event', event.type);

    return NextResponse.json({ received: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}