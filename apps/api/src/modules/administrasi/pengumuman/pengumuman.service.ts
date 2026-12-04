import { db } from '../../../config/database';
import { AppError } from '../../../shared/errors/app-error';
import { buildMeta, getPagination } from '../../../shared/utils/pagination';

export interface PengumumanInput {
  judul: string;
  isi: string;
  penting?: boolean;
}

export const list = async (query: unknown) => {
  const { page, limit, skip } = getPagination(query);
  const [items, { total }] = await Promise.all([
    db.orm.public.Pengumuman.include('dibuatOleh', (u) => u.select('id', 'nama'))
      .orderBy((p) => p.createdAt.desc())
      .limit(limit)
      .offset(skip)
      .all(),
    db.orm.public.Pengumuman.aggregate((agg) => ({ total: agg.count() })),
  ]);
  return { items, meta: buildMeta(page, limit, total) };
};

export const getById = async (id: number) => {
  const item = await db.orm.public.Pengumuman.where({ id })
    .include('dibuatOleh', (u) => u.select('id', 'nama'))
    .first();
  if (!item) throw new AppError('Pengumuman tidak ditemukan', 404);
  return item;
};

export const create = (input: PengumumanInput, userId: number) =>
  db.orm.public.Pengumuman.create({ ...input, dibuatOlehId: userId });

export const update = async (id: number, input: Partial<PengumumanInput>) => {
  const item = await db.orm.public.Pengumuman.where({ id }).update(input);
  if (!item) throw new AppError('Pengumuman tidak ditemukan', 404);
  return item;
};

export const remove = async (id: number) => {
  const item = await db.orm.public.Pengumuman.where({ id }).delete();
  if (!item) throw new AppError('Pengumuman tidak ditemukan', 404);
};