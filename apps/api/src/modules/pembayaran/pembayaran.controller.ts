import { asyncHandler, sendSuccess } from '../../shared/utils/response';
import * as service from './pembayaran.service';
import type { MidtransNotification } from './midtrans.service';
import type { MetodeBukti } from './pembayaran.validation';

export const mulaiBayar = asyncHandler(async (req, res) =>
  sendSuccess(res, await service.mulaiBayar(Number(req.params.iuranId), req.user!), 201),
);
export const notifikasi = asyncHandler(async (req, res) => {
  await service.handleNotification(req.body as MidtransNotification);
  sendSuccess(res, null);
});
export const bayarManual = asyncHandler(async (req, res) =>
  sendSuccess(res, await service.bayarManual(Number(req.params.iuranId), req.body, req.user!.id)),
);
export const status = asyncHandler(async (req, res) =>
  sendSuccess(res, await service.getStatus(String(req.params.orderId), req.user!)),
);
export const daftarKonfirmasi = asyncHandler(async (_req, res) => {
  const { items, total } = await service.daftarKonfirmasi();
  sendSuccess(res, items, 200, { total });
});
export const setujui = asyncHandler(async (req, res) =>
  sendSuccess(res, await service.setujui(String(req.params.orderId), req.user!.id)),
);
export const tolak = asyncHandler(async (req, res) =>
  sendSuccess(res, await service.tolak(String(req.params.orderId), req.body, req.user!.id)),
);

/** Anggota mengunggah foto bukti. Isi file (Buffer) dibaca oleh express.raw di route. */
export const unggahBukti = asyncHandler(async (req, res) =>
  sendSuccess(
    res,
    await service.unggahBukti(Number(req.params.iuranId), req.user!, req.query.metode as MetodeBukti, req.body),
    201,
  ),
);

/** Mengirim file foto bukti; hanya untuk pemilik dan role keuangan. */
export const bukti = asyncHandler(async (req, res) => {
  const { path, mime } = await service.fileBukti(String(req.params.orderId), req.user!);
  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.sendFile(path);
});