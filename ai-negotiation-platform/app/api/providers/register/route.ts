import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ProviderSchema } from '@/lib/validation';

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const data = ProviderSchema.parse(json);
    const created = await prisma.provider.create({ data });
    return NextResponse.json({ providerId: created.id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}