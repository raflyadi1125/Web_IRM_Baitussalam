import { all, db } from '../../../config/database';
import { AppError } from '../../../shared/errors/app-error';
import type { CreatePengurusInput, UpdatePengurusInput } from './pengurus.validation';

export const list = (periode?: string) =>
  db.orm.public.Pengurus
    .where((p) => (periode ? p.periode.eq(periode) : all()))
    .orderBy((p) => p.id.asc())
    .all();

export const getById = async (id: number) => {
  const item = await db.orm.public.Pengurus.where({ id }).first();
  if (!item) throw new AppError('Pengurus tidak ditemukan', 404);
  return item;
};

export const create = async (input: CreatePengurusInput) => {
  const exists = await db.orm.public.Pengurus
    .where({ email: input.email, periode: input.periode })
    .first();
  if (exists) throw new AppError('Pengurus dengan email ini sudah ada pada periode tersebut', 409);

  const item = await db.orm.public.Pengurus.create({
    nama: input.nama,
    email: input.email,
    noHp: input.noHp,
    jabatan: input.jabatan,
    periode: input.periode,
    status: input.status ?? 'AKTIF',
  });
  return getById(item.id);
};

export const update = async (id: number, input: UpdatePengurusInput) => {
  if (Object.keys(input).length === 0) throw new AppError('Tidak ada data yang diubah', 400);

  const current = await getById(id);

  // Cegah duplikat email + periode saat email atau periode diubah
  if (input.email !== undefined || input.periode !== undefined) {
    const email = input.email ?? current.email;
    const periode = input.periode ?? current.periode;
    const duplicate = await db.orm.public.Pengurus.where({ email, periode }).first();
    if (duplicate && duplicate.id !== id) {
      throw new AppError('Pengurus dengan email ini sudah ada pada periode tersebut', 409);
    }
  }

  const item = await db.orm.public.Pengurus.where({ id }).update(input);
  if (!item) throw new AppError('Pengurus tidak ditemukan', 404);
  return getById(id);
};

export const remove = async (id: number) => {
  const item = await db.orm.public.Pengurus.where({ id }).delete();
  if (!item) throw new AppError('Pengurus tidak ditemukan', 404);
};