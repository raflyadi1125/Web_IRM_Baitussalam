import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, CalendarCheck, Megaphone, Wallet, MapPin, type LucideIcon } from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext";
import { useKegiatan } from "../../data/kegiatan";
import { usePengumuman } from "../../data/pengumuman";
import { request, keDaftar } from "../../data/absensi";
import { iuranSaya, type IuranApi } from "../../services/keuanganApi";

const formatTanggal = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

// Hanya untuk tampilan kotak tanggal
const bagianTanggal = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  return {
    hari: d.toLocaleDateString("id-ID", { day: "numeric" }),
    bulan: d.toLocaleDateString("id-ID", { month: "short" }),
  };
};

const TUJUH_HARI = 7 * 24 * 3600 * 1000;

export default function Dashboard() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const kegiatan = useKegiatan();
  const pengumuman = usePengumuman();
  const [hadir, setHadir] = useState<number | null>(null);
  const [iuran, setIuran] = useState<IuranApi[] | null>(null);

  useEffect(() => {
    // Riwayat absensi milik anggota yang sedang login
    request<unknown>("/absensi/me")
      .then((r) => setHadir(keDaftar<{ status: string }>(r).filter((a) => a.status === "HADIR").length))
      .catch(() => setHadir(null));
    iuranSaya()
      .then((r) => setIuran(r.data))
      .catch(() => setIuran(null));
  }, []);

  const mendatang = useMemo(
    () =>
      kegiatan
        .filter((k) => k.status === "Akan Datang" || k.status === "Berlangsung")
        .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.waktu.localeCompare(b.waktu)),
    [kegiatan]
  );

  const terbaru = useMemo(
    () =>
      [...pengumuman]
        .sort((a, b) => Number(b.penting) - Number(a.penting) || b.tanggal.localeCompare(a.tanggal))
        .slice(0, 3),
    [pengumuman]
  );

  const pengumumanBaru = pengumuman.filter(
    (p) => Date.now() - new Date(`${p.tanggal}T00:00:00`).getTime() <= TUJUH_HARI
  ).length;

  const belumBayar = iuran?.filter((i) => i.status === "BELUM_BAYAR").length ?? 0;
  const statusIuran = iuran === null ? "-" : belumBayar === 0 ? "Lunas" : `${belumBayar} bulan belum bayar`;

  const stats: { label: string; value: string | number; icon: LucideIcon; to?: string }[] = [
    { label: "Kegiatan Diikuti", value: hadir ?? "-", icon: CalendarCheck },
    { label: "Kegiatan Mendatang", value: mendatang.length, icon: CalendarDays, to: "/anggota/kegiatan" },
    { label: "Pengumuman Baru", value: pengumumanBaru, icon: Megaphone, to: "/anggota/pengumuman" },
    { label: "Status Iuran", value: statusIuran, icon: Wallet, to: "/anggota/kas" },
  ];

  const c = isDark
    ? {
        card: "border-white/10 bg-white/[0.04]",
        title: "text-white",
        text: "text-white/70",
        muted: "text-white/45",
        divider: "divide-white/10",
        iconWrap: "border-white/10 bg-white/[0.06] text-lime-300",
        dateTile: "border-lime-300/20 bg-lime-300/10 text-lime-300",
        note: "border-white/10 bg-white/[0.03]",
        noteIcon: "bg-lime-300/15 text-lime-300",
        live: "bg-lime-300/15 text-lime-300",
        penting: "bg-rose-400/15 text-rose-300",
        link: "text-lime-300",
      }
    : {
        card: "border-slate-200 bg-white shadow-sm",
        title: "text-slate-900",
        text: "text-slate-600",
        muted: "text-slate-400",
        divider: "divide-slate-100",
        iconWrap: "border-lime-200 bg-lime-50 text-lime-700",
        dateTile: "border-lime-200 bg-lime-50 text-lime-700",
        note: "border-slate-200 bg-slate-50",
        noteIcon: "bg-lime-100 text-lime-700",
        live: "bg-lime-100 text-lime-800",
        penting: "bg-red-100 text-red-700",
        link: "text-lime-700",
      };

  const card = `rounded-3xl border p-6 ${c.card}`;

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#1d2a16] via-[#121a0e] to-[#0c0f0b] px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute -right-20 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full border-[28px] border-lime-300/[0.06]" />
        <div className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full bg-lime-300/10 blur-3xl" />
        <h1 className="relative max-w-3xl text-2xl font-semibold tracking-tight sm:text-4xl">Dashboard Anggota</h1>
        <p className="relative mt-3 max-w-3xl text-base leading-relaxed text-white/70 sm:text-lg">
          Selamat datang kembali! Berikut ringkasan aktivitas Anda.
        </p>
      </section>

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, to }) => {
          const isi = (
            <>
              <div className="flex items-start justify-between gap-3">
                <p className={`text-sm font-medium ${c.text}`}>{label}</p>
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border ${c.iconWrap}`}>
                  <Icon className="h-5 w-5" />
                </span>
              </div>
              <p className={`mt-4 truncate text-2xl font-semibold tracking-tight ${c.title}`} title={String(value)}>
                {value}
              </p>
            </>
          );
          return to ? (
            <Link key={label} to={to} className={`${card} block min-w-0 transition-colors hover:border-lime-400/60`}>
              {isi}
            </Link>
          ) : (
            <div key={label} className={`${card} min-w-0`}>
              {isi}
            </div>
          );
        })}
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className={card}>
          <div className="flex items-center justify-between gap-3">
            <h2 className={`text-lg font-semibold ${c.title}`}>Kegiatan Mendatang</h2>
            <Link to="/anggota/kegiatan" className={`text-sm font-semibold ${c.link}`}>
              Lihat semua
            </Link>
          </div>

          {mendatang.length === 0 ? (
            <p className={`mt-5 text-sm ${c.muted}`}>Belum ada kegiatan mendatang.</p>
          ) : (
            <ul className={`mt-5 divide-y ${c.divider}`}>
              {mendatang.slice(0, 4).map((k) => {
                const t = bagianTanggal(k.tanggal);
                return (
                  <li key={k.id} className="flex items-center gap-4 py-4">
                    <div
                      className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border ${c.dateTile}`}
                    >
                      <span className="text-lg font-semibold leading-none">{t.hari}</span>
                      <span className="mt-0.5 text-[11px]">{t.bulan}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate font-medium ${c.title}`}>
                        {k.nama}
                        {k.status === "Berlangsung" && (
                          <span className={`ml-2 rounded-full px-2.5 py-0.5 text-xs font-semibold ${c.live}`}>
                            Berlangsung
                          </span>
                        )}
                      </p>
                      <p className={`mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm ${c.muted}`}>
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="h-4 w-4" /> {formatTanggal(k.tanggal)}
                          {k.waktu && ` • ${k.waktu}`}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-4 w-4" /> {k.lokasi}
                        </span>
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className={card}>
          <div className="flex items-center gap-3">
            <span className={`grid h-10 w-10 place-items-center rounded-full ${c.noteIcon}`}>
              <Megaphone className="h-5 w-5" />
            </span>
            <h2 className={`text-lg font-semibold ${c.title}`}>Pengumuman Terbaru</h2>
          </div>

          {terbaru.length === 0 ? (
            <p className={`mt-5 text-sm ${c.muted}`}>Belum ada pengumuman.</p>
          ) : (
            <div className="mt-5 space-y-3">
              {terbaru.map((p) => (
                <div key={p.id} className={`rounded-2xl border p-4 ${c.note}`}>
                  <p className={`font-medium ${c.title}`}>
                    {p.judul}
                    {p.penting && (
                      <span className={`ml-2 rounded-full px-2.5 py-0.5 text-xs font-semibold ${c.penting}`}>
                        Penting
                      </span>
                    )}
                  </p>
                  <p className={`mt-0.5 text-xs ${c.muted}`}>{formatTanggal(p.tanggal)}</p>
                  <p className={`mt-2 line-clamp-2 text-sm ${c.text}`}>{p.isi}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}