import { all, and, db, or } from '../../config/database';
import { AppError } from '../../shared/errors/app-error';
import { buildMeta } from '../../shared/utils/pagination';
import { comparePassword, hashPassword } from '../../shared/utils/password';
import { logAudit } from '../audit/audit.service';
import type {
  ChangePasswordInput,
  CreateUserInput,
  ListUserQuery,
  UpdateMeInput,
  UpdateUserInput,
} from './user.validation';

// Field yang boleh keluar ke klien (tanpa password).
const publicFields = ['id', 'nama', 'email', 'noHp', 'alamat', 'fotoUrl', 'role', 'status', 'createdAt'] as const;

const likePattern = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

export const list = async ({ search, role, status, page, limit }: ListUserQuery) => {
  const base = db.orm.public.User.where((u) =>
    and(
      role ? u.role.eq(role) : all(),
      status ? u.status.eq(status) : all(),
      search ? or(u.nama.ilike(likePattern(search)), u.email.ilike(likePattern(search))) : all(),
    ),
  );

  const [items, { total }] = await Promise.all([
    base
      .select(...publicFields)
      .orderBy((u) => u.nama.asc())
      .limit(limit)
      .offset((page - 1) * limit)
      .all(),
    base.aggregate((agg) => ({ total: agg.count() })),
  ]);
  return { items, meta: buildMeta(page, limit, total) };
};

export const getById = async (id: number) => {
  const user = await db.orm.public.User.where({ id })
    .select(...publicFields)
    .first();
  if (!user) throw new AppError('User tidak ditemukan', 404);
  return user;
};

export const create = async (input: CreateUserInput, actorId: number) => {
  const exists = await db.orm.public.User.where({ email: input.email }).first();
  if (exists) throw new AppError('Email sudah terdaftar', 409);

  const created = await db.orm.public.User.create({
    ...input,
    password: await hashPassword(input.password),
  });
  const { password: _pw, ...user } = created;

  await logAudit(actorId, 'CREATE', 'User', user.id, { email: user.email, role: user.role });
  return user;
};

export const update = async (id: number, input: UpdateUserInput, actorId: number) => {
  if (Object.keys(input).length === 0) throw new AppError('Tidak ada data yang diubah', 400);

  const data = { ...input, ...(input.password ? { password: await hashPassword(input.password) } : {}) };
  const user = await db.orm.public.User.where({ id })
    .select(...publicFields)
    .update(data);
  if (!user) throw new AppError('User tidak ditemukan', 404);

  await logAudit(actorId, 'UPDATE', 'User', id, { fields: Object.keys(input) });
  return user;
};

export const remove = async (id: number, actorId: number) => {
  if (id === actorId) throw new AppError('Tidak dapat menghapus akun sendiri', 400);
  const removed = await db.orm.public.User.where({ id }).delete();
  if (!removed) throw new AppError('User tidak ditemukan', 404);
  await logAudit(actorId, 'DELETE', 'User', id);
};

/* ---------- Profil sendiri ---------- */

/** Hanya nama, noHp, alamat. Role/status/email sengaja tidak bisa diubah dari sini. */
export const updateMe = async (userId: number, input: UpdateMeInput) => {
  const data: UpdateMeInput = {};
  if (input.nama !== undefined) data.nama = input.nama;
  if (input.noHp !== undefined) data.noHp = input.noHp;
  if (input.alamat !== undefined) data.alamat = input.alamat;
  if (Object.keys(data).length === 0) throw new AppError('Tidak ada data yang diubah', 400);

  const user = await db.orm.public.User.where({ id: userId })
    .select(...publicFields)
    .update(data);
  if (!user) throw new AppError('User tidak ditemukan', 404);

  await logAudit(userId, 'UPDATE_PROFIL', 'User', userId, { fields: Object.keys(data) });
  return user;
};

export const changePassword = async (userId: number, { passwordLama, passwordBaru }: ChangePasswordInput) => {
  const user = await db.orm.public.User.where({ id: userId }).first();
  if (!user) throw new AppError('User tidak ditemukan', 404);

  // Status 400 (bukan 401): 401 membuat frontend menganggap sesi habis lalu logout otomatis.
  if (!(await comparePassword(passwordLama, user.password))) {
    throw new AppError('Kata sandi lama salah', 400);
  }
  if (await comparePassword(passwordBaru, user.password)) {
    throw new AppError('Kata sandi baru tidak boleh sama dengan yang lama', 400);
  }

  await db.orm.public.User.where({ id: userId }).update({ password: await hashPassword(passwordBaru) });
  await logAudit(userId, 'GANTI_PASSWORD', 'User', userId);
};