import { z } from 'zod';

export const iuranParam = z.object({ iuranId: z.coerce.number().int().positive() });
export const orderParam = z.object({ orderId: z.string().min(1).max(100) });

/** Pembayaran manual oleh bendahara (tunai / transfer yang dicek sendiri). */
export const manualSchema = z.object({
  metode: z.enum(['TUNAI', 'TRANSFER']).default('TUNAI'),
  tanggalBayar: z.coerce.date().optional(),
});

/** Notifikasi dari Midtrans; field lain dibiarkan lewat. */
export const notifikasiSchema = z
  .object({
    order_id: z.string(),
    status_code: z.string(),
    gross_amount: z.string(),
    signature_key: z.string(),
    transaction_status: z.string(),
    fraud_status: z.string().optional(),
    payment_type: z.string().optional(),
  })
  .passthrough();

export type ManualInput = z.infer<typeof manualSchema>;

export const tolakSchema = z.object({ catatan: z.string().trim().min(3, 'Alasan penolakan wajib diisi').max(300) });
export type TolakInput = z.infer<typeof tolakSchema>;

/** Metode yang dipilih anggota saat mengunggah foto bukti (dikirim lewat query string). */
export const METODE_BUKTI = ['QRIS', 'EWALLET', 'TRANSFER', 'TUNAI'] as const;
export const buktiQuery = z.object({ metode: z.enum(METODE_BUKTI) });
export type MetodeBukti = (typeof METODE_BUKTI)[number];