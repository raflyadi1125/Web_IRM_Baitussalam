import { db } from '../../config/database';
import { AppError } from '../../shared/errors/app-error';
import { sekarang } from '../../shared/utils/waktu';
import { generateQr, verifyQrToken } from './qr.service';
import type { ManualAbsensiInput } from './absensi.validation';

const HARI = 86_400_000;
const WIB = 7 * 3_600_000;

/** Absensi hanya diterima selama kegiatan berlangsung. */
const pastikanBerlangsung = async (kegiatanId: number) => {
  const k = await db.orm.public.Kegiatan.where({ id: kegiatanId }).first();
  if (!k) throw new AppError('Kegiatan tidak ditemukan', 404);
  if (k.status === 'DIBATALKAN') throw new AppError('Kegiatan dibatalkan', 400);

  const mulai = k.tanggalMulai.epochMilliseconds;
  // Tanpa jam selesai: sampai akhir hari itu (WIB)
  const selesai = k.tanggalSelesai
    ? k.tanggalSelesai.epochMilliseconds
    : Math.floor((mulai + WIB) / HARI) * HARI + HARI - WIB;
  const kini = Date.now();
  if (kini < mulai) throw new AppError('Kegiatan belum dimulai', 400);
  if (kini >= selesai) throw new AppError('Kegiatan sudah selesai', 400);
  return k;
};

export const listByKegiatan = async (kegiatanId: number) =>
  db.orm.public.Absensi.where({ kegiatanId })
    .include('user', (u) => u.select('id', 'nama'))
    .orderBy((a) => a.waktuHadir.asc())
    .all();

export const myHistory = async (userId: number) =>
  db.orm.public.Absensi.where({ userId })
    .include('kegiatan', (k) => k.select('id', 'judul', 'tanggalMulai'))
    .orderBy((a) => a.waktuHadir.desc())
    .all();

// actorId = sekretaris/admin yang menginput manual (kolom dicatatOlehId).
export const markManual = async (input: ManualAbsensiInput, actorId?: number) => {
  await pastikanBerlangsung(input.kegiatanId);
  const pencatat = actorId ? { dicatatOlehId: actorId } : {};
  return db.orm.public.Absensi.upsert({
    create: {
      kegiatanId: input.kegiatanId,
      userId: input.userId,
      status: input.status,
      keterangan: input.keterangan ?? null,
      metode: 'MANUAL',
      ...pencatat,
    },
    update: {
      status: input.status,
      keterangan: input.keterangan ?? null,
      metode: 'MANUAL',
      waktuHadir: sekarang(),
      ...pencatat,
    },
    conflictOn: { kegiatanId: input.kegiatanId, userId: input.userId },
  });
};

export const qrForKegiatan = async (kegiatanId: number) => {
  await pastikanBerlangsung(kegiatanId);
  return generateQr(kegiatanId);
};

export const scan = async (token: string, userId: number) => {
  const kegiatanId = verifyQrToken(token);
  await pastikanBerlangsung(kegiatanId);

  const ada = await db.orm.public.Absensi.where({ kegiatanId, userId }).first();
  // Sudah hadir: jangan timpa waktu pertama
  if (ada?.status === 'HADIR') return { ...ada, sudahAbsen: true };
  // Izin/Sakit yang dicatat sekretaris tidak diubah diam-diam oleh scan
  if (ada && (ada.status === 'IZIN' || ada.status === 'SAKIT')) {
    throw new AppError(
      `Anda tercatat ${ada.status === 'IZIN' ? 'izin' : 'sakit'} pada kegiatan ini. Hubungi sekretaris jika ingin diubah.`,
      409,
    );
  }

  const row = await db.orm.public.Absensi.upsert({
    create: { kegiatanId, userId, status: 'HADIR', metode: 'QR' },
    update: { status: 'HADIR', metode: 'QR', waktuHadir: sekarang() },
    conflictOn: { kegiatanId, userId },
  });
  return { ...row, sudahAbsen: false };
};

export const rekap = async (kegiatanId: number) => {
  const rows = await db.orm.public.Absensi.where({ kegiatanId })
    .groupBy('status')
    .aggregate((a) => ({ jumlah: a.count() }));
  const result: Record<string, number> = { HADIR: 0, IZIN: 0, SAKIT: 0, ALPA: 0 };
  for (const r of rows) result[r.status] = r.jumlah;
  return result;
};