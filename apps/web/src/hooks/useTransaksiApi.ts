import { useCallback, useEffect, useState } from 'react'
import type { ApiError } from '../services/api'
import {
  buatTransaksi,
  hapusTransaksi,
  listKategori,
  listTransaksi,
  ringkasanTransaksi,
  ubahTransaksi,
  type JenisApi,
  type KategoriApi,
  type TransaksiApi,
} from '../services/keuanganApi'

export type Jenis = 'Pemasukan' | 'Pengeluaran'

/** Bentuk sama dengan data/keuangan.ts, supaya tampilan tidak perlu berubah. */
export interface TransaksiLokal {
  id: number
  tanggal: string // YYYY-MM-DD
  keterangan: string
  kategori: string
  kategoriId: number
  jenis: Jenis
  jumlah: number
}

export interface TransaksiForm {
  tanggal: string
  keterangan: string
  kategoriId: number
  jenis: Jenis
  jumlah: number
}

const keLokal = (t: TransaksiApi): TransaksiLokal => ({
  id: t.id,
  tanggal: new Date(t.tanggal).toLocaleDateString('en-CA'), // YYYY-MM-DD waktu lokal
  keterangan: t.keterangan,
  kategori: t.kategori.nama,
  kategoriId: t.kategori.id,
  jenis: t.jenis === 'PEMASUKAN' ? 'Pemasukan' : 'Pengeluaran',
  jumlah: Number(t.jumlah),
})

const keApi = (j: Jenis): JenisApi => (j === 'Pemasukan' ? 'PEMASUKAN' : 'PENGELUARAN')

const payload = (f: TransaksiForm) => ({
  kategoriId: f.kategoriId,
  jenis: keApi(f.jenis),
  jumlah: f.jumlah,
  tanggal: f.tanggal,
  keterangan: f.keterangan,
})

const rupiah = (n: number) => 'Rp ' + n.toLocaleString('id-ID')

/** Pengaruh sebuah transaksi terhadap saldo: pemasukan (+), pengeluaran (-). */
const efek = (jenis: Jenis, jumlah: number) => (jenis === 'Pemasukan' ? jumlah : -jumlah)

export function useTransaksiApi() {
  const [data, setData] = useState<TransaksiLokal[]>([])
  const [kategori, setKategori] = useState<Record<Jenis, KategoriApi[]>>({ Pemasukan: [], Pengeluaran: [] })
  const [ringkasan, setRingkasan] = useState({ totalMasuk: 0, totalKeluar: 0, saldo: 0 })
  const [loading, setLoading] = useState(true)
  const [errorApi, setErrorApi] = useState('')

  const muat = useCallback(async () => {
    try {
      const [t, k, r] = await Promise.all([listTransaksi(), listKategori(), ringkasanTransaksi()])
      setData(t.data.map(keLokal))
      setKategori({
        Pemasukan: k.data.filter((x) => x.jenis === 'PEMASUKAN'),
        Pengeluaran: k.data.filter((x) => x.jenis === 'PENGELUARAN'),
      })
      setRingkasan({ totalMasuk: r.data.totalPemasukan, totalKeluar: r.data.totalPengeluaran, saldo: r.data.saldo })
      setErrorApi('')
    } catch (e) {
      setErrorApi((e as ApiError).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void muat()
  }, [muat])

  /**
   * Validasi saldo di sisi frontend (cek cepat sebelum request).
   * Validasi yang mengikat tetap ada di backend.
   * Melempar Error jika saldo akhir akan menjadi negatif.
   */
  const cekSaldo = (f: TransaksiForm, idLama?: number) => {
    const lama = idLama ? data.find((t) => t.id === idLama) : undefined
    // saldo seandainya transaksi lama tidak pernah ada
    const saldoTanpaLama = ringkasan.saldo - (lama ? efek(lama.jenis, lama.jumlah) : 0)
    const saldoBaru = saldoTanpaLama + efek(f.jenis, f.jumlah)
    if (saldoBaru < 0) {
      throw new Error(`Saldo tidak mencukupi. Saldo saat ini ${rupiah(saldoTanpaLama)}`)
    }
  }

  /** Hapus pemasukan tidak boleh membuat saldo negatif. */
  const cekHapus = (id: number) => {
    const lama = data.find((t) => t.id === id)
    if (!lama) return
    const saldoSetelah = ringkasan.saldo - efek(lama.jenis, lama.jumlah)
    if (saldoSetelah < 0) {
      throw new Error(`Transaksi tidak bisa dihapus karena saldo akan menjadi negatif. Saldo saat ini ${rupiah(ringkasan.saldo)}`)
    }
  }

  return {
    data,
    kategori,
    ringkasan,
    loading,
    errorApi,
    muat,
    add: async (f: TransaksiForm) => {
      cekSaldo(f)
      await buatTransaksi(payload(f))
      await muat()
    },
    update: async (id: number, f: TransaksiForm) => {
      cekSaldo(f, id)
      await ubahTransaksi(id, payload(f))
      await muat()
    },
    remove: async (id: number) => {
      cekHapus(id)
      await hapusTransaksi(id)
      await muat()
    },
  }
}