import { asyncHandler, sendSuccess } from '../../shared/utils/response';
import * as service from './user.service';
import type { ListUserQuery } from './user.validation';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(req.query as unknown as ListUserQuery);
  sendSuccess(res, items, 200, meta);
});

export const getById = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.getById(Number(req.params.id)));
});

export const create = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.create(req.body, req.user!.id), 201);
});

export const update = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.update(Number(req.params.id), req.body, req.user!.id));
});

export const remove = asyncHandler(async (req, res) => {
  await service.remove(Number(req.params.id), req.user!.id);
  sendSuccess(res, null);
});

/* ---------- Profil sendiri ---------- */

export const getMe = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.getById(req.user!.id));
});

export const updateMe = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.updateMe(req.user!.id, req.body));
});

export const changePassword = asyncHandler(async (req, res) => {
  await service.changePassword(req.user!.id, req.body);
  sendSuccess(res, null);
});