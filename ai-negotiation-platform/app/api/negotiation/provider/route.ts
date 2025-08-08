import { NextRequest, NextResponse } from 'next/server';
import { providerAgentRespond } from '@/lib/agents';

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const { providerId, clientSummary, basePrice, minPrice, maxWorkload } = json as {
      providerId: string;
      clientSummary: string;
      basePrice?: number;
      minPrice?: number;
      maxWorkload?: number;
    };
    if (!providerId || !clientSummary) throw new Error('Missing fields');
    const result = await providerAgentRespond({ providerId, clientSummary, basePrice, minPrice, maxWorkload });
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}