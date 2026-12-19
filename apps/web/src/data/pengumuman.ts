import { useEffect, useSyncExternalStore } from "react";
import { keDaftar, request } from "./absensi";

/**
 * Data pengumuman dari backend, dipakai bersama halaman Pengumuman (admin, sekretaris, anggota)
 * dan dashboard.
 *
 * Simpan sebagai: src/data/pengumuman.ts
 *
 * Kontrak backend untuk penanda pembuat:
 *   GET /pengumuman mengembalikan tiap item dengan objek dibuatOleh, mis.
 *     { id, judul, isi, penting, createdAt, dibuatOleh: { id: 1, nama: "Admin IRM", role: "ADMIN" } }
 *   `role` WAJIB ikut dikirim; tanpa role, penanda tidak bisa ditentukan.
 *   Pembuat diisi SERVER dari token login saat POST (jangan dikirim dari frontend).
 *   Pengumuman tanpa data pembuat tetap tampil, hanya tanpa penanda.
 */

/** Jabatan pembuat yang ditampilkan di UI. Peran "admin" = Ketua. */
export type Pembuat = "Ketua" | "Sekretaris" | "Bendahara" | "Pengurus";

export interface Pengumuman {
  id: number;
  judul: string;
  isi: string;
  penting: boolean;
  tanggal: string; // YYYY-MM-DD
  /** Jabatan pembuat; kosong bila backend belum mengirim data penulis. */
  pembuat?: Pembuat;
  /** Nama pembuat (untuk tooltip), bila tersedia. */
  penulisNama?: string;
}

export type PengumumanInput = Pick<Pengumuman, "judul" | "isi" | "penting">;

interface Penulis {
  id?: number;
  nama?: string | null;
  role?: string | null;
}

interface Row extends PengumumanInput {
  id: number;
  createdAt: string;
  // Backend memakai `dibuatOleh`; nama lain dibaca juga sebagai cadangan.
  dibuatOleh?: Penulis | null;
  penulis?: Penulis | null;
  user?: Penulis | null;
  author?: Penulis | null;
}

const dua = (n: number) => String(n).padStart(2, "0");

const ROLE_KE_PEMBUAT: Record<string, Pembuat> = {
  admin: "Ketua",
  sekretaris: "Sekretaris",
  bendahara: "Bendahara",
};

function pembuatDariRole(role?: string | null): Pembuat | undefined {
  if (!role) return undefined;
  return ROLE_KE_PEMBUAT[role.toLowerCase()] ?? "Pengurus";
}

function dariRow(r: Row): Pengumuman {
  const d = new Date(r.createdAt);
  const penulis = r.dibuatOleh ?? r.penulis ?? r.user ?? r.author ?? null;
  return {
    id: r.id,
    judul: r.judul,
    isi: r.isi,
    penting: r.penting,
    tanggal: `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`,
    pembuat: pembuatDariRole(penulis?.role),
    penulisNama: penulis?.nama ?? undefined,
  };
}

let state: Pengumuman[] = [];
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => state;

async function muat() {
  const rows = keDaftar<Row>(await request<unknown>("/pengumuman?limit=100"));
  state = rows.map(dariRow);
  listeners.forEach((l) => l());
}

export const pengumumanStore = {
  refresh: muat,
  async add(input: PengumumanInput) {
    await request("/pengumuman", { method: "POST", body: JSON.stringify(input) });
    await muat();
  },
  async update(id: number, input: PengumumanInput) {
    await request(`/pengumuman/${id}`, { method: "PATCH", body: JSON.stringify(input) });
    await muat();
  },
  async remove(id: number) {
    await request(`/pengumuman/${id}`, { method: "DELETE" });
    await muat();
  },
};

export function usePengumuman(): Pengumuman[] {
  const data = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  useEffect(() => {
    void muat().catch((err) => console.warn("Gagal memuat pengumuman:", err));
  }, []);
  return data;
}