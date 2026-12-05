import { db } from '../../../config/database';
import { AppError } from '../../../shared/errors/app-error';
import { buildMeta } from '../../../shared/utils/pagination';
import { keInstant, sekarang } from '../../../shared/utils/waktu';
import { auditAman } from '../../pembayaran/audit-aman';
import { STATUS_TRANSAKSI_DISETUJUI } from '../../pembayaran/pembayaran.constants';
import type { CreateTransaksiInput, ListTransaksiQuery, UpdateTransaksiInput } from './transaksi.validation';

const denganRelasi = () =>
  db.orm.public.Transaksi
    .include('kategori', (k) => k.select('id', 'nama'))
    .include('kegiatan', (k) => k.select('id', 'judul'));

const filter = (q: Partial<ListTransaksiQuery>) => {
  let query = db.orm.public.Transaksi.where((t) => t.id.gt(0));
  const { jenis, kategoriId, kegiatanId, dari, sampai } = q;
  if (jenis) query = query.where({ jenis });
  if (kategoriId) query = query.where({ kategoriId });
  if (kegiatanId) query = query.where({ kegiatanId });
  if (dari) query = query.where((t) => t.tanggal.gte(keInstant(dari)));
  if (sampai) query = query.where((t) => t.tanggal.lte(keInstant(sampai)));
  return query;
};

export const list = async (q: ListTransaksiQuery) => {
  const [items, hitung] = await Promise.all([
    filter(q)
      .include('kategori', (k) => k.select('id', 'nama'))
      .include('kegiatan', (k) => k.select('id', 'judul'))
      .orderBy([(t) => t.tanggal.desc(), (t) => t.id.desc()])
      .offset((q.page - 1) * q.limit)
      .limit(q.limit)
      .all(),
    filter(q).aggregate((a) => ({ n: a.count() })),
  ]);
  return { items, meta: buildMeta(q.page, q.limit, Number(hitung.n)) };
};

// Hanya transaksi yang sudah DISETUJUI yang dihitung ke saldo
export const ringkasan = async (q: Partial<ListTransaksiQuery>) => {
  const total = async (jenis: 'PEMASUKAN' | 'PENGELUARAN') => {
    const hasil = await filter({ ...q, jenis })
      .where({ status: STATUS_TRANSAKSI_DISETUJUI })
      .aggregate((a) => ({ total: a.sum('jumlah') }));
    return Number(hasil.total ?? 0);
  };
  const [totalPemasukan, totalPengeluaran] = await Promise.all([total('PEMASUKAN'), total('PENGELUARAN')]);
  return { totalPemasukan, totalPengeluaran, saldo: totalPemasukan - totalPengeluaran };
};

export const getById = async (id: number) => {
  const item = await denganRelasi().where({ id }).first();
  if (!item) throw new AppError('Transaksi tidak ditemukan', 404);
  return item;
};

export const create = async (input: CreateTransaksiInput, actorId: number) => {
  const baru = await db.orm.public.Transaksi.create({
    ...input,
    tanggal: keInstant(input.tanggal),
    jumlah: String(input.jumlah),
    dicatatOlehId: actorId,
    status: STATUS_TRANSAKSI_DISETUJUI,
    disetujuiOlehId: actorId,
    disetujuiPada: sekarang(),
  });
  await auditAman(actorId, 'CREATE', 'Transaksi', baru.id, { jenis: input.jenis, jumlah: input.jumlah });
  return getById(baru.id);
};

export const update = async (id: number, input: UpdateTransaksiInput, actorId: number) => {
  await getById(id);
  const { jumlah, tanggal, ...lain } = input;
  await db.orm.public.Transaksi
    .where({ id })
    .update({
      ...lain,
      ...(tanggal ? { tanggal: keInstant(tanggal) } : {}),
      ...(jumlah !== undefined ? { jumlah: String(jumlah) } : {}),
    });
  await auditAman(actorId, 'UPDATE', 'Transaksi', id, { fields: Object.keys(input) });
  return getById(id);
};

export const remove = async (id: number, actorId: number) => {
  await getById(id);
  // Transaksi hasil iuran tidak boleh dihapus, supaya iuran tidak LUNAS tanpa catatan uang masuk
  if (await db.orm.public.Iuran.where({ transaksiId: id }).first()) {
    throw new AppError('Transaksi ini berasal dari pembayaran iuran dan tidak bisa dihapus', 409);
  }
  await db.orm.public.Transaksi.where({ id }).delete();
  await auditAman(actorId, 'DELETE', 'Transaksi', id);
};