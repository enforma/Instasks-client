import { NextRequest, NextResponse } from 'next/server';
import { requireStripe } from '@/lib/stripe';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const stripe = requireStripe();
    const json = await req.json();
    const { projectId, amount, currency = 'usd' } = json as { projectId: string; amount: number; currency?: string };
    if (!projectId || !amount) throw new Error('Missing fields');

    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency,
      capture_method: 'manual',
      automatic_payment_methods: { enabled: true },
    });

    await prisma.payment.upsert({
      where: { projectId },
      update: { stripePaymentIntentId: paymentIntent.id, amount, currency: currency.toUpperCase() },
      create: { projectId, stripePaymentIntentId: paymentIntent.id, amount, currency: currency.toUpperCase() },
    });

    return NextResponse.json({ clientSecret: paymentIntent.client_secret });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}