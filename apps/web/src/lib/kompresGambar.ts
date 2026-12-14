const TIPE_OK = ['image/jpeg', 'image/png', 'image/webp']

export interface OpsiKompres {
  /** Sisi terpanjang gambar hasil (piksel). */
  maxSisi?: number
  /** Ukuran maksimal hasil (byte). Default sedikit di bawah 1 MB. */
  maxBytes?: number
}

const muatGambar = async (file: File): Promise<{ sumber: CanvasImageSource; w: number; h: number; tutup: () => void }> => {
  if (typeof createImageBitmap === 'function') {
    const bmp = await createImageBitmap(file)
    return { sumber: bmp, w: bmp.width, h: bmp.height, tutup: () => bmp.close() }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return { sumber: img, w: img.naturalWidth, h: img.naturalHeight, tutup: () => undefined }
  } finally {
    URL.revokeObjectURL(url)
  }
}

const keBlob = (canvas: HTMLCanvasElement, kualitas: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', kualitas))

/**
 * Mengecilkan foto di browser sebelum diunggah: sisi terpanjang dibatasi lalu dikompres
 * ke JPEG sampai di bawah `maxBytes`. Foto yang sudah kecil dikembalikan apa adanya.
 * Melempar Error berpesan ramah jika file bukan JPG/PNG/WebP atau tidak bisa dikecilkan.
 */
export async function kompresGambar(file: File, opsi: OpsiKompres = {}): Promise<Blob> {
  const maxSisi = opsi.maxSisi ?? 1600
  const maxBytes = opsi.maxBytes ?? 950 * 1024

  if (!TIPE_OK.includes(file.type)) throw new Error('Format foto harus JPG, PNG, atau WebP.')

  let gambar
  try {
    gambar = await muatGambar(file)
  } catch {
    throw new Error('Foto tidak bisa dibaca. Coba pilih foto lain.')
  }

  try {
    const { sumber, w, h } = gambar
    if (file.size <= maxBytes && Math.max(w, h) <= maxSisi) return file

    let skala = Math.min(1, maxSisi / Math.max(w, h))
    for (let putaran = 0; putaran < 6; putaran++) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(w * skala))
      canvas.height = Math.max(1, Math.round(h * skala))
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Browser tidak mendukung pengolahan gambar.')
      // latar putih supaya PNG transparan tidak menjadi hitam saat jadi JPEG
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(sumber, 0, 0, canvas.width, canvas.height)

      for (const kualitas of [0.85, 0.75, 0.65, 0.55, 0.45]) {
        const blob = await keBlob(canvas, kualitas)
        if (blob && blob.size <= maxBytes) return blob
      }
      skala *= 0.8 // masih terlalu besar: kecilkan dimensi lalu ulangi
    }
    throw new Error('Foto terlalu besar dan tidak bisa dikecilkan. Coba foto lain.')
  } finally {
    gambar.tutup()
  }
}