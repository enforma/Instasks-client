import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').toLowerCase();
  const location = (searchParams.get('location') || '').toLowerCase();
  const providers = await prisma.provider.findMany({ take: 50, orderBy: { createdAt: 'desc' } });
  const filtered = providers.filter((p) => {
    const matchQ = !q || p.services.toLowerCase().includes(q) || p.businessName.toLowerCase().includes(q);
    const matchLoc = !location || (p.location || '').toLowerCase().includes(location);
    return matchQ && matchLoc;
  });
  return NextResponse.json({ providers: filtered });
}