import { db } from '../../config/database';
import { AppError } from '../../shared/errors/app-error';
import { PERMISSIONS } from '../../shared/constants/permissions';
import { logAudit } from '../audit/audit.service';
import {
  clientKey,
  createSnapTransaction,
  mapMetode,
  mapStatus,
  snapJsUrl,
  verifySignature,
  type MidtransNotification,
} from './midtrans.service';
import { KATEGORI_IURAN, STATUS_TRANSAKSI_DISETUJUI, type Metode } from './pembayaran.constants';
import type { ManualInput, TolakInput } from './pembayaran.validation';

const PENDING_REUSE_MS = 12 * 60 * 60 * 1000;

const getKategoriIuranId = async () => {
  const ada = await db.kategoriKeuangan.findFirst({ where: { nama: KATEGORI_IURAN, jenis: 'PEMASUKAN' } });
  if (ada) return ada.id;
  const baru = await db.kategoriKeuangan.create({ data: { nama: KATEGORI_IURAN, jenis: 'PEMASUKAN' } });
  return baru.id;
};

/**
 * Menandai iuran LUNAS dan mencatat Transaksi pemasukan. Dipanggil hanya setelah
 * bendahara menyetujui (QRIS) atau saat bendahara mencatat manual. Mengembalikan
 * false jika iuran sudah lunas, sehingga transaksi tidak pernah dobel.
 */
const lunasiIuran = async (
  iuranId: number,
  opts: { metode: Metode; tanggal: Date; actorId: number; disetujuiOlehId: number },
) => {
  const iuran = await db.iuran.findUnique({ where: { id: iuranId } });
  if (!iuran) throw new AppError('Iuran tidak ditemukan', 404);

  const claim = await db.iuran.updateMany({
    where: { id: iuranId, status: 'BELUM_BAYAR' },
    data: { status: 'LUNAS', tanggalBayar: opts.tanggal, metode: opts.metode },
  });
  if (claim.count === 0) return false;

  try {
    const kategoriId = await getKategoriIuranId();
    await db.transaksi.create({
      data: {
        tanggal: opts.tanggal,
        jenis: 'PEMASUKAN',
        jumlah: iuran.jumlah,
        keterangan: `Iuran kas ${iuran.bulan}/${iuran.tahun} (anggota #${iuran.userId})`,
        metode: opts.metode,
        status: STATUS_TRANSAKSI_DISETUJUI,
        disetujuiPada: opts.tanggal,
        kategori: { connect: { id: kategoriId } },
        dicatatOleh: { connect: { id: opts.actorId } },
        disetujuiOleh: { connect: { id: opts.disetujuiOlehId } },
        iuran: { connect: { id: iuranId } },
      },
    });
  } catch (err) {
    await db.iuran.update({ where: { id: iuranId }, data: { status: 'BELUM_BAYAR', tanggalBayar: null, metode: null } });
    throw err;
  }
  return true;
};

const snapResult = (p: { orderId: string; snapToken: string | null; redirectUrl: string | null }) => ({
  orderId: p.orderId,
  snapToken: p.snapToken,
  redirectUrl: p.redirectUrl,
  clientKey: clientKey(),
  snapJsUrl: snapJsUrl(),
});

const adaMenungguKonfirmasi = (iuranId: number) =>
  db.pembayaran.findFirst({ where: { iuranId, status: 'DIBAYAR' }, select: { id: true } });

/** Anggota memulai pembayaran online (QRIS, VA bank, e-wallet) untuk iurannya sendiri. */
export const mulaiBayar = async (iuranId: number, user: { id: number; email?: string }) => {
  const iuran = await db.iuran.findUnique({ where: { id: iuranId } });
  if (!iuran) throw new AppError('Iuran tidak ditemukan', 404);
  if (iuran.userId !== user.id) throw new AppError('Bukan iuran Anda', 403);
  if (iuran.status === 'LUNAS') throw new AppError('Iuran sudah lunas', 409);
  if (await adaMenungguKonfirmasi(iuranId)) {
    throw new AppError('Pembayaran Anda sudah masuk dan sedang menunggu konfirmasi bendahara', 409);
  }

  const reuse = await db.pembayaran.findFirst({
    where: { iuranId, status: 'PENDING', snapToken: { not: null }, createdAt: { gt: new Date(Date.now() - PENDING_REUSE_MS) } },
    orderBy: { id: 'desc' },
  });
  if (reuse) return snapResult(reuse);

  const orderId = `IURAN-${iuranId}-${Date.now()}`;
  const snap = await createSnapTransaction({
    orderId,
    grossAmount: Math.round(Number(iuran.jumlah)),
    itemName: `Iuran kas ${iuran.bulan}/${iuran.tahun}`,
    email: user.email,
  });
  const p = await db.pembayaran.create({
    data: { orderId, userId: user.id, iuranId, jumlah: iuran.jumlah, snapToken: snap.token, redirectUrl: snap.redirectUrl },
  });
  return snapResult(p);
};

/**
 * Webhook Midtrans. Pembayaran yang berhasil HANYA berstatus DIBAYAR (menunggu
 * konfirmasi bendahara); iuran dan transaksi belum disentuh. Aman dipanggil berulang.
 */
export const handleNotification = async (n: MidtransNotification) => {
  if (!verifySignature(n)) throw new AppError('Signature tidak valid', 403);

  const p = await db.pembayaran.findUnique({ where: { orderId: n.order_id } });
  if (!p) throw new AppError('Order tidak ditemukan', 404);
  if (p.status === 'DIBAYAR' || p.status === 'DIKONFIRMASI' || p.status === 'DITOLAK') return;
  if (Number(n.gross_amount) !== Number(p.jumlah)) throw new AppError('Jumlah tidak cocok', 400);

  const status = mapStatus(n);
  await db.pembayaran.update({
    where: { id: p.id },
    data: { status, metodeGateway: n.payment_type, ...(status === 'DIBAYAR' ? { paidAt: new Date() } : {}) },
  });
  if (status === 'DIBAYAR') {
    await logAudit(p.userId, 'UPDATE', 'Pembayaran', p.id, { orderId: p.orderId, iuranId: p.iuranId, via: 'MIDTRANS', status });
  }
};

/** Daftar pembayaran QRIS/online yang menunggu konfirmasi (untuk notifikasi header bendahara). */
export const daftarKonfirmasi = async () => {
  const where = { status: 'DIBAYAR' as const };
  const [items, total] = await Promise.all([
    db.pembayaran.findMany({
      where,
      orderBy: { paidAt: 'asc' },
      take: 50,
      select: {
        id: true,
        orderId: true,
        jumlah: true,
        metodeGateway: true,
        paidAt: true,
        user: { select: { id: true, email: true } },
        iuran: { select: { id: true, bulan: true, tahun: true } },
      },
    }),
    db.pembayaran.count({ where }),
  ]);
  return { items, total };
};

/** Bendahara menyetujui: iuran LUNAS dan masuk ke transaksi/saldo. */
export const setujui = async (orderId: string, actorId: number) => {
  const p = await db.pembayaran.findUnique({ where: { orderId } });
  if (!p) throw new AppError('Pembayaran tidak ditemukan', 404);

  const claim = await db.pembayaran.updateMany({
    where: { id: p.id, status: 'DIBAYAR' },
    data: { status: 'DIKONFIRMASI', dikonfirmasiPada: new Date() },
  });
  if (claim.count === 0) throw new AppError('Pembayaran ini sudah diproses', 409);

  try {
    const baru = await lunasiIuran(p.iuranId, {
      metode: mapMetode(p.metodeGateway ?? undefined),
      tanggal: p.paidAt ?? new Date(),
      actorId: p.userId,
      disetujuiOlehId: actorId,
    });
    await logAudit(actorId, 'UPDATE', 'Pembayaran', p.id, {
      orderId,
      iuranId: p.iuranId,
      aksi: 'SETUJU',
      ...(baru ? {} : { catatan: 'Iuran sudah lunas sebelumnya, cek/refund manual' }),
    });
  } catch (err) {
    await db.pembayaran.update({ where: { id: p.id }, data: { status: 'DIBAYAR', dikonfirmasiPada: null } });
    throw err;
  }
  return { orderId, status: 'DIKONFIRMASI' as const };
};

/** Bendahara menolak. Iuran tetap BELUM_BAYAR; pengembalian dana dilakukan manual di luar sistem. */
export const tolak = async (orderId: string, input: TolakInput, actorId: number) => {
  const p = await db.pembayaran.findUnique({ where: { orderId } });
  if (!p) throw new AppError('Pembayaran tidak ditemukan', 404);
  const claim = await db.pembayaran.updateMany({
    where: { id: p.id, status: 'DIBAYAR' },
    data: { status: 'DITOLAK', dikonfirmasiPada: new Date(), catatan: input.catatan },
  });
  if (claim.count === 0) throw new AppError('Pembayaran ini sudah diproses', 409);
  await logAudit(actorId, 'UPDATE', 'Pembayaran', p.id, { orderId, iuranId: p.iuranId, aksi: 'TOLAK', catatan: input.catatan });
  return { orderId, status: 'DITOLAK' as const };
};

/** Bendahara mencatat pembayaran tunai / transfer manual. */
export const bayarManual = async (iuranId: number, input: ManualInput, actorId: number) => {
  if (await adaMenungguKonfirmasi(iuranId)) {
    throw new AppError('Ada pembayaran QRIS menunggu konfirmasi untuk iuran ini. Setujui atau tolak dulu.', 409);
  }
  const ok = await lunasiIuran(iuranId, {
    metode: input.metode,
    tanggal: input.tanggalBayar ?? new Date(),
    actorId,
    disetujuiOlehId: actorId,
  });
  if (!ok) throw new AppError('Iuran sudah lunas', 409);
  await logAudit(actorId, 'UPDATE', 'Iuran', iuranId, { via: 'MANUAL', metode: input.metode });
  return db.iuran.findUnique({ where: { id: iuranId }, include: { transaksi: true } });
};

/** Untuk polling dari frontend setelah popup pembayaran ditutup. */
export const getStatus = async (orderId: string, user: { id: number; role: string }) => {
  const p = await db.pembayaran.findUnique({ where: { orderId }, include: { iuran: { select: { id: true, status: true } } } });
  if (!p) throw new AppError('Pembayaran tidak ditemukan', 404);
  const boleh = p.userId === user.id || (PERMISSIONS.keuangan as readonly string[]).includes(user.role);
  if (!boleh) throw new AppError('Tidak berhak', 403);
  return { orderId: p.orderId, status: p.status, catatan: p.catatan, iuranId: p.iuranId, iuranStatus: p.iuran.status };
};