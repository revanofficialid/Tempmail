"use client";

import { useEffect, useState } from "react";
import { Copy, RefreshCw, Plus, Mail, ShieldCheck, Clock3, Inbox, Zap, KeyRound, Menu } from "lucide-react";

type Message = { id: string; sender: string; subject: string; preview: string; received_at: string };

function makeAddress() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let name = "";
  for (let i = 0; i < 10; i++) name += chars[Math.floor(Math.random() * chars.length)];
  return `${name}@${process.env.NEXT_PUBLIC_EMAIL_DOMAIN || "mail.ryzantzy.biz.id"}`;
}

export default function Home() {
  const [address, setAddress] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("Buat alamat untuk mulai menerima pesan.");

  async function refreshInbox() {
    if (!address) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/inbox?address=${encodeURIComponent(address)}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Inbox belum tersedia");
      setMessages(data.messages || []);
      setNotice(data.messages?.length ? `${data.messages.length} pesan ditemukan` : "Belum ada pesan masuk.");
    } catch {
      setNotice("Inbox belum terhubung. Selesaikan konfigurasi database dan email inbound.");
    } finally { setLoading(false); }
  }

  function createAddress() {
    setAddress(makeAddress());
    setMessages([]);
    setNotice("Alamat dibuat. Konfigurasikan layanan inbound agar email dapat diterima.");
  }

  async function copyAddress() {
    if (!address) return;
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  useEffect(() => { if (address) refreshInbox(); }, [address]);

  return (
    <main className="min-h-screen px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="flex items-center justify-between border-b border-white/10 pb-5">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-400 text-slate-950"><Mail size={23}/></div>
            <div><div className="text-lg font-bold tracking-tight">Ryzan<span className="text-emerald-400">Mail</span></div><div className="text-xs text-slate-400">TEMPORARY EMAIL SERVICE</div></div>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-300 sm:flex"><span className="h-2 w-2 rounded-full bg-emerald-400"/> Service dashboard</div>
          <button className="rounded-xl border border-white/10 p-2 sm:hidden" aria-label="Menu"><Menu size={19}/></button>
        </header>

        <section className="grid gap-8 py-12 lg:grid-cols-[1.1fr_.9fr] lg:items-center lg:py-20">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-xs font-medium text-emerald-300"><Zap size={14}/> Fast · Private · Simple</div>
            <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-6xl">Email sementara,<br/><span className="text-emerald-400">tanpa ribet.</span></h1>
            <p className="mt-5 max-w-xl leading-7 text-slate-400">Buat alamat email sementara untuk mengurangi paparan alamat email utama. Jangan gunakan untuk akun penting atau pemulihan akun.</p>
            <div className="mt-8 flex flex-wrap gap-3 text-sm text-slate-400">
              <span className="flex items-center gap-2"><ShieldCheck size={16} className="text-emerald-400"/> Privasi</span>
              <span className="flex items-center gap-2"><Clock3 size={16} className="text-emerald-400"/> Masa berlaku terbatas</span>
              <span className="flex items-center gap-2"><Inbox size={16} className="text-emerald-400"/> Inbox praktis</span>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-2xl shadow-black/20 sm:p-7">
            <div className="mb-6 flex items-center justify-between"><div><div className="text-sm font-semibold">Alamat email kamu</div><div className="mt-1 text-xs text-slate-500">Gunakan alamat ini untuk menerima pesan</div></div><div className="rounded-xl bg-emerald-400/10 p-3 text-emerald-300"><Mail size={21}/></div></div>
            <div className="rounded-2xl border border-white/10 bg-[#080d18] p-4">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-[.18em] text-slate-500">Temporary address</div>
              <div className="break-all text-base font-semibold sm:text-lg">{address || "Klik tombol buat email baru"}</div>
              <button onClick={copyAddress} disabled={!address} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 py-3 text-sm font-semibold transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"><Copy size={16}/>{copied ? "Tersalin!" : "Salin alamat"}</button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button onClick={createAddress} className="flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-300"><Plus size={17}/> Buat email</button>
              <button onClick={refreshInbox} disabled={!address || loading} className="flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold transition hover:bg-white/5 disabled:opacity-40"><RefreshCw size={16} className={loading ? "animate-spin" : ""}/> Refresh</button>
            </div>
            <div className="mt-5 flex items-center justify-between text-xs text-slate-500"><span className="flex items-center gap-1.5"><Clock3 size={13}/> Masa berlaku: 60 menit (default)</span><span>Auto-refresh: manual</span></div>
          </div>
        </section>

        <section className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.035]">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-5 sm:px-7"><div><h2 className="font-semibold">Kotak masuk</h2><p className="mt-1 text-xs text-slate-500">Pesan yang diterima akan muncul di sini</p></div><div className="rounded-xl bg-white/5 p-2.5 text-slate-400"><Inbox size={20}/></div></div>
          {messages.length === 0 ? <div className="grid min-h-56 place-items-center px-5 text-center"><div><div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-slate-500"><Inbox size={23}/></div><div className="font-medium">Inbox masih kosong</div><p className="mt-2 max-w-sm text-sm text-slate-500">{notice}</p></div></div> :
            <div className="divide-y divide-white/10">{messages.map(m => <article key={m.id} className="px-5 py-4 sm:px-7"><div className="flex justify-between gap-4"><div className="font-semibold">{m.subject || "(Tanpa subjek)"}</div><time className="shrink-0 text-xs text-slate-500">{new Date(m.received_at).toLocaleString("id-ID")}</time></div><div className="mt-1 text-sm text-emerald-300">{m.sender}</div><p className="mt-2 text-sm text-slate-400">{m.preview}</p></article>)}</div>}
        </section>

        <footer className="flex flex-col justify-between gap-3 py-8 text-xs text-slate-600 sm:flex-row"><span>© {new Date().getFullYear()} RyzanMail. Temporary email service.</span><span className="flex items-center gap-2"><KeyRound size={13}/> Jangan gunakan untuk akun sensitif atau penting.</span></footer>
      </div>
    </main>
  );
}
