/**
 * Nilai enum Prisma yang dipakai modul pembayaran, dikumpulkan di satu tempat.
 * Pastikan enum di schema.prisma memuat nilai-nilai ini (lihat schema-pembayaran.prisma).
 */
export const METODE = {
  TUNAI: 'TUNAI',
  QRIS: 'QRIS',
  TRANSFER: 'TRANSFER', // bank / virtual account / e-wallet selain QRIS
} as const;
export type Metode = (typeof METODE)[keyof typeof METODE];

/** Nilai StatusTransaksi untuk transaksi yang sudah final (otomatis dari pembayaran lunas). */
export const STATUS_TRANSAKSI_DISETUJUI = 'DISETUJUI' as const;

/** Kategori pemasukan untuk iuran kas; dibuat otomatis jika belum ada. */
export const KATEGORI_IURAN = 'Iuran Kas';

/** Hanya role ini yang boleh melihat dan memproses konfirmasi pembayaran QRIS. Samakan penulisannya dengan shared/constants/roles. */
export const ROLE_BENDAHARA = 'bendahara' as const;