import { db } from '../../../config/database';
import { AppError } from '../../../shared/errors/app-error';

export interface KategoriInput {
  nama: string;
  jenis: 'PEMASUKAN' | 'PENGELUARAN';
}

export const list = (jenis?: 'PEMASUKAN' | 'PENGELUARAN') =>
  db.orm.public.KategoriKeuangan
    .where(jenis ? { jenis } : {})
    .orderBy((k) => k.nama.asc())
    .all();

export const create = (input: KategoriInput) => db.orm.public.KategoriKeuangan.create(input);

export const update = async (id: number, input: Partial<KategoriInput>) => {
  const hasil = await db.orm.public.KategoriKeuangan.where({ id }).update(input);
  if (!hasil) throw new AppError('Kategori tidak ditemukan', 404);
  return hasil;
};

export const remove = async (id: number) => {
  if (await db.orm.public.Transaksi.where({ kategoriId: id }).first()) {
    throw new AppError('Kategori masih dipakai transaksi', 409);
  }
  await db.orm.public.KategoriKeuangan.where({ id }).delete();
};