import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, CheckCircle2, XCircle, History } from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext";
import { scanAbsensi, getRiwayatSaya, type HasilScan, type RiwayatAbsensi, type StatusAbsen } from "../../data/absensi";

/**
 * Halaman anggota: scan QR absensi dari kamera, lalu tampilkan riwayat kehadiran sendiri.
 * Kamera di browser hanya jalan di HTTPS atau localhost.
 */

type Fase = "siap" | "scan" | "proses" | "sukses" | "gagal";

const LEBAR_MAKS = 800; // gambar diperkecil sebelum dibaca supaya ringan

export default function ScanAbsensi() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  console.log("[DEBUG] ScanAbsensi dirender");

  const [fase, setFase] = useState<Fase>("siap");
  const [pesan, setPesan] = useState("");
  const [hasil, setHasil] = useState<HasilScan | null>(null);
  const [riwayat, setRiwayat] = useState<RiwayatAbsensi[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const sudahDibaca = useRef(false);

  const muatRiwayat = useCallback(() => {
    getRiwayatSaya()
      .then(setRiwayat)
      .catch((err) => console.error("[DEBUG] riwayat gagal:", err));
  }, []);

  useEffect(() => {
    muatRiwayat();
  }, [muatRiwayat]);

  const prosesToken = useCallback(
    async (token: string) => {
      console.log("[DEBUG] token terbaca:", token); // DEBUG 2
      if (sudahDibaca.current) return;
      sudahDibaca.current = true;
      setFase("proses");
      try {
        setHasil(await scanAbsensi(token));
        setFase("sukses");
        muatRiwayat();
      } catch (err) {
        console.error("[DEBUG] scan gagal:", err); // DEBUG 3
        setPesan(err instanceof Error ? err.message : "Absen gagal.");
        setFase("gagal");
      }
    },
    [muatRiwayat]
  );

  // Buka kamera dan baca QR tiap ~150 ms selama fase "scan"
  useEffect(() => {
    if (fase !== "scan") return;
    console.log("[DEBUG] fase scan dimulai, membuka kamera..."); // DEBUG 0
    let batal = false;
    let stream: MediaStream | null = null;
    let timer: number | undefined;

    const gagal = (teks: string) => {
      if (batal) return;
      console.warn("[DEBUG] gagal:", teks);
      setPesan(teks);
      setFase("gagal");
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        return gagal("Kamera hanya bisa dipakai lewat HTTPS atau localhost. Buka web ini dengan alamat HTTPS.");
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        console.log("[DEBUG] kamera berhasil dibuka"); // DEBUG 0b
      } catch (err) {
        console.error("[DEBUG] getUserMedia error:", err);
        return gagal("Kamera tidak bisa dibuka. Izinkan akses kamera di browser, lalu coba lagi.");
      }
      const video = videoRef.current;
      if (batal || !video) return stream.getTracks().forEach((t) => t.stop());
      video.srcObject = stream;
      video.setAttribute("playsinline", "true");
      await video.play().catch(() => {});

      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return gagal("Browser tidak mendukung pembacaan kamera.");

      timer = window.setInterval(() => {
        if (video.readyState < 2 || !video.videoWidth) return;
        const skala = Math.min(1, LEBAR_MAKS / video.videoWidth);
        canvas.width = Math.round(video.videoWidth * skala);
        canvas.height = Math.round(video.videoHeight * skala);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const gambar = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const kode = jsQR(gambar.data, gambar.width, gambar.height, { inversionAttempts: "attemptBoth" });
        console.log("[DEBUG] frame:", canvas.width, "x", canvas.height, "| kode:", kode?.data ?? "tidak terbaca"); // DEBUG 1
        if (kode?.data) void prosesToken(kode.data.trim());
      }, 150);
    })();

    return () => {
      batal = true;
      if (timer) window.clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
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
        divider: "divide-white/10",
        btnPrimary: "bg-lime-300 text-[#10150c] hover:bg-lime-200",
        btnGhost: "border-white/15 bg-white/[0.06] text-white hover:border-lime-300/40 hover:text-lime-300",
        ok: "bg-lime-300/15 text-lime-300",
        gagal: "bg-red-400/15 text-red-300",
        status: {
          Hadir: "bg-lime-300/15 text-lime-300",
          Izin: "bg-sky-300/15 text-sky-300",
          Sakit: "bg-amber-300/15 text-amber-300",
          Alpa: "bg-red-400/15 text-red-300",
        } as Record<StatusAbsen, string>,
      }
    : {
        card: "border-slate-200 bg-white shadow-sm",
        title: "text-slate-900",
        text: "text-slate-600",
        muted: "text-slate-400",
        divider: "divide-slate-100",
        btnPrimary: "bg-lime-400 text-[#10150c] hover:bg-lime-300",
        btnGhost: "border-slate-200 bg-white text-slate-700 hover:border-lime-500 hover:text-lime-700",
        ok: "bg-lime-100 text-lime-700",
        gagal: "bg-red-100 text-red-600",
        status: {
          Hadir: "bg-lime-100 text-lime-800",
          Izin: "bg-sky-100 text-sky-700",
          Sakit: "bg-amber-100 text-amber-800",
          Alpa: "bg-red-100 text-red-600",
        } as Record<StatusAbsen, string>,
      };

  const jam = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  const tgl = (iso: string) =>
    new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="space-y-5">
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
            <video ref={videoRef} muted playsInline className="aspect-square w-full rounded-2xl bg-black object-cover" />
            <p className={`text-center text-sm ${c.muted}`}>
              Arahkan kamera ke QR di layar sekretaris. Tahan sekitar 20–30 cm sampai terbaca.
            </p>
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
            <p className={`text-sm ${c.muted}`}>Pukul {jam(hasil.waktuAbsen)}</p>
            <button
              type="button"
              onClick={() => setFase("siap")}
              className={`mt-2 h-10 rounded-full border px-6 text-sm font-semibold transition-colors ${c.btnGhost}`}
            >
              Selesai
            </button>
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

      {/* Riwayat kehadiran sendiri */}
      <section className={`mx-auto max-w-md rounded-3xl border p-6 ${c.card}`}>
        <div className="flex items-center gap-3">
          <span className={`grid h-10 w-10 place-items-center rounded-full ${c.ok}`}>
            <History className="h-5 w-5" />
          </span>
          <h2 className={`text-lg font-semibold ${c.title}`}>Riwayat Kehadiran Saya</h2>
        </div>
        {riwayat.length === 0 ? (
          <p className={`mt-4 text-sm ${c.muted}`}>Belum ada kehadiran tercatat.</p>
        ) : (
          <ul className={`mt-4 divide-y ${c.divider}`}>
            {riwayat.map((r) => (
              <li key={r.kegiatanId} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className={`truncate font-medium ${c.title}`}>{r.judul}</p>
                  <p className={`text-xs ${c.muted}`}>
                    {tgl(r.tanggalMulai)} • {r.metode === "qr" ? "Via QR" : "Dicatat sekretaris"} • {jam(r.waktuAbsen)}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${c.status[r.status]}`}>
                  {r.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}