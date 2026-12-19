import { Crown, UserRound } from "lucide-react";
import { useTheme } from "../contexts/ThemeContext";
import type { Pembuat } from "../data/pengumuman";

/**
 * Penanda siapa yang membuat pengumuman.
 * Ketua (admin) tampil emas dengan ikon mahkota; jabatan lain tampil biru.
 *
 * Simpan sebagai: src/components/BadgePembuat.tsx
 */
interface Props {
  pembuat?: Pembuat;
  /** Nama penulis, ditampilkan sebagai tooltip. */
  nama?: string;
}

export default function BadgePembuat({ pembuat, nama }: Props) {
  const { theme } = useTheme();
  if (!pembuat) return null;

  const isDark = theme === "dark";
  const ketua = pembuat === "Ketua";
  const warna = ketua
    ? isDark
      ? "bg-amber-300/15 text-amber-300"
      : "bg-amber-100 text-amber-800"
    : isDark
      ? "bg-sky-300/15 text-sky-300"
      : "bg-sky-100 text-sky-700";
  const Icon = ketua ? Crown : UserRound;

  return (
    <span
      title={nama ? `Ditulis oleh ${nama}` : undefined}
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${warna}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" /> Dari {pembuat}
    </span>
  );
}