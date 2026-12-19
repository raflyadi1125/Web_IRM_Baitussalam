import { db } from '../../../config/database';
import { AppError } from '../../../shared/errors/app-error';
import { buildMeta, getPagination } from '../../../shared/utils/pagination';

export interface PengumumanInput {
  judul: string;
  isi: string;
  penting?: boolean;
}

// Pada list dan getById, `role` ikut dipilih di dibuatOleh agar frontend bisa
// menampilkan penanda "Dari Ketua" / "Dari Sekretaris".

export const list = async (query: unknown) => {
  const { page, limit, skip } = getPagination(query);
  const [items, { total }] = await Promise.all([
    db.orm.public.Pengumuman.include('dibuatOleh', (u) => u.select('id', 'nama', 'role'))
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
    .include('dibuatOleh', (u) => u.select('id', 'nama', 'role'))
    .first();
  if (!item) throw new AppError('Pengumuman tidak ditemukan', 404);
  return item;
};

export const create = (input: PengumumanInput, userId: number) =>
  db.orm.public.Pengumuman.create({ ...input, dibuatOlehId: userId });

const adalahAdmin = (role?: string | null) => role?.toLowerCase() === 'admin';

/**
 * Pengumuman buatan Ketua (admin) hanya boleh diubah atau dihapus oleh Ketua.
 * Peran lain (mis. sekretaris) ditolak dengan 403.
 */
const pastikanBolehKelola = async (id: number, peranPengguna?: string | null) => {
  const ada = await db.orm.public.Pengumuman.where({ id })
    .include('dibuatOleh', (u) => u.select('id', 'role'))
    .first();
  if (!ada) throw new AppError('Pengumuman tidak ditemukan', 404);
  if (adalahAdmin(ada.dibuatOleh?.role) && !adalahAdmin(peranPengguna)) {
    throw new AppError('Pengumuman dari Ketua hanya dapat diubah atau dihapus oleh Ketua.', 403);
  }
};

export const update = async (id: number, input: Partial<PengumumanInput>, peranPengguna?: string | null) => {
  await pastikanBolehKelola(id, peranPengguna);
  const item = await db.orm.public.Pengumuman.where({ id }).update(input);
  if (!item) throw new AppError('Pengumuman tidak ditemukan', 404);
  return item;
};

export const remove = async (id: number, peranPengguna?: string | null) => {
  await pastikanBolehKelola(id, peranPengguna);
  const item = await db.orm.public.Pengumuman.where({ id }).delete();
  if (!item) throw new AppError('Pengumuman tidak ditemukan', 404);
};