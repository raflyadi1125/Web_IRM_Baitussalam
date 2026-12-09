/**
 * Data & pemanggil API untuk absensi kegiatan (hadir/izin/sakit/alpa, manual + QR).
 * Simpan sebagai: src/data/absensiKegiatan.ts
 *
 * Catatan: jangan diberi nama absensi.ts, karena key localStorage
 * "irm-baitussalam:absensi:v1" sudah dipakai data lain di proyek ini.
 */

export type StatusAbsen = "Hadir" | "Izin" | "Sakit" | "Alpa";
export type MetodeAbsen = "manual" | "qr";

export const DAFTAR_STATUS_ABSEN: StatusAbsen[] = ["Hadir", "Izin", "Sakit", "Alpa"];

export interface AnggotaAbsen {
  id: number; // id user di backend
  nama: string;
}

export interface Absensi {
  kegiatanId: number;
  anggotaId: number;
  status: StatusAbsen;
  metode: MetodeAbsen;
  waktuAbsen: string; // ISO datetime
}

export interface QrToken {
  token: string;
  expiresIn: number; // detik
}

export interface HasilScan {
  kegiatanId: number;
  status: StatusAbsen;
  waktuAbsen: string;
  sudahAbsen: boolean;
}

export interface RiwayatAbsensi {
  kegiatanId: number;
  judul: string;
  tanggalMulai: string;
  status: StatusAbsen;
  metode: MetodeAbsen;
  waktuAbsen: string;
}

/* ---------- Koneksi ---------- */

const API_URL: string = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:3000/api/v1";
const KEY_SESSION = "irm-baitussalam:session";

// Endpoint daftar user di backend
const ENDPOINT_ANGGOTA = "/users";

// Role yang ikut diabsen. Tambahkan "SEKRETARIS", "BENDAHARA", dst. jika pengurus juga perlu diabsen.
const ROLE_DIABSEN = ["ANGGOTA"];

/** Token login ada di dalam objek session: { role, name, email, token }. */
function ambilToken(): string {
  try {
    const raw = localStorage.getItem(KEY_SESSION);
    return raw ? (JSON.parse(raw).token ?? "") : "";
  } catch {
    return "";
  }
}

/** Buka pembungkus { data: ... } jika backend memakainya. */
function buka<T>(body: unknown): T {
  if (body && typeof body === "object" && "data" in body) return (body as { data: T }).data;
  return body as T;
}

/** Terima array langsung atau { items: [...] }. */
export function keDaftar<T>(x: unknown): T[] {
  if (Array.isArray(x)) return x as T[];
  const items = (x as { items?: unknown } | null)?.items;
  return Array.isArray(items) ? (items as T[]) : [];
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = ambilToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { ...headers, ...(init.headers as Record<string, string> | undefined) },
    });
  } catch {
    throw new Error("Tidak bisa terhubung ke server.");
  }

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const pesan = body?.message ?? body?.error?.message ?? body?.error;
    throw new Error(typeof pesan === "string" ? pesan : `Permintaan gagal (${res.status}).`);
  }
  return buka<T>(body);
}

/* ---------- Penerjemah format backend <-> frontend ---------- */

interface AbsensiRow {
  kegiatanId: number;
  userId: number;
  status: string; // HADIR | IZIN | SAKIT | ALPA
  metode: string; // MANUAL | QR
  waktuHadir: string;
}

const keBackend = (s: StatusAbsen) => s.toUpperCase();

const dariBackend = (s: string): StatusAbsen => {
  const t = s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  return (DAFTAR_STATUS_ABSEN as string[]).includes(t) ? (t as StatusAbsen) : "Alpa";
};

const keAbsensi = (r: AbsensiRow): Absensi => ({
  kegiatanId: r.kegiatanId,
  anggotaId: r.userId,
  status: dariBackend(r.status),
  metode: r.metode === "QR" ? "qr" : "manual",
  waktuAbsen: new Date(r.waktuHadir).toISOString(),
});

/* ---------- Anggota ---------- */

interface AnggotaMentah {
  id: number;
  nama?: string;
  role?: string;
  status?: string;
}

/** User aktif dengan role yang diabsen (id = id user, sesuai tabel absensi). */
export async function getDaftarAnggota(): Promise<AnggotaAbsen[]> {
  const data = keDaftar<AnggotaMentah>(await request<unknown>(ENDPOINT_ANGGOTA));
  return data
    .filter((u) => u.status === "AKTIF" && ROLE_DIABSEN.includes(u.role ?? ""))
    .map((u) => ({ id: u.id, nama: u.nama ?? `Anggota ${u.id}` }));
}

/* ---------- Absensi ---------- */

export const getAbsensi = async (kegiatanId: number): Promise<Absensi[]> =>
  keDaftar<AbsensiRow>(await request<unknown>(`/absensi?kegiatanId=${kegiatanId}`)).map(keAbsensi);

export const setAbsensiManual = async (
  kegiatanId: number,
  anggotaId: number,
  status: StatusAbsen
): Promise<Absensi> => {
  const row = await request<Partial<AbsensiRow>>("/absensi", {
    method: "POST",
    body: JSON.stringify({ kegiatanId, userId: anggotaId, status: keBackend(status) }),
  });
  return keAbsensi({
    kegiatanId,
    userId: anggotaId,
    status: keBackend(status),
    metode: "MANUAL",
    waktuHadir: new Date().toISOString(),
    ...row,
  });
};

/** Sekretaris: ambil token QR terbaru untuk satu kegiatan. */
export const getQrToken = async (kegiatanId: number): Promise<QrToken> => {
  const r = await request<{ token: string; expiresInSeconds: number }>(
    `/absensi/kegiatan/${kegiatanId}/qr`
  );
  return { token: r.token, expiresIn: r.expiresInSeconds };
};

/** Anggota: kirim isi QR hasil scan. Siapa anggotanya dibaca server dari JWT login. */
export const scanAbsensi = async (token: string): Promise<HasilScan> => {
  const r = await request<Partial<AbsensiRow> & { sudahAbsen?: boolean }>("/absensi/scan", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
  return {
    kegiatanId: r.kegiatanId ?? 0,
    status: dariBackend(r.status ?? "HADIR"),
    waktuAbsen: new Date(r.waktuHadir ?? Date.now()).toISOString(),
    sudahAbsen: r.sudahAbsen ?? false,
  };
};

/** Anggota: riwayat kehadiran milik sendiri (terbaru di atas). */
export const getRiwayatSaya = async (): Promise<RiwayatAbsensi[]> => {
  type Row = AbsensiRow & { kegiatan?: { id: number; judul: string; tanggalMulai: string } };
  return keDaftar<Row>(await request<unknown>("/absensi/me")).map((r) => ({
    kegiatanId: r.kegiatanId,
    judul: r.kegiatan?.judul ?? `Kegiatan ${r.kegiatanId}`,
    tanggalMulai: r.kegiatan?.tanggalMulai ?? r.waktuHadir,
    status: dariBackend(r.status),
    metode: r.metode === "QR" ? "qr" : "manual",
    waktuAbsen: new Date(r.waktuHadir).toISOString(),
  }));
};