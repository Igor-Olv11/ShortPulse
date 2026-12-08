import { z } from 'zod';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const statsQuerySchema = z.object({
  from: z
    .string()
    .regex(dateRegex, 'Parâmetro "from" deve estar no formato YYYY-MM-DD.')
    .optional(),
  to: z
    .string()
    .regex(dateRegex, 'Parâmetro "to" deve estar no formato YYYY-MM-DD.')
    .optional()
});

export type StatsQueryInput = z.infer<typeof statsQuerySchema>;
