import { z } from 'zod';

export const createLinkSchema = z.object({
  url_original: z.string().min(1, 'A URL de destino é obrigatória.'),
  alias: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val === '' ? undefined : val)),
  expira_em: z
    .string()
    .datetime({ message: 'Data de expiração deve estar no formato ISO 8601.' })
    .nullable()
    .optional()
});

export const updateLinkSchema = z
  .object({
    url_original: z.string().min(1).optional(),
    ativo: z.boolean().optional(),
    expira_em: z
      .string()
      .datetime({ message: 'Data de expiração deve estar no formato ISO 8601.' })
      .nullable()
      .optional()
  })
  .refine(
    (data) =>
      data.url_original !== undefined ||
      data.ativo !== undefined ||
      data.expira_em !== undefined,
    { message: 'Informe ao menos um campo para atualização.' }
  );

export const linkIdParamSchema = z.object({
  id: z.coerce.number().int().positive('ID de link inválido.')
});

export type CreateLinkInput = z.infer<typeof createLinkSchema>;
export type UpdateLinkInput = z.infer<typeof updateLinkSchema>;
