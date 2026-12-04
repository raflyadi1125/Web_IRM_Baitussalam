import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../../middlewares/role.middleware';
import { idParam, validate } from '../../middlewares/validate.middleware';
import { PERMISSIONS } from '../../shared/constants/permissions';
import * as controller from './laporan.controller';

const createSchema = z.object({
  judul: z.string().trim().min(1),
  kegiatan: z.string().trim().min(1),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  peserta: z.number().int().min(0),
  ringkasan: z.string().trim().min(1),
  final: z.boolean().optional(),
});

const router = Router();
const akses = requireRole(...PERMISSIONS.administrasi);

router.get('/', akses, controller.list);
router.post('/', akses, validate({ body: createSchema }), controller.create);
router.patch('/:id', akses, validate({ params: idParam, body: createSchema.partial() }), controller.update);
router.delete('/:id', akses, validate({ params: idParam }), controller.remove);

export default router;