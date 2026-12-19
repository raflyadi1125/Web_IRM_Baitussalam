import { useMemo, useState } from "react";
import {
  Search,
  CalendarClock,
  Radio,
  CheckCircle2,
  XCircle,
  CalendarDays,
  Clock,
  MapPin,
  UserRound,
  type LucideIcon,
} from "lucide-react";
// NOTE: sesuaikan path import ini dengan lokasi file Anda
import { useTheme } from "../../contexts/ThemeContext";
import { DAFTAR_STATUS, useKegiatan, type StatusKegiatan } from "../../data/kegiatan";

/**
 * Halaman kegiatan untuk ADMIN: hanya melihat (tanpa tambah, edit, hapus).
 * Kegiatan dibuat dan dikelola oleh peran lain (mis. sekretaris).
 * Fitur persetujuan ditambahkan setelah data/kegiatan.ts punya status persetujuan.
 */

// ===================== Constants =====================
const IKON_STATUS: Record<StatusKegiatan, LucideIcon> = {
  "Akan Datang": CalendarClock,
  Berlangsung: Radio,
  Selesai: CheckCircle2,
  Dibatalkan: XCircle,
};

// ===================== Helpers =====================
const BADGE_STATUS_DARK: Record<StatusKegiatan, string> = {
  "Akan Datang": "bg-sky-400/15 text-sky-300",
  Berlangsung: "bg-amber-400/15 text-amber-300",
  Selesai: "bg-lime-300/15 text-lime-300",
  Dibatalkan: "bg-red-400/15 text-red-300",
};

const BADGE_STATUS_LIGHT: Record<StatusKegiatan, string> = {
  "Akan Datang": "bg-sky-100 text-sky-700",
  Berlangsung: "bg-amber-100 text-amber-700",
  Selesai: "bg-lime-100 text-lime-800",
  Dibatalkan: "bg-red-100 text-red-600",
};

const formatTanggal = (tanggal: string): string =>
  new Date(`${tanggal}T00:00:00`).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

// ===================== Component =====================
export default function KegiatanAdmin() {
  // Data diambil dari kegiatan.ts (sama persis dengan DashboardAdmin)
  const data = useKegiatan();

  const [search, setSearch] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<StatusKegiatan | "Semua">("Semua");

  const { theme } = useTheme();
  const isDark = theme === "dark";

  // Token warna sesuai tema (tidak bergantung pada CSS tema lama)
  const c = isDark
    ? {
        card: "border-white/10 bg-white/[0.04]",
        title: "text-white",
        text: "text-white/70",
        muted: "text-white/45",
        field:
          "border-white/10 bg-white/[0.04] text-white placeholder:text-white/40 focus:border-lime-300/60 focus:ring-lime-300/20 [color-scheme:dark]",
        iconWrap: "border-white/10 bg-white/[0.06] text-lime-300",
        badge: BADGE_STATUS_DARK,
      }
    : {
        card: "border-slate-200 bg-white shadow-sm",
        title: "text-slate-900",
        text: "text-slate-600",
        muted: "text-slate-400",
        field:
          "border-slate-200 bg-white text-slate-800 placeholder:text-slate-400 focus:border-lime-500 focus:ring-lime-500/20",
        iconWrap: "border-lime-200 bg-lime-50 text-lime-700",
        badge: BADGE_STATUS_LIGHT,
      };

  const field = `w-full border text-sm focus:outline-none focus:ring-2 ${c.field}`;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data
      .filter((k) => {
        const cocokSearch =
          !q ||
          k.nama.toLowerCase().includes(q) ||
          k.lokasi.toLowerCase().includes(q) ||
          k.penanggungJawab.toLowerCase().includes(q);
        const cocokStatus = filterStatus === "Semua" || k.status === filterStatus;
        return cocokSearch && cocokStatus;
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [data, search, filterStatus]);

  const hitung = (s: StatusKegiatan) => data.filter((k) => k.status === s).length;

  // ---------- Render ----------
  return (
    <div className="space-y-5">
      {/* Judul */}
      <div>
        <h2 className={`text-2xl font-semibold ${c.title}`}>Kegiatan</h2>
        <p className={`mt-0.5 text-sm ${c.muted}`}>
          Pantau jadwal dan data kegiatan organisasi.
        </p>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {DAFTAR_STATUS.map((s) => {
          const Icon = IKON_STATUS[s];
          return (
            <div
              key={s}
              className={`flex items-center justify-between gap-4 rounded-3xl border p-6 ${c.card}`}
            >
              <div>
                <p className={`text-sm font-medium ${c.text}`}>{s}</p>
                <p className={`mt-2 text-3xl font-semibold tracking-tight ${c.title}`}>
                  {hitung(s)}
                </p>
              </div>
              <span
                className={`grid h-12 w-12 shrink-0 place-items-center rounded-full border ${c.iconWrap}`}
              >
                <Icon className="h-5 w-5" />
              </span>
            </div>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className={`flex flex-wrap items-center gap-3 rounded-3xl border p-5 ${c.card}`}>
        <div className="relative min-w-[240px] flex-1">
          <Search
            className={`pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 ${c.muted}`}
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama kegiatan, lokasi, atau penanggung jawab..."
            className={`${field} rounded-full py-2.5 pl-11 pr-4`}
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as StatusKegiatan | "Semua")}
          className={`${field} !w-auto rounded-full px-4 py-2.5`}
        >
          <option value="Semua">Semua status</option>
          {DAFTAR_STATUS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Daftar Kegiatan */}
      {filtered.length === 0 ? (
        <div className={`rounded-3xl border p-12 text-center ${c.card} ${c.muted}`}>
          Kegiatan tidak ditemukan.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((k) => (
            <div key={k.id} className={`flex flex-col rounded-3xl border p-6 ${c.card}`}>
              <div className="mb-3 flex items-start justify-between gap-3">
                <h3 className={`font-semibold ${c.title}`}>{k.nama}</h3>
                <span
                  className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${c.badge[k.status]}`}
                >
                  {k.status}
                </span>
              </div>
              <p className={`mb-4 line-clamp-3 text-sm ${c.text}`}>{k.deskripsi}</p>

              <ul className={`space-y-2 text-sm ${c.text}`}>
                <li className="flex items-center gap-2.5">
                  <CalendarDays className={`h-4 w-4 shrink-0 ${c.muted}`} />
                  {formatTanggal(k.tanggal)}
                </li>
                <li className="flex items-center gap-2.5">
                  <Clock className={`h-4 w-4 shrink-0 ${c.muted}`} />
                  {k.waktu} WIB
                </li>
                <li className="flex items-center gap-2.5">
                  <MapPin className={`h-4 w-4 shrink-0 ${c.muted}`} />
                  {k.lokasi}
                </li>
                <li className="flex items-center gap-2.5">
                  <UserRound className={`h-4 w-4 shrink-0 ${c.muted}`} />
                  PJ: {k.penanggungJawab}
                </li>
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}