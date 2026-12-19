import { asyncHandler, sendSuccess } from '../../../shared/utils/response';
import * as service from './pengumuman.service';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(req.query);
  sendSuccess(res, items, 200, meta);
});
export const getById = asyncHandler(async (req, res) => sendSuccess(res, await service.getById(Number(req.params.id))));
export const create = asyncHandler(async (req, res) => sendSuccess(res, await service.create(req.body, req.user!.id), 201));

// Peran pengguna diteruskan agar service bisa menolak perubahan pengumuman buatan Ketua oleh non-admin.
export const update = asyncHandler(async (req, res) =>
  sendSuccess(res, await service.update(Number(req.params.id), req.body, req.user!.role)),
);
export const remove = asyncHandler(async (req, res) => {
  await service.remove(Number(req.params.id), req.user!.role);
  sendSuccess(res, null);
});