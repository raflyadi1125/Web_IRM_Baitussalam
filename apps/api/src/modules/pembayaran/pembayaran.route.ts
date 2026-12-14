import express, { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { PERMISSIONS } from '../../shared/constants/permissions';
import { BATAS_UKURAN, TIPE_DIIZINKAN } from './bukti.storage';
import * as controller from './pembayaran.controller';
import { ROLE_BENDAHARA } from './pembayaran.constants';
import {
  buktiQuery,
  iuranParam,
  manualSchema,
  notifikasiSchema,
  orderParam,
  tolakSchema,
} from './pembayaran.validation';

const router = Router();

// PUBLIK: dipanggil server Midtrans, diamankan lewat verifikasi signature (bukan JWT).
router.post('/notifikasi', validate({ body: notifikasiSchema }), controller.notifikasi);

router.use(authenticate);

// Anggota
router.post('/iuran/:iuranId/bayar', validate({ params: iuranParam }), controller.mulaiBayar);
router.get('/order/:orderId', validate({ params: orderParam }), controller.status);

// Anggota: unggah foto bukti. Isi file dikirim apa adanya (bukan multipart); jenis metode lewat query ?metode=
router.post(
  '/iuran/:iuranId/bukti',
  express.raw({ type: TIPE_DIIZINKAN, limit: BATAS_UKURAN }),
  validate({ params: iuranParam, query: buktiQuery }),
  controller.unggahBukti,
);
// Foto bukti: pemilik pembayaran dan role keuangan (dicek di service)
router.get('/order/:orderId/bukti', validate({ params: orderParam }), controller.bukti);

// Konfirmasi pembayaran: HANYA bendahara (admin dan sekretaris tidak bisa melihat)
router.get('/konfirmasi', requireRole(ROLE_BENDAHARA), controller.daftarKonfirmasi);
router.post('/konfirmasi/:orderId/setuju', requireRole(ROLE_BENDAHARA), validate({ params: orderParam }), controller.setujui);
router.post(
  '/konfirmasi/:orderId/tolak',
  requireRole(ROLE_BENDAHARA),
  validate({ params: orderParam, body: tolakSchema }),
  controller.tolak,
);

// Pencatatan manual / tunai
router.post(
  '/iuran/:iuranId/manual',
  requireRole(...PERMISSIONS.keuangan),
  validate({ params: iuranParam, body: manualSchema }),
  controller.bayarManual,
);

export default router;