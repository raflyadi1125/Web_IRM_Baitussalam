import { z } from 'zod';
import { USER_ROLES, USER_STATUS } from './user.type';

export const createUserSchema = z.object({
  nama: z.string().trim().min(2),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8),
  noHp: z.string().trim().max(20).optional(),
  alamat: z.string().trim().max(255).optional(),
  role: z.enum(USER_ROLES).default('ANGGOTA'),
  status: z.enum(USER_STATUS).default('AKTIF'), // dibuat langsung oleh admin, jadi langsung aktif
});

export const updateUserSchema = z
  .object({
    nama: z.string().trim().min(2),
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(8),
    noHp: z.string().trim().max(20),
    alamat: z.string().trim().max(255),
    role: z.enum(USER_ROLES),
    status: z.enum(USER_STATUS),
  })
  .partial();

/** Profil milik sendiri: hanya data pribadi. Role, status, dan email TIDAK bisa diubah lewat sini. */
export const updateMeSchema = z
  .object({
    nama: z.string().trim().min(2),
    noHp: z.string().trim().max(20),
    alamat: z.string().trim().max(255),
  })
  .partial();

export const changePasswordSchema = z.object({
  passwordLama: z.string().min(1, 'Kata sandi lama wajib diisi'),
  passwordBaru: z.string().min(8, 'Kata sandi baru minimal 8 karakter').max(72, 'Kata sandi terlalu panjang'),
});

export const listUserQuery = z.object({
  search: z.string().optional(),
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(USER_STATUS).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UpdateMeInput = z.infer<typeof updateMeSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ListUserQuery = z.infer<typeof listUserQuery>;