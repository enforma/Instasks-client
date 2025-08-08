import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const { projectId, taskDescription, price, currency = 'USD', paymentTerms, timeline, disputePolicy } = json as any;
    if (!projectId || !taskDescription || !price || !paymentTerms || !timeline || !disputePolicy) throw new Error('Missing fields');
    const contract = await prisma.contract.upsert({
      where: { projectId },
      update: { taskDescription, price, currency, paymentTerms, timeline, disputePolicy },
      create: { projectId, taskDescription, price, currency, paymentTerms, timeline, disputePolicy },
    });
    return NextResponse.json({ contractId: contract.id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}