import { useCallback, useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Camera, CheckCircle2, XCircle } from "lucide-react";
// NOTE: sesuaikan path import ini dengan lokasi file Anda
import { useTheme } from "../../contexts/ThemeContext";
import { scanAbsensi, type HasilScan } from "../../data/absensi";

/**
 * Halaman anggota: scan QR absensi langsung dari kamera di dalam web.
 * Simpan sebagai: src/pages/anggota/ScanAbsensi.tsx
 *
 * Catatan: kamera di browser hanya jalan di HTTPS atau localhost.
 */

const REGION_ID = "scan-absensi-region";

type Fase = "siap" | "scan" | "proses" | "sukses" | "gagal";

export default function ScanAbsensi() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [fase, setFase] = useState<Fase>("siap");
  const [pesan, setPesan] = useState("");
  const [hasil, setHasil] = useState<HasilScan | null>(null);
  const sudahDibaca = useRef(false);

  const prosesToken = useCallback(async (token: string) => {
    if (sudahDibaca.current) return; // scanner bisa memanggil berkali-kali untuk QR yang sama
    sudahDibaca.current = true;
    setFase("proses");
    try {
      setHasil(await scanAbsensi(token));
      setFase("sukses");
    } catch (err) {
      setPesan(err instanceof Error ? err.message : "Absen gagal.");
      setFase("gagal");
    }
  }, []);

  useEffect(() => {
    if (fase !== "scan") return;

    const scanner = new Html5Qrcode(REGION_ID);
    let batal = false;
    const config = { fps: 10, qrbox: { width: 240, height: 240 } };
    const onBaca = (teks: string) => void prosesToken(teks);

    const mulai = async () => {
      try {
        await scanner.start({ facingMode: "environment" }, config, onBaca, () => {});
      } catch {
        // Laptop biasanya hanya punya kamera depan
        await scanner.start({ facingMode: "user" }, config, onBaca, () => {});
      }
    };

    const jalan = mulai().catch(() => {
      if (batal) return;
      setPesan("Kamera tidak bisa dibuka. Izinkan akses kamera di browser, lalu coba lagi.");
      setFase("gagal");
    });

    // Tunggu start selesai dulu baru stop (aman untuk React StrictMode)
    return () => {
      batal = true;
      jalan
        .then(() => scanner.stop())
        .then(() => scanner.clear())
        .catch(() => {});
    };
  }, [fase, prosesToken]);

  const mulaiScan = () => {
    sudahDibaca.current = false;
    setPesan("");
    setHasil(null);
    setFase("scan");
  };

  const c = isDark
    ? {
        card: "border-white/10 bg-white/[0.04]",
        title: "text-white",
        text: "text-white/70",
        muted: "text-white/45",
        btnPrimary: "bg-lime-300 text-[#10150c] hover:bg-lime-200",
        btnGhost: "border-white/15 bg-white/[0.06] text-white hover:border-lime-300/40 hover:text-lime-300",
        ok: "bg-lime-300/15 text-lime-300",
        gagal: "bg-red-400/15 text-red-300",
      }
    : {
        card: "border-slate-200 bg-white shadow-sm",
        title: "text-slate-900",
        text: "text-slate-600",
        muted: "text-slate-400",
        btnPrimary: "bg-lime-400 text-[#10150c] hover:bg-lime-300",
        btnGhost: "border-slate-200 bg-white text-slate-700 hover:border-lime-500 hover:text-lime-700",
        ok: "bg-lime-100 text-lime-700",
        gagal: "bg-red-100 text-red-600",
      };

  return (
    <div className="space-y-5">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#1d2a16] via-[#121a0e] to-[#0c0f0b] px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute -right-20 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full border-[28px] border-lime-300/[0.06]" />
        <div className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full bg-lime-300/10 blur-3xl" />
        <h1 className="relative max-w-3xl text-2xl font-semibold tracking-tight sm:text-4xl">Absen Kegiatan</h1>
        <p className="relative mt-3 max-w-3xl text-base leading-relaxed text-white/70 sm:text-lg">
          Scan QR yang ditampilkan sekretaris untuk mencatat kehadiran Anda.
        </p>
      </section>

      <section className={`mx-auto max-w-md rounded-3xl border p-6 ${c.card}`}>
        {fase === "siap" && (
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <span className={`grid h-16 w-16 place-items-center rounded-full ${c.ok}`}>
              <Camera className="h-7 w-7" />
            </span>
            <p className={`text-sm ${c.text}`}>Browser akan meminta izin kamera saat Anda menekan tombol di bawah.</p>
            <button
              type="button"
              onClick={mulaiScan}
              className={`h-11 rounded-full px-8 text-sm font-semibold transition-colors ${c.btnPrimary}`}
            >
              Mulai scan
            </button>
          </div>
        )}

        {fase === "scan" && (
          <div className="space-y-4">
            <div id={REGION_ID} className="overflow-hidden rounded-2xl [&_video]:rounded-2xl" />
            <p className={`text-center text-sm ${c.muted}`}>Arahkan kamera ke QR di layar.</p>
            <button
              type="button"
              onClick={() => setFase("siap")}
              className={`h-10 w-full rounded-full border text-sm font-semibold transition-colors ${c.btnGhost}`}
            >
              Batal
            </button>
          </div>
        )}

        {fase === "proses" && <p className={`py-10 text-center text-sm ${c.text}`}>Mencatat kehadiran...</p>}

        {fase === "sukses" && hasil && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <span className={`grid h-16 w-16 place-items-center rounded-full ${c.ok}`}>
              <CheckCircle2 className="h-8 w-8" />
            </span>
            <h2 className={`text-lg font-semibold ${c.title}`}>
              {hasil.sudahAbsen ? "Anda sudah tercatat hadir" : "Kehadiran tercatat"}
            </h2>
            <p className={`text-sm ${c.muted}`}>
              Pukul{" "}
              {new Date(hasil.waktuAbsen).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>
        )}

        {fase === "gagal" && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <span className={`grid h-16 w-16 place-items-center rounded-full ${c.gagal}`}>
              <XCircle className="h-8 w-8" />
            </span>
            <h2 className={`text-lg font-semibold ${c.title}`}>Absen belum berhasil</h2>
            <p role="alert" className={`text-sm ${c.text}`}>
              {pesan}
            </p>
            <button
              type="button"
              onClick={mulaiScan}
              className={`mt-2 h-11 rounded-full px-8 text-sm font-semibold transition-colors ${c.btnPrimary}`}
            >
              Scan lagi
            </button>
          </div>
        )}
      </section>
    </div>
  );
}