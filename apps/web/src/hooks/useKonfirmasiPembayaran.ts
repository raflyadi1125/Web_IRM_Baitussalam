// Simpan sebagai: apps/web/src/hooks/useKonfirmasiPembayaran.ts
import { useCallback, useEffect, useState } from 'react'
import type { ApiError } from '../services/api'
import { daftarKonfirmasi, type KonfirmasiItem } from '../services/pembayaran'

/**
 * Mengambil pembayaran yang menunggu konfirmasi, dengan polling berkala.
 * Panggil dengan `aktif = true` HANYA untuk bendahara (server juga menolak role lain).
 */
export function useKonfirmasiPembayaran(aktif: boolean, intervalMs = 30000) {
  const [items, setItems] = useState<KonfirmasiItem[]>([])
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')

  const muat = useCallback(async () => {
    if (!aktif) return
    try {
      const res = await daftarKonfirmasi()
      setItems(res.data)
      setTotal(res.meta?.total ?? res.data.length)
      setError('')
    } catch (e) {
      setError((e as ApiError).message)
    }
  }, [aktif])

  useEffect(() => {
    if (!aktif) {
      setItems([])
      setTotal(0)
      return
    }
    void muat()
    const timer = setInterval(() => void muat(), intervalMs)
    return () => clearInterval(timer)
  }, [aktif, muat, intervalMs])

  return { items, total, error, muat }
}