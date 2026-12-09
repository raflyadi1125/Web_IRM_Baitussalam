import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, CalendarDays, Clock, MapPin, ScanLine } from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext";
import { useKegiatan, type StatusKegiatan } from "../../data/kegiatan";

type Filter = "Semua" | "Akan Datang" | "Berlangsung" | "Selesai";
const filterOptions: Filter[] = ["Semua", "Akan Datang", "Berlangsung", "Selesai"];

const formatTanggal = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

export default function Kegiatan() {
  const data = useKegiatan();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("Semua");
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const hasil = useMemo(
    () =>
      data
        .filter(
          (k) =>
            (filter === "Semua" || k.status === filter) &&
            k.nama.toLowerCase().includes(search.toLowerCase())
        )
        // Yang sedang berlangsung dan akan datang di atas, yang sudah selesai di bawah
        .sort((a, b) => {
          const aktif = (s: StatusKegiatan) => (s === "Selesai" || s === "Dibatalkan" ? 1 : 0);
          return aktif(a.status) - aktif(b.status) || (aktif(a.status) ? b.tanggal.localeCompare(a.tanggal) : a.tanggal.localeCompare(b.tanggal));
        }),
    [data, search, filter]
  );

  const c = isDark
    ? {
        card: "border-white/10 bg-white/[0.04]",
        title: "text-white",
        text: "text-white/70",
        muted: "text-white/45",
        input:
          "border-white/10 bg-white/[0.04] text-white placeholder:text-white/40 focus:border-lime-300/50 focus:ring-lime-300/30",
        segment: "border-white/10 bg-white/[0.04]",
        segActive: "bg-lime-300 text-[#10150c]",
        segIdle: "text-white/60 hover:text-white",
        iconMuted: "text-lime-300",
        btnAbsen: "bg-lime-300 text-[#10150c] hover:bg-lime-200",
        status: {
          "Akan Datang": "bg-sky-300/15 text-sky-300",
          Berlangsung: "bg-lime-300/15 text-lime-300",
          Selesai: "bg-white/[0.08] text-white/50",
          Dibatalkan: "bg-red-400/15 text-red-300",
        } as Record<StatusKegiatan, string>,
      }
    : {
        card: "border-slate-200 bg-white shadow-sm",
        title: "text-slate-900",
        text: "text-slate-600",
        muted: "text-slate-400",
        input:
          "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-lime-500 focus:ring-lime-300/50",
        segment: "border-slate-200 bg-slate-50",
        segActive: "bg-lime-400 text-[#10150c]",
        segIdle: "text-slate-500 hover:text-slate-800",
        iconMuted: "text-lime-700",
        btnAbsen: "bg-lime-400 text-[#10150c] hover:bg-lime-300",
        status: {
          "Akan Datang": "bg-sky-100 text-sky-700",
          Berlangsung: "bg-lime-100 text-lime-800",
          Selesai: "bg-slate-100 text-slate-500",
          Dibatalkan: "bg-red-100 text-red-600",
        } as Record<StatusKegiatan, string>,
      };

  const card = `rounded-3xl border p-6 ${c.card}`;

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#1d2a16] via-[#121a0e] to-[#0c0f0b] px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute -right-20 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full border-[28px] border-lime-300/[0.06]" />
        <div className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full bg-lime-300/10 blur-3xl" />
        <h1 className="relative max-w-3xl text-2xl font-semibold tracking-tight sm:text-4xl">Kegiatan</h1>
        <p className="relative mt-3 max-w-3xl text-base leading-relaxed text-white/70 sm:text-lg">
          Jadwal kegiatan organisasi. Absen dibuka saat kegiatan berlangsung.
        </p>
      </section>

      <section className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className={`pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 ${c.muted}`} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kegiatan..."
            className={`w-full rounded-full border py-2.5 pl-11 pr-4 text-sm outline-none focus:ring-2 ${c.input}`}
          />
        </div>
        <div className={`flex flex-wrap rounded-full border p-1 ${c.segment}`}>
          {filterOptions.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setFilter(opt)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                filter === opt ? c.segActive : c.segIdle
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </section>

      {hasil.length === 0 ? (
        <p className={`py-10 text-center text-sm ${c.muted}`}>Tidak ada kegiatan ditemukan.</p>
      ) : (
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {hasil.map((k) => (
            <div key={k.id} className={`${card} flex flex-col`}>
              <div className="flex items-start justify-between gap-3">
                <h3 className={`text-lg font-semibold ${c.title}`}>{k.nama}</h3>
                <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${c.status[k.status]}`}>
                  {k.status}
                </span>
              </div>

              {k.deskripsi && <p className={`mt-2 flex-1 text-sm leading-relaxed ${c.text}`}>{k.deskripsi}</p>}

              <div className={`mt-4 space-y-1.5 text-sm ${c.muted}`}>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="inline-flex items-center gap-2">
                    <CalendarDays className={`h-4 w-4 shrink-0 ${c.iconMuted}`} />
                    {formatTanggal(k.tanggal)}
                  </span>
                  {k.waktu && (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-4 w-4" /> {k.waktu}
                      {k.waktuSelesai && ` – ${k.waktuSelesai}`} WIB
                    </span>
                  )}
                </p>
                <p className="flex items-center gap-2">
                  <MapPin className={`h-4 w-4 shrink-0 ${c.iconMuted}`} />
                  {k.lokasi}
                </p>
              </div>

              {k.status === "Berlangsung" && (
                <Link
                  to="/anggota/absen"
                  className={`mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-sm font-semibold transition-colors ${c.btnAbsen}`}
                >
                  <ScanLine className="h-4 w-4" /> Absen Sekarang
                </Link>
              )}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}