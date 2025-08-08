import { NextRequest, NextResponse } from 'next/server';
import { ClientRequestSchema } from '@/lib/validation';
import { prisma } from '@/lib/prisma';
import { clientAgentNegotiate } from '@/lib/agents';

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const data = ClientRequestSchema.parse(json);
    const project = await prisma.project.create({ data: { title: data.title, description: data.description, status: 'negotiation' } });
    const result = await clientAgentNegotiate(data);
    return NextResponse.json({ projectId: project.id, ...result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}