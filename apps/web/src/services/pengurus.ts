import { http } from "./api";

export type StatusPengurus = "AKTIF" | "NONAKTIF";

export interface PengurusApi {
  id: number;
  nama: string;
  email: string;
  noHp: string | null;
  jabatan: string;
  periode: string;
  status: StatusPengurus;
}

export interface PengurusPayload {
  nama: string;
  email: string;
  noHp: string;
  jabatan: string;
  periode: string;
  status: StatusPengurus;
}

/**
 * Mengambil isi data dari berbagai bentuk respons, supaya tidak bergantung
 * pada apakah wrapper `http` sudah membuka response.data atau belum:
 *  - response axios       : { data: { success, data: [...] } }
 *  - sudah dibuka sekali  : { success, data: [...] }
 *  - sudah dibuka penuh   : [...]
 */
const unwrap = <T>(res: unknown): T => {
  let body: unknown = res;
  if (body && typeof body === "object" && "data" in body && !("success" in body)) {
    body = (body as { data: unknown }).data;
  }
  if (body && typeof body === "object" && "success" in body) {
    body = (body as { data: unknown }).data;
  }
  return body as T;
};

export const pengurusService = {
  list: async (): Promise<PengurusApi[]> => {
    const res = await http.get("/pengurus");
    const data = unwrap<PengurusApi[]>(res);
    return Array.isArray(data) ? data : [];
  },

  create: async (body: PengurusPayload): Promise<PengurusApi> =>
    unwrap<PengurusApi>(await http.post("/pengurus", body)),

  update: async (id: number, body: Partial<PengurusPayload>): Promise<PengurusApi> =>
    unwrap<PengurusApi>(await http.patch(`/pengurus/${id}`, body)),

  remove: async (id: number): Promise<void> => {
    await http.delete(`/pengurus/${id}`);
  },
};