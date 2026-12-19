import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Sparkles,
  Users,
  Wallet,
  CalendarDays,
  UserCheck,
  Megaphone,
  Clock,
  MapPin,
  UserRound,
  type LucideIcon,
} from "lucide-react";
// NOTE: sesuaikan path import ini dengan lokasi file Anda
import { useTheme } from "../../contexts/ThemeContext";
import type { ApiError } from "../../services/api";
import { ringkasanDashboard, type DashboardSummary } from "../../services/dashboardApi";
import { useKegiatan, type KegiatanInput, type StatusKegiatan } from "../../data/kegiatan";

/**
 * Dashboard ADMIN: hanya memantau (ringkasan, jadwal, pengumuman).
 * Admin tidak menambah kegiatan; kegiatan dibuat oleh peran lain.
 */

/* ---------- Tipe & data contoh ---------- */

interface StatCard {
  label: string;
  value: string;
  sub: string;
  badge: string;
  icon: LucideIcon;
}

/** Filter jadwal terdekat: hanya kegiatan yang belum selesai */
type FilterAgenda = "Semua" | "Akan Datang" | "Berlangsung";
const FILTERS: FilterAgenda[] = ["Semua", "Akan Datang", "Berlangsung"];

/** Dipertahankan agar import lama tidak error; dashboard ini tidak lagi menambah kegiatan. */
export type NewActivity = KegiatanInput;

/* ---------- Helper ---------- */

const pad = (n: number) => String(n).padStart(2, "0");

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const formatKas = (n: number) => `Rp ${Math.round(n / 1000).toLocaleString("id-ID")}k`;

const formatRupiah = (n: number) =>
  n.toLocaleString("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

// "T00:00:00" supaya tanggal dibaca sebagai waktu lokal (bukan UTC)
const tileTanggal = (iso: string) => {
  const dt = new Date(`${iso}T00:00:00`);
  return {
    hari: String(dt.getDate()),
    bulan: dt.toLocaleDateString("id-ID", { month: "short" }),
  };
};

/* ---------- Token warna sesuai tema ---------- */

function getTokens(isDark: boolean) {
  return isDark
    ? {
        card: "border-white/10 bg-white/[0.04]",
        title: "text-white",
        text: "text-white/70",
        muted: "text-white/45",
        divider: "divide-white/10",
        iconWrap: "border-white/10 bg-white/[0.06] text-lime-300",
        badge: "bg-lime-300/15 text-lime-300",
        segment: "border-white/10 bg-white/[0.04]",
        segActive: "bg-lime-300 text-[#10150c]",
        segIdle: "text-white/60 hover:text-white",
        dateTile: "border-lime-300/20 bg-lime-300/10 text-lime-300",
        tag: "bg-white/[0.06] text-white/70",
        note: "border-white/10 bg-white/[0.03]",
        noteIcon: "bg-lime-300/15 text-lime-300",
        fieldError: "text-red-300",
      }
    : {
        card: "border-slate-200 bg-white shadow-sm",
        title: "text-slate-900",
        text: "text-slate-600",
        muted: "text-slate-400",
        divider: "divide-slate-100",
        iconWrap: "border-lime-200 bg-lime-50 text-lime-700",
        badge: "bg-lime-100 text-lime-800",
        segment: "border-slate-200 bg-slate-50",
        segActive: "bg-lime-400 text-[#10150c]",
        segIdle: "text-slate-500 hover:text-slate-800",
        dateTile: "border-lime-200 bg-lime-50 text-lime-700",
        tag: "bg-slate-100 text-slate-600",
        note: "border-slate-200 bg-slate-50",
        noteIcon: "bg-lime-100 text-lime-700",
        fieldError: "text-red-700",
      };
}

const tanggalPanjang = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

/* ---------- Dashboard ---------- */

interface DashboardAdminProps {
  /** Tidak dipakai lagi (admin tidak menambah kegiatan); dibiarkan agar pemanggil lama tidak error. */
  onActivityAdded?: (data: NewActivity) => void;
}

export default function DashboardAdmin(_props: DashboardAdminProps) {
  const [filter, setFilter] = useState<FilterAgenda>("Semua");

  // Ringkasan dari API (GET /dashboard): anggota aktif, saldo, kehadiran, pengumuman terbaru
  const [ringkasan, setRingkasan] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorApi, setErrorApi] = useState("");

  useEffect(() => {
    let batal = false;
    ringkasanDashboard()
      .then((res) => {
        if (!batal) setRingkasan(res.data);
      })
      .catch((e) => {
        if (!batal) setErrorApi((e as ApiError).message);
      })
      .finally(() => {
        if (!batal) setLoading(false);
      });
    return () => {
      batal = true;
    };
  }, []);

  // "..." saat memuat, "-" bila gagal
  const tampil = (nilai: string) => (loading ? "..." : errorApi || !ringkasan ? "-" : nilai);

  // Data kegiatan dari backend lewat kegiatan.ts (sama persis dengan halaman Kegiatan)
  const bulanIni = todayISO().slice(0, 7);
  const semuaKegiatan = useKegiatan();
  const belumSelesai = (s: StatusKegiatan) => s === "Akan Datang" || s === "Berlangsung";
  const agendaTerdekat = semuaKegiatan
    .filter((k) => belumSelesai(k.status))
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.waktu.localeCompare(b.waktu));
  const kegiatanBulanIni = semuaKegiatan.filter((k) => k.tanggal.startsWith(bulanIni));
  const mendatangBulanIni = kegiatanBulanIni.filter((k) => belumSelesai(k.status)).length;
  const selesaiBulanIni = kegiatanBulanIni.filter((k) => k.status === "Selesai").length;

  const { theme } = useTheme();
  const isDark = theme === "dark";
  const c = getTokens(isDark);

  const keuangan = ringkasan?.keuangan;
  const absensi = ringkasan?.absensi;
  const totalAbsensi = absensi ? absensi.HADIR + absensi.IZIN + absensi.SAKIT + absensi.ALPA : 0;

  const stats: StatCard[] = [
    {
      label: "Total Anggota Aktif",
      value: tampil(String(ringkasan?.anggotaAktif ?? 0)),
      sub: "Anggota berstatus aktif",
      badge: "Aktif",
      icon: Users,
    },
    {
      label: "Saldo Kas IRMA",
      value: tampil(keuangan ? formatKas(keuangan.saldo) : "-"),
      sub: keuangan
        ? `Total masuk: ${formatRupiah(keuangan.pemasukan)} · Keluar: ${formatRupiah(keuangan.pengeluaran)}`
        : "Data keuangan tidak tersedia",
      badge: keuangan ? (keuangan.saldo >= 0 ? "Surplus" : "Defisit") : "-",
      icon: Wallet,
    },
    {
      label: "Kegiatan Bulan Ini",
      value: `${kegiatanBulanIni.length} Program`,
      sub: `${mendatangBulanIni} Agenda mendatang`,
      badge: `${selesaiBulanIni} Selesai`,
      icon: CalendarDays,
    },
    {
      label: "Kehadiran Kegiatan",
      value: tampil(`${absensi?.persentaseKehadiran ?? 0}%`),
      sub: `${absensi?.HADIR ?? 0} hadir dari ${totalAbsensi} catatan absensi`,
      badge: `${(absensi?.IZIN ?? 0) + (absensi?.SAKIT ?? 0)} izin/sakit`,
      icon: UserCheck,
    },
  ];

  const filtered = agendaTerdekat.filter((k) => filter === "Semua" || k.status === filter);
  const pengumuman = ringkasan?.pengumumanTerbaru ?? [];

  const card = `rounded-3xl border p-6 ${c.card}`;

  return (
    <div className="space-y-5">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#1d2a16] via-[#121a0e] to-[#0c0f0b] px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute -right-20 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full border-[28px] border-lime-300/[0.06]" />
        <div className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full bg-lime-300/10 blur-3xl" />

        <span className="relative inline-flex items-center gap-2 rounded-full border border-lime-300/30 bg-lime-300/10 px-4 py-1.5 text-sm font-medium text-lime-300">
          <Sparkles className="h-4 w-4" />
          Assalamu'alaikum, Akhi & Ukhti
        </span>

        <h2 className="relative mt-4 max-w-3xl text-2xl font-semibold tracking-tight sm:text-4xl">
          Selamat Datang di Portal Pemuda Masjid Baitussalam
        </h2>
        <p className="relative mt-3 max-w-3xl text-base leading-relaxed text-white/70 sm:text-lg">
          "Barangsiapa memakmurkan masjid-masjid Allah, sesungguhnya mereka
          termasuk orang-orang yang mendapat petunjuk." Mari terus tingkatkan
          semangat ukhuwah dan ketaqwaan.
        </p>

        <div className="relative mt-7 flex flex-wrap gap-3">
          <Link
            to="/admin/kegiatan"
            className="inline-flex items-center gap-2 rounded-full bg-lime-300 px-6 py-3 text-sm font-semibold text-[#10150c] shadow-[0_0_24px_rgba(190,242,100,0.25)] transition-colors hover:bg-lime-200"
          >
            <CalendarDays className="h-4 w-4" />
            Lihat Kegiatan
          </Link>
          <Link
            to="/admin/pengumuman"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-6 py-3 text-sm font-semibold text-white transition-colors hover:border-lime-300/40 hover:text-lime-300"
          >
            <Megaphone className="h-4 w-4" />
            Kelola Pengumuman
          </Link>
        </div>
      </section>

      {errorApi && (
        <p role="alert" className={`rounded-2xl border px-4 py-3 text-sm ${c.card} ${c.fieldError}`}>
          Gagal memuat ringkasan dashboard: {errorApi}
        </p>
      )}

      {/* Kartu statistik */}
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, sub, badge, icon: Icon }) => (
          <div key={label} className={`${card} min-w-0`}>
            <div className="flex items-start justify-between gap-3">
              <p className={`text-sm font-medium ${c.text}`}>{label}</p>
              <span
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border ${c.iconWrap}`}
              >
                <Icon className="h-5 w-5" />
              </span>
            </div>

            <p
              className={`mt-4 whitespace-nowrap text-3xl font-semibold tracking-tight ${c.title}`}
            >
              {value}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${c.badge}`}
              >
                {badge}
              </span>
              <p className={`min-w-0 text-xs ${c.muted}`}>{sub}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Jadwal & Pengumuman */}
      <section className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className={card}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className={`text-lg font-semibold ${c.title}`}>
                Jadwal Kegiatan Terdekat
              </h3>
              <p className={`mt-0.5 text-sm ${c.muted}`}>
                Kegiatan yang akan datang dan sedang berlangsung
              </p>
            </div>
            <div className={`flex rounded-full border p-1 ${c.segment}`}>
              {FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                    filter === f ? c.segActive : c.segIdle
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <ul className={`mt-5 divide-y ${c.divider}`}>
            {filtered.map((k) => {
              const { hari, bulan } = tileTanggal(k.tanggal);
              return (
                <li key={k.id} className="flex items-center gap-4 py-4">
                  <div
                    className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border ${c.dateTile}`}
                  >
                    <span className="text-lg font-semibold leading-none">{hari}</span>
                    <span className="mt-0.5 text-[11px]">{bulan}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate font-medium ${c.title}`}>{k.nama}</p>
                    <p
                      className={`mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm ${c.muted}`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-4 w-4" /> {k.waktu.replace(":", ".")} WIB
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4" /> {k.lokasi}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <UserRound className="h-4 w-4" /> {k.penanggungJawab}
                      </span>
                    </p>
                  </div>
                  <span
                    className={`hidden shrink-0 rounded-full px-3 py-1 text-xs font-medium sm:inline-block ${c.tag}`}
                  >
                    {k.status}
                  </span>
                </li>
              );
            })}
            {filtered.length === 0 && (
              <li className={`py-8 text-center text-sm ${c.muted}`}>
                Belum ada agenda di kategori ini.
              </li>
            )}
          </ul>
        </div>

        <div className={card}>
          <div className="flex items-center gap-3">
            <span
              className={`grid h-10 w-10 place-items-center rounded-full ${c.noteIcon}`}
            >
              <Megaphone className="h-5 w-5" />
            </span>
            <h3 className={`text-lg font-semibold ${c.title}`}>
              Pengumuman & Info
            </h3>
          </div>

          <div className="mt-5 space-y-3">
            {pengumuman.map((n) => (
              <div key={n.id} className={`rounded-2xl border p-4 ${c.note}`}>
                <p className={`font-medium ${c.title}`}>{n.judul}</p>
                <p className={`mt-1 text-sm ${c.muted}`}>{tanggalPanjang(n.createdAt)}</p>
              </div>
            ))}
            {loading && <p className={`py-4 text-center text-sm ${c.muted}`}>Memuat data...</p>}
            {!loading && pengumuman.length === 0 && (
              <p className={`py-4 text-center text-sm ${c.muted}`}>
                {errorApi ? "Data tidak dapat dimuat." : "Belum ada pengumuman."}
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}