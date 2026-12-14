import { db } from '../../../config/database';
import { AppError } from '../../../shared/errors/app-error';
import { auditAman } from '../../pembayaran/audit-aman';
import { bayarManual } from '../../pembayaran/pembayaran.service';

/** Nilai UserStatus untuk anggota aktif. Samakan dengan enum UserStatus di schema. */
const STATUS_USER_AKTIF = 'AKTIF' as const;

// bulan di API berbentuk "YYYY-MM"; di database disimpan sebagai angka bulan + tahun
const parseBulan = (s: string) => {
  const [tahun, bulan] = s.split('-').map(Number);
  return { tahun, bulan };
};

// Data iuran beserta nama anggota dan pembayaran terbaru (berjalan atau ditolak)
const denganRelasi = () =>
  db.orm.public.Iuran
    .include('user', (u) => u.select('id', 'nama'))
    .include('pembayaran', (p) =>
      p
        .where((x) => x.status.in(['PENDING', 'DIBAYAR', 'DITOLAK']))
        .orderBy((x) => x.id.desc())
        .limit(1)
        .select('orderId', 'status', 'catatan'),
    );

export const list = (q: { bulan?: string; userId?: number; status?: 'BELUM' | 'LUNAS' }) => {
  const status = q.status ? (q.status === 'LUNAS' ? ('LUNAS' as const) : ('BELUM_BAYAR' as const)) : undefined;
  return denganRelasi()
    .where({
      ...(q.bulan ? parseBulan(q.bulan) : {}),
      ...(q.userId ? { userId: q.userId } : {}),
      ...(status ? { status } : {}),
    })
    .orderBy([(t) => t.tahun.desc(), (t) => t.bulan.desc(), (t) => t.userId.asc()])
    .all();
};

export const myIuran = (userId: number) =>
  denganRelasi()
    .where({ userId })
    .orderBy([(t) => t.tahun.desc(), (t) => t.bulan.desc()])
    .all();

export const create = async (input: { userId: number; bulan: string; jumlah: number }) => {
  const data = { userId: input.userId, ...parseBulan(input.bulan) };
  if (await db.orm.public.Iuran.where(data).first()) {
    throw new AppError('Iuran anggota untuk bulan ini sudah ada', 409);
  }
  const baru = await db.orm.public.Iuran.create({ ...data, jumlah: String(input.jumlah) });
  return denganRelasi().where({ id: baru.id }).first();
};

// Buat tagihan iuran untuk semua anggota aktif pada bulan tertentu.
export const generate = async (bulan: string, jumlah: number, actorId: number) => {
  const users = await db.orm.public.User
    .where({ status: STATUS_USER_AKTIF })
    .where((u) => u.role.neq('ADMIN'))
    .select('id')
    .all();
  const periode = parseBulan(bulan);
  const dibuat = users.length
    ? await db.orm.public.Iuran.createAndCount(
        users.map((u) => ({ userId: u.id, jumlah: String(jumlah), ...periode })),
        { onConflict: 'skip', conflictOn: ['userId', 'bulan', 'tahun'] },
      )
    : 0;
  await auditAman(actorId, 'GENERATE', 'Iuran', undefined, { bulan, jumlah, dibuat });
  return { dibuat, totalAnggota: users.length };
};

// Pembayaran tunai dicatat bendahara: lewat jalur yang sama dengan pembayaran manual
// (iuran LUNAS + transaksi pemasukan otomatis, tidak bisa dobel).
export const bayar = (id: number, actorId: number) => bayarManual(id, { metode: 'TUNAI' }, actorId);

export const remove = async (id: number) => {
  const ada = await db.orm.public.Iuran.where({ id }).first();
  if (!ada) throw new AppError('Iuran tidak ditemukan', 404);
  await db.orm.public.Iuran.where({ id }).delete();
};