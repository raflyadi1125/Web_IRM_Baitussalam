import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { keDaftar, request } from "./absensi";

/**
 * Data kegiatan dari backend (/api/v1/kegiatan), dipakai bersama oleh
 * halaman admin, sekretaris, dan dashboard.
 *
 * Simpan sebagai: src/data/kegiatan.ts
 */

export type StatusKegiatan = "Akan Datang" | "Berlangsung" | "Selesai" | "Dibatalkan";

export interface Kegiatan {
  id: number;
  nama: string;
  tanggal: string; // YYYY-MM-DD
  waktu: string; // HH:mm
  waktuSelesai?: string; // HH:mm, kosong = sampai 23.59
  lokasi: string;
  penanggungJawab: string;
  deskripsi: string;
  status: StatusKegiatan;
}

export type KegiatanInput = Omit<Kegiatan, "id">;

export const DAFTAR_STATUS: StatusKegiatan[] = [
  "Akan Datang",
  "Berlangsung",
  "Selesai",
  "Dibatalkan",
];

// Ubah ke "PUT" jika router backend memakai PUT untuk ubah kegiatan
const METODE_UBAH = "PATCH";

const KE_BACKEND: Record<StatusKegiatan, string> = {
  "Akan Datang": "DIJADWALKAN",
  Berlangsung: "BERLANGSUNG",
  Selesai: "SELESAI",
  Dibatalkan: "DIBATALKAN",
};

const DARI_BACKEND: Record<string, StatusKegiatan> = {
  DRAFT: "Akan Datang",
  DIJADWALKAN: "Akan Datang",
  BERLANGSUNG: "Berlangsung",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
};

interface Row {
  id: number;
  judul: string;
  deskripsi?: string | null;
  lokasi?: string | null;
  tanggalMulai: string;
  tanggalSelesai?: string | null;
  status: string;
}

const dua = (n: number) => String(n).padStart(2, "0");
const jam = (d: Date) => `${dua(d.getHours())}:${dua(d.getMinutes())}`;

const waktuMulai = (k: KegiatanInput) => new Date(`${k.tanggal}T${k.waktu || "00:00"}:00`);
const waktuAkhir = (k: KegiatanInput) =>
  new Date(`${k.tanggal}T${k.waktuSelesai ? `${k.waktuSelesai}:00` : "23:59:59"}`);

/** Status mengikuti jam, kecuali kegiatan dibatalkan. */
export function hitungStatus(k: KegiatanInput, sekarang = Date.now()): StatusKegiatan {
  if (k.status === "Dibatalkan") return "Dibatalkan";
  if (sekarang < waktuMulai(k).getTime()) return "Akan Datang";
  if (sekarang < waktuAkhir(k).getTime()) return "Berlangsung";
  return "Selesai";
}

/** Backend -> frontend. Penanggung jawab disimpan sebagai baris "PJ: nama" di awal deskripsi. */
function dariRow(r: Row): Kegiatan {
  const d = new Date(r.tanggalMulai);
  const akhir = r.tanggalSelesai ? new Date(r.tanggalSelesai) : null;
  const mentah = r.deskripsi ?? "";
  const m = mentah.match(/^PJ: ([^\n]*)\n?/);
  return {
    id: r.id,
    nama: r.judul,
    tanggal: `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`,
    waktu: jam(d),
    waktuSelesai: akhir && jam(akhir) !== "23:59" ? jam(akhir) : "",
    lokasi: r.lokasi ?? "",
    penanggungJawab: m ? m[1] : "",
    deskripsi: m ? mentah.slice(m[0].length) : mentah,
    status: DARI_BACKEND[r.status] ?? "Akan Datang",
  };
}

/** Frontend -> body request backend. */
function keBody(k: KegiatanInput) {
  const deskripsi = [k.penanggungJawab ? `PJ: ${k.penanggungJawab}` : "", k.deskripsi]
    .filter(Boolean)
    .join("\n");
  return {
    judul: k.nama,
    deskripsi,
    lokasi: k.lokasi,
    tanggalMulai: waktuMulai(k).toISOString(),
    tanggalSelesai: waktuAkhir(k).toISOString(),
    status: KE_BACKEND[hitungStatus(k)],
  };
}

/* ---------- Store ---------- */

let state: Kegiatan[] = [];
let dimuat = false;
let sedangMuat: Promise<void> | null = null;
const listeners = new Set<() => void>();

function commit(next: Kegiatan[]) {
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => state;

async function muat() {
  const rows = keDaftar<Row>(await request<unknown>("/kegiatan?limit=100"));
  commit(rows.map(dariRow));
  dimuat = true;
}

/** Aksi ke backend. Semuanya async: tangkap error dengan try/catch di pemanggil. */
export const kegiatan = {
  refresh(): Promise<void> {
    if (!sedangMuat) {
      sedangMuat = muat().finally(() => {
        sedangMuat = null;
      });
    }
    return sedangMuat;
  },
  async add(input: KegiatanInput): Promise<void> {
    await request("/kegiatan", { method: "POST", body: JSON.stringify(keBody(input)) });
    await muat();
  },
  async update(id: number, input: KegiatanInput): Promise<void> {
    await request(`/kegiatan/${id}`, { method: METODE_UBAH, body: JSON.stringify(keBody(input)) });
    await muat();
  },
  async remove(id: number): Promise<void> {
    await request(`/kegiatan/${id}`, { method: "DELETE" });
    await muat();
  },
};

/** Hook: seluruh kegiatan. Memuat dari backend saat pertama dipakai. */
export function useKegiatan(): Kegiatan[] {
  const data = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  useEffect(() => {
    if (!dimuat) void kegiatan.refresh().catch((err) => console.warn("Gagal memuat kegiatan:", err));
  }, []);

  // Periksa jam tiap 5 detik supaya status berubah tanpa refresh halaman
  const [sekarang, setSekarang] = useState(() => Date.now());
  useEffect(() => {
    const i = setInterval(() => setSekarang(Date.now()), 5000);
    return () => clearInterval(i);
  }, []);

  return useMemo(() => data.map((k) => ({ ...k, status: hitungStatus(k, sekarang) })), [data, sekarang]);
}