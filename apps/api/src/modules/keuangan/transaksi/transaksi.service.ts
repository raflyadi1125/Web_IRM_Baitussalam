import { db } from '../../../config/database';
import { AppError } from '../../../shared/errors/app-error';
import { buildMeta } from '../../../shared/utils/pagination';
import { logAudit } from '../../audit/audit.service';
import type { CreateTransaksiInput, ListTransaksiQuery, UpdateTransaksiInput } from './transaksi.validation';

const include = {
  kategori: { select: { id: true, nama: true } },
  kegiatan: { select: { id: true, nama: true } },
};

const buildWhere = (q: Partial<ListTransaksiQuery>) => ({
  ...(q.jenis ? { jenis: q.jenis } : {}),
  ...(q.kategoriId ? { kategoriId: q.kategoriId } : {}),
  ...(q.kegiatanId ? { kegiatanId: q.kegiatanId } : {}),
  ...(q.dari || q.sampai ? { tanggal: { ...(q.dari ? { gte: q.dari } : {}), ...(q.sampai ? { lte: q.sampai } : {}) } } : {}),
});

export const list = async (q: ListTransaksiQuery) => {
  const where = buildWhere(q);
  const [items, total] = await db.$transaction([
    db.transaksi.findMany({ where, include, skip: (q.page - 1) * q.limit, take: q.limit, orderBy: [{ tanggal: 'desc' }, { id: 'desc' }] }),
    db.transaksi.count({ where }),
  ]);
  return { items, meta: buildMeta(q.page, q.limit, total) };
};

export const ringkasan = async (q: Partial<ListTransaksiQuery>) => {
  const where = buildWhere({ ...q, jenis: undefined });
  const [masuk, keluar] = await Promise.all([
    db.transaksi.aggregate({ where: { ...where, jenis: 'PEMASUKAN' }, _sum: { jumlah: true } }),
    db.transaksi.aggregate({ where: { ...where, jenis: 'PENGELUARAN' }, _sum: { jumlah: true } }),
  ]);
  const totalPemasukan = Number(masuk._sum.jumlah ?? 0);
  const totalPengeluaran = Number(keluar._sum.jumlah ?? 0);
  return { totalPemasukan, totalPengeluaran, saldo: totalPemasukan - totalPengeluaran };
};

export const getById = async (id: number) => {
  const item = await db.transaksi.findUnique({ where: { id }, include });
  if (!item) throw new AppError('Transaksi tidak ditemukan', 404);
  return item;
};

export const create = async (input: CreateTransaksiInput, actorId: number) => {
  const item = await db.transaksi.create({ data: { ...input, dicatatOlehId: actorId }, include });
  await logAudit(actorId, 'CREATE', 'Transaksi', item.id, { jenis: item.jenis, jumlah: Number(item.jumlah) });
  return item;
};

export const update = async (id: number, input: UpdateTransaksiInput, actorId: number) => {
  const item = await db.transaksi.update({ where: { id }, data: input, include });
  await logAudit(actorId, 'UPDATE', 'Transaksi', id, { fields: Object.keys(input) });
  return item;
};

export const remove = async (id: number, actorId: number) => {
  await db.transaksi.delete({ where: { id } });
  await logAudit(actorId, 'DELETE', 'Transaksi', id);
};