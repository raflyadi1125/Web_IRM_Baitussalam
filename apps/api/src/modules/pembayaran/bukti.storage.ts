import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppError } from '../../shared/errors/app-error';

const here = path.dirname(fileURLToPath(import.meta.url));

/**
 * Folder penyimpanan foto bukti. Berada di luar folder publik dan TIDAK disajikan
 * sebagai file statis; gambar hanya bisa diambil lewat endpoint yang butuh login.
 * Default: apps/api/uploads/bukti. Bisa diganti lewat env UPLOAD_DIR.
 */
export const FOLDER_BUKTI = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR, 'bukti')
  : path.resolve(here, '../../../uploads/bukti');

/** Batas keras di server (frontend mengompres foto ke di bawah 1 MB sebelum dikirim). */
export const BATAS_UKURAN = 2 * 1024 * 1024;

export const TIPE_DIIZINKAN = ['image/jpeg', 'image/png', 'image/webp'];

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Mengenali jenis gambar dari isi file (bukan dari ekstensi atau header kiriman klien). */
export const deteksiGambar = (b: Buffer) => {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' } as const;
  }
  if (b.length >= 8 && b.subarray(0, 8).equals(PNG)) {
    return { ext: 'png', mime: 'image/png' } as const;
  }
  if (b.length >= 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' } as const;
  }
  return null;
};

/** Path absolut file bukti; menolak nama yang mengandung path lain (path traversal). */
export const pathBukti = (nama: string) => {
  if (nama !== path.basename(nama)) throw new AppError('Nama file tidak valid', 400);
  return path.join(FOLDER_BUKTI, nama);
};

/** Validasi isi file lalu simpan dengan nama acak. Mengembalikan nama file dan mime. */
export const simpanBukti = async (data: unknown) => {
  if (!Buffer.isBuffer(data) || data.length === 0) {
    throw new AppError('Foto bukti wajib diunggah (format JPG, PNG, atau WebP)', 415);
  }
  if (data.length > BATAS_UKURAN) throw new AppError('Ukuran foto terlalu besar (maksimal 2 MB)', 413);
  const tipe = deteksiGambar(data);
  if (!tipe) throw new AppError('File bukan gambar yang valid. Gunakan JPG, PNG, atau WebP', 415);

  await mkdir(FOLDER_BUKTI, { recursive: true });
  const nama = `${randomUUID()}.${tipe.ext}`;
  await writeFile(path.join(FOLDER_BUKTI, nama), data, { flag: 'wx' });
  return { nama, mime: tipe.mime };
};

/** Hapus file (dipakai jika penyimpanan ke database gagal). Tidak pernah melempar error. */
export const hapusBukti = async (nama: string) => {
  try {
    await unlink(pathBukti(nama));
  } catch {
    /* abaikan */
  }
};