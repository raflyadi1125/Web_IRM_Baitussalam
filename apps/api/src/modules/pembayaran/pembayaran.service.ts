import { db } from '../../config/database';
import { AppError } from '../../shared/errors/app-error';
import { PERMISSIONS } from '../../shared/constants/permissions';
import { auditAman } from './audit-aman';
import { keInstant, sekarang } from '../../shared/utils/waktu';
import {
  clientKey,
  createSnapTransaction,
  mapMetode,
  mapStatus,
  snapJsUrl,
  verifySignature,
  type MidtransNotification,
} from './midtrans.service';
import { KATEGORI_IURAN, METODE, STATUS_TRANSAKSI_DISETUJUI, type Metode } from './pembayaran.constants';
import type { ManualInput, MetodeBukti, TolakInput } from './pembayaran.validation';
import { hapusBukti, pathBukti, simpanBukti } from './bukti.storage';

const PENDING_REUSE_MS = 12 * 60 * 60 * 1000;

/**
 * Nilai kolom `metodeGateway` untuk pembayaran dengan foto bukti.
 * Dipakai untuk label di panel bendahara dan untuk menentukan metode transaksi.
 */
const GATEWAY_DARI_BUKTI: Record<MetodeBukti, string> = {
  QRIS: 'qris',
  EWALLET: 'ewallet',
  TRANSFER: 'bank_transfer',
  TUNAI: 'cash',
};

/** Metode transaksi dari kolom metodeGateway (Midtrans maupun bukti foto). */
const metodeDariPembayaran = (gateway?: string | null): Metode =>
  gateway === 'cash' ? METODE.TUNAI : mapMetode(gateway ?? undefined);

const getKategoriIuranId = async () => {
  const where = { nama: KATEGORI_IURAN, jenis: 'PEMASUKAN' as const };
  const ada = await db.orm.public.KategoriKeuangan.where(where).first();
  if (ada) return ada.id;
  const baru = await db.orm.public.KategoriKeuangan.create(where);
  return baru.id;
};

/**
 * Menandai iuran LUNAS dan mencatat Transaksi pemasukan. Dipanggil hanya setelah
 * bendahara menyetujui (QRIS) atau saat bendahara mencatat manual. Mengembalikan
 * false jika iuran sudah lunas, sehingga transaksi tidak pernah dobel.
 */
const lunasiIuran = async (
  iuranId: number,
  opts: { metode: Metode; tanggal: Temporal.Instant; actorId: number; disetujuiOlehId: number },
) => {
  const iuran = await db.orm.public.Iuran.where({ id: iuranId }).first();
  if (!iuran) throw new AppError('Iuran tidak ditemukan', 404);
  const anggota = await db.orm.public.User.where({ id: iuran.userId }).first();
  const kategoriId = await getKategoriIuranId();

  // Satu transaksi database: kalau salah satu langkah gagal, semuanya dibatalkan.
  return db.transaction(async (tx) => {
    const diklaim = await tx.orm.public.Iuran
      .where({ id: iuranId, status: 'BELUM_BAYAR' })
      .updateAndCount({ status: 'LUNAS', tanggalBayar: opts.tanggal, metode: opts.metode });
    if (diklaim === 0) return false;

    const transaksi = await tx.orm.public.Transaksi.create({
      tanggal: opts.tanggal,
      jenis: 'PEMASUKAN',
      jumlah: iuran.jumlah,
      keterangan: `Iuran kas ${iuran.bulan}/${iuran.tahun} - ${anggota?.nama ?? 'Anggota'}`,
      metode: opts.metode,
      status: STATUS_TRANSAKSI_DISETUJUI,
      disetujuiPada: opts.tanggal,
      kategoriId,
      dicatatOlehId: opts.actorId,
      disetujuiOlehId: opts.disetujuiOlehId,
    });
    await tx.orm.public.Iuran.where({ id: iuranId }).update({ transaksiId: transaksi.id });
    return true;
  });
};

const snapResult = (p: { orderId: string; snapToken: string | null; redirectUrl: string | null }) => ({
  orderId: p.orderId,
  snapToken: p.snapToken,
  redirectUrl: p.redirectUrl,
  clientKey: clientKey(),
  snapJsUrl: snapJsUrl(),
});

const adaMenungguKonfirmasi = (iuranId: number) =>
  db.orm.public.Pembayaran.where({ iuranId, status: 'DIBAYAR' }).first();

/** Anggota memulai pembayaran online (QRIS, VA bank, e-wallet) untuk iurannya sendiri. */
export const mulaiBayar = async (iuranId: number, user: { id: number; email?: string }) => {
  const iuran = await db.orm.public.Iuran.where({ id: iuranId }).first();
  if (!iuran) throw new AppError('Iuran tidak ditemukan', 404);
  if (iuran.userId !== user.id) throw new AppError('Bukan iuran Anda', 403);
  if (iuran.status === 'LUNAS') throw new AppError('Iuran sudah lunas', 409);
  if (await adaMenungguKonfirmasi(iuranId)) {
    throw new AppError('Pembayaran Anda sudah masuk dan sedang menunggu konfirmasi bendahara', 409);
  }

  const reuse = await db.orm.public.Pembayaran
    .where({ iuranId, status: 'PENDING' })
    .where((t) => t.snapToken.isNotNull())
    .where((t) => t.createdAt.gt(keInstant(new Date(Date.now() - PENDING_REUSE_MS))))
    .orderBy((t) => t.id.desc())
    .first();
  if (reuse) return snapResult(reuse);

  const orderId = `IURAN-${iuranId}-${Date.now()}`;
  const snap = await createSnapTransaction({
    orderId,
    grossAmount: Math.round(Number(iuran.jumlah)),
    itemName: `Iuran kas ${iuran.bulan}/${iuran.tahun}`,
    email: user.email,
  });
  const p = await db.orm.public.Pembayaran.create({
    orderId,
    userId: user.id,
    iuranId,
    jumlah: iuran.jumlah,
    snapToken: snap.token,
    redirectUrl: snap.redirectUrl,
  });
  return snapResult(p);
};

/**
 * Anggota mengunggah foto bukti pembayaran (QRIS, e-wallet, transfer bank, atau foto uang tunai).
 * Pembayaran langsung berstatus DIBAYAR (menunggu konfirmasi bendahara); iuran belum lunas
 * sampai bendahara menyetujui. Jika sebelumnya ditolak, anggota boleh mengunggah ulang.
 */
export const unggahBukti = async (iuranId: number, user: { id: number }, metode: MetodeBukti, data: unknown) => {
  const iuran = await db.orm.public.Iuran.where({ id: iuranId }).first();
  if (!iuran) throw new AppError('Iuran tidak ditemukan', 404);
  if (iuran.userId !== user.id) throw new AppError('Bukan iuran Anda', 403);
  if (iuran.status === 'LUNAS') throw new AppError('Iuran sudah lunas', 409);
  if (await adaMenungguKonfirmasi(iuranId)) {
    throw new AppError('Pembayaran Anda sudah masuk dan sedang menunggu konfirmasi bendahara', 409);
  }

  // Validasi isi file dan simpan ke folder server (setelah semua pemeriksaan di atas lolos)
  const file = await simpanBukti(data);

  const orderId = `BUKTI-${iuranId}-${Date.now()}`;
  try {
    const p = await db.orm.public.Pembayaran.create({
      orderId,
      userId: user.id,
      iuranId,
      jumlah: iuran.jumlah,
      status: 'DIBAYAR',
      metodeGateway: GATEWAY_DARI_BUKTI[metode],
      paidAt: sekarang(),
      buktiFile: file.nama,
      buktiMime: file.mime,
    });
    await auditAman(user.id, 'CREATE', 'Pembayaran', p.id, { orderId, iuranId, via: 'BUKTI', metode });
    return { orderId, status: 'DIBAYAR' as const };
  } catch (err) {
    await hapusBukti(file.nama);
    throw err;
  }
};

/**
 * Webhook Midtrans. Pembayaran yang berhasil HANYA berstatus DIBAYAR (menunggu
 * konfirmasi bendahara); iuran dan transaksi belum disentuh. Aman dipanggil berulang.
 */
export const handleNotification = async (n: MidtransNotification) => {
  if (!verifySignature(n)) throw new AppError('Signature tidak valid', 403);

  const p = await db.orm.public.Pembayaran.where({ orderId: n.order_id }).first();
  if (!p) throw new AppError('Order tidak ditemukan', 404);
  if (p.status === 'DIBAYAR' || p.status === 'DIKONFIRMASI' || p.status === 'DITOLAK') return;
  if (Number(n.gross_amount) !== Number(p.jumlah)) throw new AppError('Jumlah tidak cocok', 400);

  const status = mapStatus(n);
  // Hanya diubah kalau status belum berubah sejak dibaca (webhook bisa datang berbarengan).
  const berubah = await db.orm.public.Pembayaran
    .where({ id: p.id, status: p.status })
    .updateAndCount({ status, metodeGateway: n.payment_type, ...(status === 'DIBAYAR' ? { paidAt: sekarang() } : {}) });
  if (berubah === 0) return;
  if (status === 'DIBAYAR') {
    await auditAman(p.userId, 'UPDATE', 'Pembayaran', p.id, { orderId: p.orderId, iuranId: p.iuranId, via: 'MIDTRANS', status });
  }
};

/**
 * Daftar pembayaran yang menunggu konfirmasi bendahara (foto bukti maupun online).
 * `adaBukti` menandakan ada foto yang bisa dilihat lewat endpoint bukti.
 */
export const daftarKonfirmasi = async () => {
  const [baris, hitung] = await Promise.all([
    db.orm.public.Pembayaran
      .where({ status: 'DIBAYAR' })
      .select('id', 'orderId', 'jumlah', 'metodeGateway', 'paidAt', 'buktiFile')
      .include('user', (u) => u.select('id', 'nama'))
      .include('iuran', (i) => i.select('id', 'bulan', 'tahun'))
      .orderBy((t) => t.paidAt.asc())
      .limit(50)
      .all(),
    db.orm.public.Pembayaran.where({ status: 'DIBAYAR' }).aggregate((a) => ({ n: a.count() })),
  ]);
  // Nama file di server tidak ikut dikirim ke klien
  const items = baris.map(({ buktiFile, ...lain }) => ({ ...lain, adaBukti: Boolean(buktiFile) }));
  return { items, total: Number(hitung.n) };
};

/** Bendahara menyetujui: iuran LUNAS dan masuk ke transaksi/saldo. */
export const setujui = async (orderId: string, actorId: number) => {
  const p = await db.orm.public.Pembayaran.where({ orderId }).first();
  if (!p) throw new AppError('Pembayaran tidak ditemukan', 404);

  const claim = await db.orm.public.Pembayaran
    .where({ id: p.id, status: 'DIBAYAR' })
    .updateAndCount({ status: 'DIKONFIRMASI', dikonfirmasiPada: sekarang() });
  if (claim === 0) throw new AppError('Pembayaran ini sudah diproses', 409);

  try {
    const baru = await lunasiIuran(p.iuranId, {
      metode: metodeDariPembayaran(p.metodeGateway),
      tanggal: p.paidAt ?? sekarang(),
      actorId: p.userId,
      disetujuiOlehId: actorId,
    });
    await auditAman(actorId, 'UPDATE', 'Pembayaran', p.id, {
      orderId,
      iuranId: p.iuranId,
      aksi: 'SETUJU',
      ...(baru ? {} : { catatan: 'Iuran sudah lunas sebelumnya, cek/refund manual' }),
    });
  } catch (err) {
    await db.orm.public.Pembayaran.where({ id: p.id }).update({ status: 'DIBAYAR', dikonfirmasiPada: null });
    throw err;
  }
  return { orderId, status: 'DIKONFIRMASI' as const };
};

/** Bendahara menolak. Iuran tetap BELUM_BAYAR; anggota bisa mengunggah ulang bukti yang benar. */
export const tolak = async (orderId: string, input: TolakInput, actorId: number) => {
  const p = await db.orm.public.Pembayaran.where({ orderId }).first();
  if (!p) throw new AppError('Pembayaran tidak ditemukan', 404);
  const claim = await db.orm.public.Pembayaran
    .where({ id: p.id, status: 'DIBAYAR' })
    .updateAndCount({ status: 'DITOLAK', dikonfirmasiPada: sekarang(), catatan: input.catatan });
  if (claim === 0) throw new AppError('Pembayaran ini sudah diproses', 409);
  await auditAman(actorId, 'UPDATE', 'Pembayaran', p.id, { orderId, iuranId: p.iuranId, aksi: 'TOLAK', catatan: input.catatan });
  return { orderId, status: 'DITOLAK' as const };
};

/** Bendahara mencatat pembayaran tunai / transfer manual. */
export const bayarManual = async (iuranId: number, input: ManualInput, actorId: number) => {
  if (await adaMenungguKonfirmasi(iuranId)) {
    throw new AppError('Ada pembayaran QRIS menunggu konfirmasi untuk iuran ini. Setujui atau tolak dulu.', 409);
  }
  const ok = await lunasiIuran(iuranId, {
    metode: input.metode,
    tanggal: input.tanggalBayar ? keInstant(input.tanggalBayar) : sekarang(),
    actorId,
    disetujuiOlehId: actorId,
  });
  if (!ok) throw new AppError('Iuran sudah lunas', 409);
  await auditAman(actorId, 'UPDATE', 'Iuran', iuranId, { via: 'MANUAL', metode: input.metode });
  return db.orm.public.Iuran.where({ id: iuranId }).include('transaksi').first();
};

/** Untuk polling dari frontend setelah popup pembayaran ditutup. */
export const getStatus = async (orderId: string, user: { id: number; role: string }) => {
  const p = await db.orm.public.Pembayaran
    .where({ orderId })
    .include('iuran', (i) => i.select('id', 'status'))
    .first();
  if (!p) throw new AppError('Pembayaran tidak ditemukan', 404);
  const boleh = p.userId === user.id || (PERMISSIONS.keuangan as readonly string[]).includes(user.role);
  if (!boleh) throw new AppError('Tidak berhak', 403);
  return { orderId: p.orderId, status: p.status, catatan: p.catatan, iuranId: p.iuranId, iuranStatus: p.iuran?.status };
};

/** Lokasi file foto bukti. Hanya pemilik pembayaran dan role keuangan yang boleh melihat. */
export const fileBukti = async (orderId: string, user: { id: number; role: string }) => {
  const p = await db.orm.public.Pembayaran.where({ orderId }).first();
  if (!p) throw new AppError('Pembayaran tidak ditemukan', 404);
  const boleh = p.userId === user.id || (PERMISSIONS.keuangan as readonly string[]).includes(user.role);
  if (!boleh) throw new AppError('Tidak berhak', 403);
  if (!p.buktiFile) throw new AppError('Pembayaran ini tidak memiliki foto bukti', 404);
  return { path: pathBukti(p.buktiFile), mime: p.buktiMime ?? 'application/octet-stream' };
};