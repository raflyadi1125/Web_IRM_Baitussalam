import { db } from '../../config/database';
import { AppError } from '../../shared/errors/app-error';

export interface LaporanInput {
  judul: string;
  kegiatan: string;
  tanggal: string;
  peserta: number;
  ringkasan: string;
  final?: boolean;
}

export const list = () => db.orm.public.Laporan.orderBy((l) => l.tanggal.desc()).limit(100).all();

export const create = (input: LaporanInput, userId: number) =>
  db.orm.public.Laporan.create({ ...input, dibuatOlehId: userId });

export const update = async (id: number, input: Partial<LaporanInput>) => {
  const item = await db.orm.public.Laporan.where({ id }).update(input);
  if (!item) throw new AppError('Laporan tidak ditemukan', 404);
  return item;
};

export const remove = async (id: number) => {
  const item = await db.orm.public.Laporan.where({ id }).delete();
  if (!item) throw new AppError('Laporan tidak ditemukan', 404);
};