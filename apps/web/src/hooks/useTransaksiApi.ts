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

  return {
    data,
    kategori,
    ringkasan,
    loading,
    errorApi,
    muat,
    add: async (f: TransaksiForm) => {
      await buatTransaksi(payload(f))
      await muat()
    },
    update: async (id: number, f: TransaksiForm) => {
      await ubahTransaksi(id, payload(f))
      await muat()
    },
    remove: async (id: number) => {
      await hapusTransaksi(id)
      await muat()
    },
  }
}