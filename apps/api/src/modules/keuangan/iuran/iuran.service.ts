import { db } from '../../../config/database';
import { AppError } from '../../../shared/errors/app-error';
import { logAudit } from '../../audit/audit.service';
import { bayarManual } from '../../pembayaran/pembayaran.service';

/** Nilai UserStatus untuk anggota aktif. Samakan dengan enum UserStatus di schema. */
const STATUS_USER_AKTIF = 'AKTIF' as const;

// bulan di API berbentuk "YYYY-MM"; di database disimpan sebagai angka bulan + tahun
const parseBulan = (s: string) => {
  const [tahun, bulan] = s.split('-').map(Number);
  return { tahun, bulan };
};

const include = {
  user: { select: { id: true, nama: true } },
  // pembayaran online yang masih berjalan, agar tampilan bisa menunjukkan "menunggu konfirmasi"
  pembayaran: {
    where: { status: { in: ['PENDING', 'DIBAYAR'] as ('PENDING' | 'DIBAYAR')[] } },
    orderBy: { id: 'desc' as const },
    take: 1,
    select: { orderId: true, status: true },
  },
};

export const list = (q: { bulan?: string; userId?: number; status?: 'BELUM' | 'LUNAS' }) => {
  const status = q.status ? (q.status === 'LUNAS' ? ('LUNAS' as const) : ('BELUM_BAYAR' as const)) : undefined;
  return db.iuran.findMany({
    where: {
      ...(q.bulan ? parseBulan(q.bulan) : {}),
      ...(q.userId ? { userId: q.userId } : {}),
      ...(status ? { status } : {}),
    },
    include,
    orderBy: [{ tahun: 'desc' }, { bulan: 'desc' }, { userId: 'asc' }],
  });
};

export const myIuran = (userId: number) =>
  db.iuran.findMany({ where: { userId }, include, orderBy: [{ tahun: 'desc' }, { bulan: 'desc' }] });

export const create = (input: { userId: number; bulan: string; jumlah: number }) =>
  db.iuran.create({ data: { userId: input.userId, jumlah: input.jumlah, ...parseBulan(input.bulan) }, include });

// Buat tagihan iuran untuk semua anggota aktif pada bulan tertentu.
export const generate = async (bulan: string, jumlah: number, actorId: number) => {
  const users = await db.user.findMany({ where: { status: STATUS_USER_AKTIF, role: { not: 'ADMIN' } }, select: { id: true } });
  const periode = parseBulan(bulan);
  const result = await db.iuran.createMany({
    data: users.map((u) => ({ userId: u.id, jumlah, ...periode })),
    skipDuplicates: true,
  });
  await logAudit(actorId, 'GENERATE', 'Iuran', undefined, { bulan, jumlah, dibuat: result.count });
  return { dibuat: result.count, totalAnggota: users.length };
};

// Pembayaran tunai dicatat bendahara: lewat jalur yang sama dengan pembayaran manual
// (iuran LUNAS + transaksi pemasukan otomatis, tidak bisa dobel).
export const bayar = (id: number, actorId: number) => bayarManual(id, { metode: 'TUNAI' }, actorId);

export const remove = async (id: number) => {
  const ada = await db.iuran.findUnique({ where: { id }, select: { id: true } });
  if (!ada) throw new AppError('Iuran tidak ditemukan', 404);
  await db.iuran.delete({ where: { id } });
};