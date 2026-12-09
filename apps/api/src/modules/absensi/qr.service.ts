import { createHmac, timingSafeEqual } from 'node:crypto';
import QRCode from 'qrcode';
import { env } from '../../config/env';
import { AppError } from '../../shared/errors/app-error';

const secret = `${env.JWT_SECRET}:absensi-qr`;

// Token pendek supaya QR mudah dibaca kamera: "<kegiatanId>.<kedaluwarsa base36>.<tanda tangan>"
const tandaTangan = (isi: string) => createHmac('sha256', secret).update(isi).digest('hex').slice(0, 20);

export const generateQr = async (kegiatanId: number) => {
  const exp = Math.floor(Date.now() / 1000) + env.QR_TOKEN_TTL_SECONDS;
  const isi = `${kegiatanId}.${exp.toString(36)}`;
  const token = `${isi}.${tandaTangan(isi)}`;
  const qrDataUrl = await QRCode.toDataURL(token, { margin: 1, width: 400, errorCorrectionLevel: 'L' });
  return { token, qrDataUrl, expiresInSeconds: env.QR_TOKEN_TTL_SECONDS };
};

export const verifyQrToken = (token: string): number => {
  const salah = () => new AppError('QR tidak valid atau sudah kedaluwarsa', 400);
  const bagian = token.trim().split('.');
  if (bagian.length !== 3) throw salah();

  const [id, expBase36, sig] = bagian;
  const isi = `${id}.${expBase36}`;
  const benar = Buffer.from(tandaTangan(isi));
  const dikirim = Buffer.from(sig);
  if (benar.length !== dikirim.length || !timingSafeEqual(benar, dikirim)) throw salah();

  const kegiatanId = Number(id);
  const exp = parseInt(expBase36, 36);
  if (!Number.isInteger(kegiatanId) || kegiatanId <= 0 || !Number.isFinite(exp)) throw salah();
  if (Date.now() / 1000 > exp) throw salah();
  return kegiatanId;
};