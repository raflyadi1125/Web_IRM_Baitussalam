import 'temporal-polyfill/global';

/** Prisma 8 menolak Date untuk kolom timestamptz; harus Temporal.Instant. */
export const keInstant = (d: Date) => Temporal.Instant.fromEpochMilliseconds(d.getTime());

export const sekarang = () => keInstant(new Date());