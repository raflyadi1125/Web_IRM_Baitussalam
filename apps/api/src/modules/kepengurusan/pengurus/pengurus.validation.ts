import { z } from 'zod';

export const statusPengurusEnum = z.enum(['AKTIF', 'NONAKTIF']);

// status TIDAK diberi .default() supaya PATCH tanpa status tidak mereset ke AKTIF.
// Default AKTIF diisi di service saat create.
export const createPengurusSchema = z.object({
  nama: z.string().trim().min(2, 'Nama minimal 2 karakter'),
  email: z.string().trim().toLowerCase().email('Format email tidak valid'),
  noHp: z.string().trim().min(8, 'No. HP minimal 8 digit').max(20),
  jabatan: z.string().trim().min(2),
  periode: z.string().trim().min(4, 'Periode wajib diisi, contoh: 2025/2026'),
  status: statusPengurusEnum.optional(),
});

export const updatePengurusSchema = createPengurusSchema.partial();

export const listPengurusQuery = z.object({ periode: z.string().trim().optional() });

export type CreatePengurusInput = z.infer<typeof createPengurusSchema>;
export type UpdatePengurusInput = z.infer<typeof updatePengurusSchema>;