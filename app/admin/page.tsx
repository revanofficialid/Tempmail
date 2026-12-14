"use client";

import { useState } from "react";
import { BarChart3, LockKeyhole, RefreshCw, Mail, Inbox, Trash2, Clock3, Users, Download } from "lucide-react";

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
  const [token, setToken] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const today = localDate(new Date());
  const [from, setFrom] = useState(() => localDate(new Date(Date.now() - 6 * 86400000)));
  const [to, setTo] = useState(today);

  async function request(path: string) {
    const response = await fetch(path, { headers: { "x-admin-token": token.trim() }, cache: "no-store" });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || "Permintaan gagal.");
    }
    return response;
  }

  async function loadStats() {
    if (!token.trim()) { setError("Masukkan token admin."); return; }
    if (!from || !to || from > to) { setError("Rentang tanggal tidak valid."); return; }
    setLoading(true);
    setError("");
    try {
      const response = await request("/api/admin/stats?from=" + from + "&to=" + to);
      setStats(await response.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
      setStats(null);
    } finally {
      setLoading(false);
    }
  }

  async function exportCsv() {
    if (!token.trim() || !from || !to || from > to) { setError("Masukkan token dan rentang tanggal yang valid."); return; }
    setLoading(true);
    setError("");
    try {
      const response = await request("/api/admin/export?from=" + from + "&to=" + to);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "ryzanmail-report.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengunduh CSV.");
    } finally {
      setLoading(false);
    }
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
        <header className="mb-8 flex items-center gap-3 border-b border-white/10 pb-6">
          <div className="rounded-xl bg-emerald-400 p-3 text-slate-950"><BarChart3 size={22}/></div>
          <div><h1 className="text-2xl font-bold">RyzanMail Admin</h1><p className="text-sm text-slate-400">Statistik dan aktivitas layanan</p></div>
        </header>
        <section className="max-w-2xl rounded-2xl border border-white/10 bg-slate-900 p-5">
          <div className="mb-3 flex items-center gap-2 font-semibold"><LockKeyhole size={18} className="text-emerald-400"/> Autentikasi admin</div>
          <p className="mb-4 text-sm text-slate-400">Token admin hanya digunakan untuk permintaan sesi ini.</p>
          <input type="password" value={token} onChange={event => setToken(event.target.value)} placeholder="ADMIN_STATS_TOKEN" autoComplete="off" className="mb-4 w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 outline-none focus:border-emerald-400"/>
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
        <p className="mt-8 text-xs text-slate-500">Halaman ini tidak menampilkan isi email atau alamat pengguna.</p>
      </div>
    </main>
  );
}
