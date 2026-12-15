import { useCallback, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { RefreshCw } from "lucide-react";
import { getQrToken } from "../../data/absensi";

/**
 * Menampilkan QR absensi untuk satu kegiatan.
 * Token berganti otomatis sebelum kedaluwarsa (token lama masih berlaku
 * beberapa detik, jadi anggota yang sedang scan tidak terpotong).
 *
 * Simpan sebagai: src/components/absensi/QrAbsensi.tsx
 */

const MUAT_ULANG_SEBELUM_DETIK = 15;

interface Props {
  kegiatanId: number;
  isDark: boolean;
}

const formatSisa = (detik: number) =>
  `${Math.floor(detik / 60)}:${String(detik % 60).padStart(2, "0")}`;

export default function QrAbsensi({ kegiatanId, isDark }: Props) {
  const [token, setToken] = useState("");
  const [habisPada, setHabisPada] = useState(0); // ms epoch (jam perangkat ini)
  const [sisa, setSisa] = useState(0);
  const [error, setError] = useState("");

  const muat = useCallback(async () => {
    try {
      const data = await getQrToken(kegiatanId);
      setToken(data.token);
      setHabisPada(Date.now() + data.expiresIn * 1000);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat QR.");
    }
  }, [kegiatanId]);

  useEffect(() => {
    void muat();
  }, [muat]);

  // Ganti token sebelum habis
  useEffect(() => {
    if (!habisPada) return;
    const tunggu = Math.max(habisPada - Date.now() - MUAT_ULANG_SEBELUM_DETIK * 1000, 1000);
    const t = setTimeout(() => void muat(), tunggu);
    return () => clearTimeout(t);
  }, [habisPada, muat]);

  // Hitung mundur
  useEffect(() => {
    if (!habisPada) return;
    const tick = () => setSisa(Math.max(0, Math.round((habisPada - Date.now()) / 1000)));
    tick();
    const i = setInterval(tick, 1000);
    return () => clearInterval(i);
  }, [habisPada]);

  const muted = isDark ? "text-white/45" : "text-slate-400";
  const text = isDark ? "text-white/70" : "text-slate-600";
  const ghost = isDark
    ? "border-white/15 bg-white/[0.06] text-white hover:border-lime-300/40 hover:text-lime-300"
    : "border-slate-200 bg-white text-slate-700 hover:border-lime-500 hover:text-lime-700";

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Latar putih tetap, supaya QR terbaca di mode gelap */}
      <div className="rounded-3xl bg-white p-6 shadow-sm">
        {token ? (
          <QRCodeSVG value={token} size={288} level="L" marginSize={4} bgColor="#ffffff" fgColor="#000000" />
        ) : (
          <div className="grid h-72 w-72 place-items-center text-sm text-slate-400">
            {error ? "QR belum tersedia" : "Memuat QR..."}
          </div>
        )}
      </div>

      {error ? (
        <p role="alert" className={`text-center text-sm ${isDark ? "text-red-300" : "text-red-700"}`}>
          {error}
        </p>
      ) : (
        token && (
          <p className={`text-sm ${text}`}>
            QR berganti otomatis dalam <span className="font-semibold">{formatSisa(sisa)}</span>
          </p>
        )
      )}

      <button
        type="button"
        onClick={() => void muat()}
        className={`inline-flex h-10 items-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors ${ghost}`}
      >
        <RefreshCw className="h-4 w-4" />
        Muat ulang QR
      </button>
      <p className={`max-w-xs text-center text-xs ${muted}`}>
        Tampilkan di layar atau proyektor. Anggota membuka menu Absen lalu scan QR ini.
      </p>
    </div>
  );
}