import { http } from './api'

interface ApiResponse<T> {
  success: boolean
  data: T
  meta?: Record<string, unknown>
}

export type JenisApi = 'PEMASUKAN' | 'PENGELUARAN'

export interface KategoriApi {
  id: number
  nama: string
  jenis: JenisApi
}

export interface TransaksiApi {
  id: number
  tanggal: string
  jenis: JenisApi
  jumlah: number | string
  keterangan: string
  status?: string
  kategori: { id: number; nama: string }
}

export interface TransaksiPayload {
  kategoriId: number
  jenis: JenisApi
  jumlah: number
  tanggal: string // YYYY-MM-DD
  keterangan: string
}

export interface Ringkasan {
  totalPemasukan: number
  totalPengeluaran: number
  saldo: number
}

export const listKategori = () => http.get<ApiResponse<KategoriApi[]>>('/kategori-keuangan')
export const listTransaksi = () => http.get<ApiResponse<TransaksiApi[]>>('/transaksi', { params: { limit: 100 } })
export const ringkasanTransaksi = () => http.get<ApiResponse<Ringkasan>>('/transaksi/ringkasan')
export const buatTransaksi = (body: TransaksiPayload) => http.post<ApiResponse<TransaksiApi>>('/transaksi', body)
export const ubahTransaksi = (id: number, body: TransaksiPayload) =>
  http.patch<ApiResponse<TransaksiApi>>(`/transaksi/${id}`, body)
export const hapusTransaksi = (id: number) => http.delete<ApiResponse<null>>(`/transaksi/${id}`)

/* ---------- Iuran ---------- */
export interface IuranApi {
  id: number
  userId: number
  bulan: number
  tahun: number
  jumlah: number | string
  status: 'BELUM_BAYAR' | 'LUNAS'
  tanggalBayar: string | null
  metode: string | null
  user?: { id: number; nama: string }
  /** Pembayaran terbaru: sedang berjalan (PENDING/DIBAYAR) atau ditolak bendahara (DITOLAK + catatan). */
  pembayaran?: { orderId: string; status: 'PENDING' | 'DIBAYAR' | 'DITOLAK'; catatan?: string | null }[]
}

export const iuranSaya = () => http.get<ApiResponse<IuranApi[]>>('/iuran/me')

export const listIuran = (params?: { bulan?: string; status?: 'BELUM' | 'LUNAS' }) =>
  http.get<ApiResponse<IuranApi[]>>('/iuran', { params })

export const generateIuran = (bulan: string, jumlah: number) =>
  http.post<ApiResponse<{ dibuat: number; totalAnggota: number }>>('/iuran/generate', { bulan, jumlah })