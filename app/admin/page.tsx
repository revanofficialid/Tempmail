"use client";

import { useEffect, useState } from "react";
import { BarChart3, LockKeyhole, RefreshCw, Mail, Inbox, Trash2, Clock3, Users, Download, LogOut } from "lucide-react";

type HealthCheck = { status: "online" | "warning" | "offline"; message: string; checkedAt: string };
type Health = { checks: Record<string, HealthCheck>; checkedAt: string };

type Stats = {
  mailboxes: number;
  storedMessages: number;
  expiredPending: number;
  deletedMessages: number;
  receivedInRange: number;
  daily: { date: string; received: number }[];
  range: { from: string; to: string };
};

function localDate(date: Date) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
}

export default function AdminPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [stats, setStats] = useState<Stats | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthError, setHealthError] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const today = localDate(new Date());
  const [from, setFrom] = useState(() => localDate(new Date(Date.now() - 6 * 86400000)));
  const [to, setTo] = useState(today);

  useEffect(() => {
    fetch("/api/admin/session", { cache: "no-store" })
      .then(response => response.json())
      .then(data => {
        const active = Boolean(data.authenticated);
        setAuthenticated(active);
        if (active) void loadHealth();
      })
      .catch(() => setAuthenticated(false))
      .finally(() => setChecking(false));
  }, []);

  async function loadHealth() {
    setHealthLoading(true); setHealthError("");
    try {
      const response = await fetch("/api/admin/health", { cache: "no-store", credentials: "same-origin" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Gagal memeriksa status layanan.");
      setHealth(data);
    } catch (err) {
      setHealthError(err instanceof Error ? err.message : "Pemeriksaan status gagal.");
    } finally { setHealthLoading(false); }
  }

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }), cache: "no-store"
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Login gagal.");
      setAuthenticated(true); setPassword(""); setUsername("");
      void loadHealth();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login gagal.");
    } finally { setLoading(false); }
  }

  async function logout() {
    await fetch("/api/admin/login", { method: "DELETE" });
    setAuthenticated(false); setStats(null); setHealth(null); setPassword(""); setUsername(""); setError("");
  }

  async function request(path: string) {
    const response = await fetch(path, { cache: "no-store", credentials: "same-origin" });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) { setAuthenticated(false); setStats(null); }
      throw new Error(data.error || "Permintaan gagal.");
    }
    return response;
  }

  async function loadStats() {
    if (!from || !to || from > to) { setError("Rentang tanggal tidak valid."); return; }
    setLoading(true); setError("");
    try {
      const response = await request("/api/admin/stats?from=" + from + "&to=" + to);
      setStats(await response.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan."); setStats(null);
    } finally { setLoading(false); }
  }

  async function exportCsv() {
    if (!from || !to || from > to) { setError("Rentang tanggal tidak valid."); return; }
    setLoading(true); setError("");
    try {
      const response = await request("/api/admin/export?from=" + from + "&to=" + to);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = "ryzanmail-report.csv"; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal mengunduh CSV."); }
    finally { setLoading(false); }
  }

  const cards = stats ? [
    { label: "Mailbox terdaftar", value: stats.mailboxes, icon: Users },
    { label: "Email tersimpan", value: stats.storedMessages, icon: Inbox },
    { label: "Kedaluwarsa menunggu cleanup", value: stats.expiredPending, icon: Clock3 },
    { label: "Email dihapus (rentang tanggal)", value: stats.deletedMessages, icon: Trash2 },
    { label: "Email diterima (rentang tanggal)", value: stats.receivedInRange, icon: Mail }
  ] : [];

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-white sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 flex items-center justify-between gap-3 border-b border-white/10 pb-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-400 p-3 text-slate-950"><BarChart3 size={22}/></div>
            <div><h1 className="text-2xl font-bold">RyzanMail Admin</h1><p className="text-sm text-slate-400">Statistik dan aktivitas layanan</p></div>
          </div>
          {authenticated && <button onClick={logout} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-sm"><LogOut size={16}/>Keluar</button>}
        </header>

        {checking ? <p className="text-sm text-slate-400">Memeriksa sesi admin...</p> : !authenticated ? (
          <form onSubmit={login} className="max-w-md rounded-2xl border border-white/10 bg-slate-900 p-5">
            <div className="mb-3 flex items-center gap-2 font-semibold"><LockKeyhole size={18} className="text-emerald-400"/> Login admin</div>
            <label className="mb-3 block text-sm text-slate-400">Username
              <input required value={username} onChange={event => setUsername(event.target.value)} autoComplete="username" className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-400"/>
            </label>
            <label className="mb-4 block text-sm text-slate-400">Password
              <input required type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-400"/>
            </label>
            <button disabled={loading} className="w-full rounded-xl bg-emerald-400 px-5 py-3 font-semibold text-slate-950 disabled:opacity-60">{loading ? "Memproses..." : "Login"}</button>
            {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
          </form>
        ) : <>
          <section className="max-w-2xl rounded-2xl border border-white/10 bg-slate-900 p-5">
            <div className="mb-3 flex items-center gap-2 font-semibold"><LockKeyhole size={18} className="text-emerald-400"/> Filter laporan</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm text-slate-400">Dari tanggal<input type="date" value={from} max={to || today} onChange={event => setFrom(event.target.value)} className="mt-1 block w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-white"/></label>
              <label className="text-sm text-slate-400">Sampai tanggal<input type="date" value={to} min={from} max={today} onChange={event => setTo(event.target.value)} className="mt-1 block w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-white"/></label>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <button onClick={loadStats} disabled={loading} className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 font-semibold text-slate-950 disabled:opacity-60"><RefreshCw size={17} className={loading ? "animate-spin" : ""}/>Tampilkan</button>
              <button onClick={exportCsv} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-3 font-semibold disabled:opacity-60"><Download size={17}/>Export CSV</button>
            </div>
            {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
          </section>
          <section className="mt-6 rounded-2xl border border-white/10 bg-slate-900 p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="font-semibold">Status sistem</h2><p className="mt-1 text-xs text-slate-400">Pemeriksaan koneksi layanan dan konfigurasi.</p></div>
              <button onClick={loadHealth} disabled={healthLoading} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm disabled:opacity-60"><RefreshCw size={15} className={healthLoading ? "animate-spin" : ""}/>{healthLoading ? "Memeriksa..." : "Periksa ulang"}</button>
            </div>
            {healthError && <p role="alert" className="mb-3 text-sm text-rose-300">{healthError}</p>}
            {!health && !healthLoading && !healthError && <p className="text-sm text-slate-400">Belum ada hasil pemeriksaan.</p>}
            {health && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ["Website", health.checks.website],
                ["Supabase", health.checks.supabase],
                ["Resend API", health.checks.resend],
                ["Inbound webhook", health.checks.webhook],
                ["Cleanup otomatis", health.checks.cleanup]
              ].map(([name, check]) => {
                const item = check as HealthCheck;
                const color = item.status === "online" ? "text-emerald-300" : item.status === "warning" ? "text-amber-300" : "text-rose-300";
                const label = item.status === "online" ? "Normal" : item.status === "warning" ? "Perlu dicek" : "Bermasalah";
                return <article key={name as string} className="rounded-xl border border-white/10 bg-slate-950/70 p-4">
                  <div className="flex items-center justify-between gap-2"><span className="font-medium">{name as string}</span><span className={`text-xs font-semibold ${color}`}>{label}</span></div>
                  <p className="mt-2 text-xs leading-5 text-slate-400">{item.message}</p>
                </article>;
              })}
            </div>}
            {health && <p className="mt-3 text-xs text-slate-500">Terakhir diperiksa: {new Date(health.checkedAt).toLocaleString("id-ID")}. Webhook dan jadwal cron diperiksa dari kelengkapan konfigurasi, bukan pengujian pengiriman/jadwal secara langsung.</p>}
          </section>
          {stats && <>
            <div className="mb-5 mt-8 flex items-center justify-between"><h2 className="text-lg font-semibold">Ringkasan statistik</h2><span className="text-xs text-slate-400">{stats.range.from} — {stats.range.to}</span></div>
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {cards.map(card => { const Icon = card.icon; return <article key={card.label} className="rounded-2xl border border-white/10 bg-slate-900 p-5"><div className="mb-4 flex items-center justify-between text-sm text-slate-400"><span>{card.label}</span><Icon size={19} className="text-emerald-400"/></div><div className="text-3xl font-bold tabular-nums">{card.value.toLocaleString("id-ID")}</div></article>; })}
            </section>
            <section className="mt-6 rounded-2xl border border-white/10 bg-slate-900 p-5">
              <h2 className="mb-5 font-semibold">Email diterima per hari</h2>
              <div className="space-y-3">{stats.daily.map(day => { const max = Math.max(1, ...stats.daily.map(item => item.received)); return <div key={day.date} className="grid grid-cols-[92px_1fr_36px] items-center gap-3 text-sm"><span className="text-slate-400">{new Date(day.date + "T00:00:00").toLocaleDateString("id-ID", { day: "2-digit", month: "short" })}</span><div className="h-3 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-emerald-400" style={{ width: (day.received / max * 100) + "%" }}/></div><span className="text-right tabular-nums">{day.received}</span></div>; })}</div>
            </section>
          </>}
        </>}
        <p className="mt-8 text-xs text-slate-500">Halaman ini tidak menampilkan isi email atau alamat pengguna. Sesi admin berakhir otomatis setelah 8 jam.</p>
      </div>
    </main>
  );
}
