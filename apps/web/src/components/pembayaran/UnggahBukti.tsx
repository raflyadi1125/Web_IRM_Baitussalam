import { type ChangeEvent, type FormEvent, useEffect, useState } from "react";
import { Camera, Upload } from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext";
import { kompresGambar } from "../../lib/kompresGambar";
import type { ApiError } from "../../services/api";
import { type MetodeBukti, unggahBukti } from "../../services/pembayaran";

const METODE: { value: MetodeBukti; label: string; petunjuk: string }[] = [
  { value: "QRIS", label: "QRIS", petunjuk: "Unggah screenshot atau foto bukti pembayaran QRIS." },
  { value: "EWALLET", label: "E-wallet", petunjuk: "Unggah screenshot bukti pembayaran dari aplikasi e-wallet." },
  { value: "TRANSFER", label: "Transfer bank", petunjuk: "Unggah screenshot atau foto bukti transfer bank." },
  { value: "TUNAI", label: "Tunai (cash)", petunjuk: "Unggah foto uang tunai yang Anda bayarkan." },
];

interface Props {
  iuranId: number;
  onSukses?: () => void;
}

export default function UnggahBukti({ iuranId, onSukses }: Props) {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [metode, setMetode] = useState<MetodeBukti>("QRIS");
  const [foto, setFoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState("");
  const [memproses, setMemproses] = useState(false);
  const [mengirim, setMengirim] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  // URL pratinjau dibersihkan saat foto berganti atau komponen ditutup
  useEffect(() => {
    if (!foto) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(foto);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [foto]);

  const pilihFoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // supaya foto yang sama bisa dipilih lagi
    if (!file) return;
    setError("");
    setInfo("");
    setFoto(null);
    setMemproses(true);
    try {
      setFoto(await kompresGambar(file));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setMemproses(false);
    }
  };

  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    if (!foto) return setError("Pilih foto bukti pembayaran terlebih dahulu.");
    setMengirim(true);
    setError("");
    try {
      await unggahBukti(iuranId, metode, foto);
      setFoto(null);
      setInfo("Bukti terkirim. Pembayaran Anda menunggu konfirmasi bendahara.");
      onSukses?.();
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setMengirim(false);
    }
  };

  const c = isDark
    ? {
        card: "border-white/10 bg-white/[0.04]",
        title: "text-white",
        text: "text-white/70",
        muted: "text-white/45",
        chip: "border-white/15 bg-white/[0.06] text-white/80 hover:border-lime-300/40",
        chipOn: "border-lime-300 bg-lime-300/15 text-lime-300",
        btn: "bg-lime-300 text-[#10150c] hover:bg-lime-200",
        ghost: "border-white/15 bg-white/[0.06] text-white hover:border-lime-300/40 hover:text-lime-300",
        err: "text-red-300",
        good: "text-lime-300",
      }
    : {
        card: "border-slate-200 bg-white shadow-sm",
        title: "text-slate-900",
        text: "text-slate-600",
        muted: "text-slate-400",
        chip: "border-slate-200 bg-white text-slate-700 hover:border-lime-500",
        chipOn: "border-lime-500 bg-lime-100 text-lime-800",
        btn: "bg-lime-400 text-[#10150c] hover:bg-lime-300",
        ghost: "border-slate-200 bg-white text-slate-700 hover:border-lime-500 hover:text-lime-700",
        err: "text-red-700",
        good: "text-lime-700",
      };

  const aktif = METODE.find((m) => m.value === metode)!;

  return (
    <form onSubmit={(e) => void kirim(e)} className={`space-y-4 rounded-3xl border p-5 ${c.card}`}>
      <h3 className={`text-base font-semibold ${c.title}`}>Kirim bukti pembayaran</h3>

      <fieldset>
        <legend className={`mb-2 text-xs font-semibold ${c.text}`}>Metode pembayaran</legend>
        <div className="flex flex-wrap gap-2">
          {METODE.map((m) => (
            <button
              key={m.value}
              type="button"
              aria-pressed={metode === m.value}
              onClick={() => setMetode(m.value)}
              className={`rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${metode === m.value ? c.chipOn : c.chip}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className={`mt-2 text-xs ${c.muted}`}>{aktif.petunjuk}</p>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <label className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors ${c.ghost}`}>
          <Camera className="h-4 w-4" />
          {foto ? "Ganti foto" : "Pilih foto"}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void pilihFoto(e)} className="sr-only" />
        </label>
        <button
          type="submit"
          disabled={!foto || memproses || mengirim}
          className={`inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold transition-colors disabled:opacity-50 ${c.btn}`}
        >
          <Upload className="h-4 w-4" /> {mengirim ? "Mengirim..." : "Kirim bukti"}
        </button>
        {memproses && <span className={`text-xs ${c.muted}`}>Memproses foto...</span>}
      </div>

      {preview && (
        <div>
          <img src={preview} alt="Pratinjau bukti pembayaran" className="max-h-64 rounded-2xl border border-white/10 object-contain" />
          {foto && <p className={`mt-1 text-xs ${c.muted}`}>Ukuran setelah dikecilkan: {(foto.size / 1024).toFixed(0)} KB</p>}
        </div>
      )}

      {error && <p role="alert" className={`text-sm ${c.err}`}>{error}</p>}
      {info && <p className={`text-sm ${c.good}`}>{info}</p>}
    </form>
  );
}