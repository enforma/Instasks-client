import { z } from 'zod';

export const ProviderSchema = z.object({
  businessName: z.string().min(1),
  contactName: z.string().min(1),
  phone: z.string().optional(),
  email: z.string().email(),
  location: z.string().optional(),
  services: z.string().min(1),
  priceRange: z.string().optional(),
  availableHours: z.string().optional(),
  turnaroundTime: z.string().optional(),
  yearsOfExperience: z.coerce.number().int().nonnegative().optional(),
  portfolioUrl: z.string().url().optional().or(z.literal('')),
  licenses: z.string().optional(),
  serviceArea: z.string().optional(),
  stripeAccountId: z.string().optional(),
  profileImageUrl: z.string().url().optional().or(z.literal('')),
});

export const ClientRequestSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  category: z.string().optional(),
  location: z.string().optional(),
  budgetMin: z.coerce.number().int().nonnegative().optional(),
  budgetMax: z.coerce.number().int().nonnegative().optional(),
  deadlineDays: z.coerce.number().int().positive().optional(),
  email: z.string().email().optional(),
});