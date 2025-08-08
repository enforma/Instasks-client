import { prisma } from './prisma';
import OpenAI from 'openai';

const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;

export async function findTopProvidersForRequest(req: {
  description: string;
  category?: string;
  location?: string;
}) {
  const providers = await prisma.provider.findMany({
    take: 50,
    orderBy: { rating: 'desc' },
  });
  const query = `${req.category ?? ''} ${req.description}`.toLowerCase();
  const filtered = providers
    .map((p) => ({
      provider: p,
      score:
        (p.services.toLowerCase().includes(query) ? 2 : 0) +
        (req.location && p.location?.toLowerCase().includes(req.location.toLowerCase()) ? 1 : 0) +
        (p.rating ?? 0) / 5,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.provider);
  return filtered;
}

export async function clientAgentNegotiate(input: {
  title: string;
  description: string;
  budgetMin?: number;
  budgetMax?: number;
  deadlineDays?: number;
}) {
  const providers = await findTopProvidersForRequest({ description: input.description });
  if (!openai) {
    return {
      summary: 'AI is not configured; returning top providers based on matching and ratings.',
      providers,
      suggestedPrice: input.budgetMax ?? input.budgetMin ?? 0,
      suggestedDeadlineDays: input.deadlineDays ?? 7,
    };
  }
  const system = `You assist clients in selecting providers and negotiating based on price, time, and reviews.`;
  const user = `Task: ${input.title}\nDescription: ${input.description}\nBudget: ${input.budgetMin ?? ''}-${input.budgetMax ?? ''}\nDeadlineDays: ${input.deadlineDays ?? ''}\nProviders: ${providers
    .map((p) => `${p.businessName} | ${p.services} | rating ${p.rating ?? 'n/a'} | price ${p.priceRange ?? 'n/a'}`)
    .join('; ')}`;
  const resp = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  });
  const summary = resp.choices[0]?.message?.content ?? 'No summary produced.';
  return { summary, providers };
}

export async function providerAgentRespond(input: {
  providerId: string;
  clientSummary: string;
  basePrice?: number;
  minPrice?: number;
  maxWorkload?: number;
}) {
  const provider = await prisma.provider.findUnique({ where: { id: input.providerId } });
  if (!provider) throw new Error('Provider not found');
  if (!openai) {
    return { response: 'AI is not configured; using provider baseline.', offerPrice: input.basePrice ?? 0, etaDays: 7 };
  }
  const system = `You respond to client inquiries on behalf of a service provider, negotiating price and deadlines within constraints.`;
  const user = `Provider: ${provider.businessName}\nServices: ${provider.services}\nClient: ${input.clientSummary}\nBasePrice: ${input.basePrice ?? ''}\nMinPrice: ${input.minPrice ?? ''}\nMaxWorkload: ${input.maxWorkload ?? ''}`;
  const resp = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  });
  const response = resp.choices[0]?.message?.content ?? 'No response produced.';
  return { response };
}