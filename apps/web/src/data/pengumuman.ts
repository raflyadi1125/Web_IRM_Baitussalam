import { useEffect, useSyncExternalStore } from "react";
import { keDaftar, request } from "./absensi";

/** Data pengumuman dari backend, dipakai bersama halaman Pengumuman dan dashboard. */
export interface Pengumuman {
  id: number;
  judul: string;
  isi: string;
  penting: boolean;
  tanggal: string; // YYYY-MM-DD
}

export type PengumumanInput = Pick<Pengumuman, "judul" | "isi" | "penting">;

interface Row extends PengumumanInput {
  id: number;
  createdAt: string;
}

const dua = (n: number) => String(n).padStart(2, "0");

function dariRow(r: Row): Pengumuman {
  const d = new Date(r.createdAt);
  return {
    id: r.id,
    judul: r.judul,
    isi: r.isi,
    penting: r.penting,
    tanggal: `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`,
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