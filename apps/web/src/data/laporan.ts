import { useEffect, useSyncExternalStore } from "react";
import { keDaftar, request } from "./absensi";

/** Data laporan dari backend, dipakai bersama halaman Laporan dan dashboard. */
export type StatusLaporan = "Draft" | "Final";

export interface Laporan {
  id: number;
  judul: string;
  kegiatan: string;
  tanggal: string; // YYYY-MM-DD
  peserta: number;
  ringkasan: string;
  status: StatusLaporan;
}

export type LaporanInput = Omit<Laporan, "id">;

type Row = Omit<Laporan, "status"> & { final: boolean };

const dariRow = ({ final, ...r }: Row): Laporan => ({ ...r, status: final ? "Final" : "Draft" });
const keBody = ({ status, ...l }: LaporanInput) => JSON.stringify({ ...l, final: status === "Final" });

let state: Laporan[] = [];
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => state;

async function muat() {
  state = keDaftar<Row>(await request<unknown>("/laporan")).map(dariRow);
  listeners.forEach((l) => l());
}

export const laporanStore = {
  async add(input: LaporanInput) {
    await request("/laporan", { method: "POST", body: keBody(input) });
    await muat();
  },
  async update(id: number, input: LaporanInput) {
    await request(`/laporan/${id}`, { method: "PATCH", body: keBody(input) });
    await muat();
  },
  async remove(id: number) {
    await request(`/laporan/${id}`, { method: "DELETE" });
    await muat();
  },
};

export function useLaporan(): Laporan[] {
  const data = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  useEffect(() => {
    void muat().catch((err) => console.warn("Gagal memuat laporan:", err));
  }, []);
  return data;
}