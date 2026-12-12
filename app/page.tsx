"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, RefreshCw, Plus, Mail, ShieldCheck, Clock3, Inbox, Zap, KeyRound, Menu, X, ArrowLeft, ExternalLink, Trash2, Search } from "lucide-react";

type Message = { id: string; sender: string; subject: string; preview: string; received_at: string; expires_at: string };
type MessageDetail = Message & { body_text: string | null; body_html?: string | null };

function makeAddress() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let name = "";
  for (let i = 0; i < 10; i++) name += chars[Math.floor(Math.random() * chars.length)];
  return `${name}@${process.env.NEXT_PUBLIC_EMAIL_DOMAIN || "mail.ryzantzy.biz.id"}`;
}

export default function Home() {
  const [address, setAddress] = useState("");
  const [addressHistory, setAddressHistory] = useState<string[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("Buat alamat untuk mulai menerima pesan.");
  const [selectedMessage, setSelectedMessage] = useState<MessageDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [now, setNow] = useState(Date.now());
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [clearingInbox, setClearingInbox] = useState(false);
  const [copiedContent, setCopiedContent] = useState(false);
  const [showHtmlSource, setShowHtmlSource] = useState(false);
  const [showHtmlPreview, setShowHtmlPreview] = useState(false);
  const [ttlMinutes, setTtlMinutes] = useState(60);
  const [creatingAddress, setCreatingAddress] = useState(false);

  const refreshInbox = useCallback(async () => {
    if (!address) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/inbox?address=${encodeURIComponent(address)}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Inbox belum tersedia");
      setMessages(data.messages || []);
      setNotice(data.messages?.length ? `${data.messages.length} pesan ditemukan` : "Belum ada pesan masuk.");
    } catch {
      setNotice("Inbox belum terhubung. Periksa konfigurasi database dan email inbound.");
    } finally {
      setLoading(false);
    }
  }, [address]);

  useEffect(() => {
    try {
      const savedTtl = Number(localStorage.getItem("ryzanmail_ttl"));
      if ([5, 10, 15, 30, 60, 120, 360, 720, 1440].includes(savedTtl)) setTtlMinutes(savedTtl);
    } catch { /* Keep default duration when storage is unavailable. */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem("ryzanmail_ttl", String(ttlMinutes)); } catch { /* Storage may be unavailable. */ }
  }, [ttlMinutes]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("ryzanmail_addresses") || "[]");
      if (Array.isArray(saved)) {
        const valid = saved.filter((v): v is string => typeof v === "string" && /^[^@\s]+@mail\.ryzantzy\.biz\.id$/.test(v)).slice(0, 10);
        setAddressHistory(valid);
        if (valid.length) setAddress(valid[0]);
      }
    } catch { /* Ignore invalid local history. */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem("ryzanmail_addresses", JSON.stringify(addressHistory)); } catch { /* Storage may be unavailable. */ }
  }, [addressHistory]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!address) return;
    refreshInbox();
    if (!autoRefresh) return;
    const timer = window.setInterval(refreshInbox, 10000);
    return () => window.clearInterval(timer);
  }, [address, autoRefresh, refreshInbox]);

  async function createAddress() {
    if (creatingAddress) return;
    setCreatingAddress(true);
    const next = makeAddress();
    try {
      const res = await fetch("/api/mailbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: next, ttlMinutes })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membuat alamat email.");
      setAddress(next);
      setAddressHistory(current => [next, ...current.filter(item => item !== next)].slice(0, 10));
      setMessages([]);
      setSelectedMessage(null);
      setNotice(`Alamat dibuat. Email baru akan kedaluwarsa dalam ${ttlMinutes} menit.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Gagal membuat alamat email.");
    } finally {
      setCreatingAddress(false);
    }
  }

  async function copyAddress() {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setNotice("Clipboard tidak tersedia di browser ini.");
    }
  }

  async function openMessage(message: Message) {
    setDetailLoading(true);
    setShowHtmlSource(false);
    setShowHtmlPreview(false);
    setSelectedMessage({ ...message, body_text: null });
    try {
      const res = await fetch(`/api/message/${message.id}?address=${encodeURIComponent(address)}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membuka pesan");
      setSelectedMessage(data.message);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Gagal membuka pesan.");
      setSelectedMessage(null);
    } finally {
      setDetailLoading(false);
    }
  }

  async function deleteMessage(message: Message) {
    if (!window.confirm("Hapus email ini secara permanen?")) return;
    setDeletingId(message.id);
    try {
      const res = await fetch(`/api/message/${message.id}?address=${encodeURIComponent(address)}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghapus email.");
      setMessages(current => current.filter(item => item.id !== message.id));
      if (selectedMessage?.id === message.id) setSelectedMessage(null);
      setNotice("Email berhasil dihapus.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Gagal menghapus email.");
    } finally {
      setDeletingId(null);
    }
  }

  function downloadMessageText() {
    if (!selectedMessage) return;
    const content = [
      `Subjek: ${selectedMessage.subject || "(Tanpa subjek)"}` ,
      `Pengirim: ${selectedMessage.sender}` ,
      `Diterima: ${new Date(selectedMessage.received_at).toLocaleString("id-ID")}` ,
      "",
      selectedMessage.body_text || selectedMessage.preview || "Email ini tidak memiliki isi teks yang dapat ditampilkan."
    ].join("\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = (selectedMessage.subject || "email").replace(/[^a-z0-9-_]+/gi, "_").slice(0, 50) || "email";
    link.href = url;
    link.download = `${safeName}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
  async function copyMessageContent() {
    if (!selectedMessage) return;
    const content = [
      `Subjek: ${selectedMessage.subject || "(Tanpa subjek)"}` ,
      `Pengirim: ${selectedMessage.sender}` ,
      "",
      selectedMessage.body_text || selectedMessage.preview || ""
    ].join("\n");
    try {
      await navigator.clipboard.writeText(content);
      setCopiedContent(true);
      window.setTimeout(() => setCopiedContent(false), 1800);
    } catch {
      setNotice("Clipboard tidak tersedia di browser ini.");
    }
  }
  async function clearInbox() {
    if (!address || messages.length === 0) return;
    if (!window.confirm(`Hapus semua ${messages.length} email dari alamat ini? Tindakan ini tidak bisa dibatalkan.`)) return;
    setClearingInbox(true);
    try {
      const res = await fetch(`/api/inbox?address=${encodeURIComponent(address)}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghapus semua email.");
      setMessages([]);
      setSelectedMessage(null);
      setNotice(`${data.deleted ?? 0} email berhasil dihapus.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Gagal menghapus semua email.");
    } finally {
      setClearingInbox(false);
    }
  }
  const expiringSoonCount = messages.filter(message => {
    const expiry = new Date(message.expires_at).getTime();
    return expiry > now && expiry - now <= 10 * 60 * 1000;
  }).length;
  const latestMessageAt = messages.length
    ? messages.reduce((latest, item) => new Date(item.received_at).getTime() > new Date(latest).getTime() ? item.received_at : latest, messages[0].received_at)
    : null;
  const visibleMessages = messages.filter(message =>
    [message.sender, message.subject, message.preview].some(value =>
      (value || "").toLowerCase().includes(searchQuery.trim().toLowerCase())
    )
  );
  const sortedMessages = [...visibleMessages].sort((a, b) => {
    const difference = new Date(a.received_at).getTime() - new Date(b.received_at).getTime();
    return sortOrder === "newest" ? -difference : difference;
  });

  function timeLeft(expiresAt: string) {
    const seconds = Math.max(0, Math.floor((new Date(expiresAt).getTime() - now) / 1000));
    if (seconds <= 0) return "Kedaluwarsa";
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return minutes > 0 ? `${minutes}m ${remainingSeconds}s tersisa` : `${remainingSeconds}s tersisa`;
  }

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
            {addressHistory.length > 1 && <div className="mt-3">
              <label htmlFor="saved-addresses" className="mb-2 block text-xs text-slate-500">Alamat tersimpan di perangkat ini</label>
              <select id="saved-addresses" value={address} onChange={e => { setAddress(e.target.value); setMessages([]); setSelectedMessage(null); }} className="w-full rounded-xl border border-white/10 bg-[#080d18] px-3 py-3 text-sm text-slate-200">
                {addressHistory.map(item => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>}
            <div className="mt-4">
              <label htmlFor="mailbox-ttl" className="mb-2 block text-xs font-medium text-slate-400">Masa berlaku email baru</label>
              <select id="mailbox-ttl" value={ttlMinutes} onChange={e => setTtlMinutes(Number(e.target.value))} className="w-full rounded-xl border border-white/10 bg-[#080d18] px-3 py-3 text-sm text-slate-200">
                <option value={5}>5 menit</option>
                <option value={10}>10 menit</option>
                <option value={15}>15 menit</option>
                <option value={30}>30 menit</option>
                <option value={60}>1 jam</option>
                <option value={120}>2 jam</option>
                <option value={360}>6 jam</option>
                <option value={720}>12 jam</option>
                <option value={1440}>24 jam</option>
              </select>
              <p className="mt-2 text-[11px] leading-5 text-slate-500">Pengaturan diterapkan saat membuat alamat baru. Alamat yang sudah dibuat tidak berubah.</p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button onClick={createAddress} disabled={creatingAddress} className="flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-300 disabled:opacity-50"><Plus size={17}/>{creatingAddress ? "Membuat..." : "Buat email"}</button>
              <button onClick={refreshInbox} disabled={!address || loading} className="flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold transition hover:bg-white/5 disabled:opacity-40"><RefreshCw size={16} className={loading ? "animate-spin" : ""}/> Refresh</button>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1.5"><Clock3 size={13}/> Durasi pilihan: {ttlMinutes >= 60 ? `${ttlMinutes / 60} jam` : `${ttlMinutes} menit`}</span>
              <button onClick={() => setAutoRefresh(v => !v)} className="rounded-full border border-white/10 px-3 py-1.5 text-slate-300">{autoRefresh ? "Auto-refresh ON · 10 dtk" : "Auto-refresh OFF"}</button>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.035]">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-5 sm:px-7">
            <div><h2 className="font-semibold">Kotak masuk</h2><p className="mt-1 text-xs text-slate-500">Pesan baru dicek otomatis setiap 10 detik</p></div>
            <div className="flex items-center gap-2"><div className="rounded-xl bg-white/5 p-2.5 text-slate-400"><Inbox size={20}/></div>{messages.length > 0 && <button onClick={clearInbox} disabled={clearingInbox} className="flex items-center gap-2 rounded-xl border border-red-400/20 px-3 py-2.5 text-xs font-medium text-red-300 transition hover:bg-red-400/10 disabled:opacity-50"><Trash2 size={14}/>{clearingInbox ? "Menghapus..." : "Hapus semua"}</button>}</div>
          </div>
          {messages.length > 0 && <div className="border-b border-white/10 px-5 py-4 sm:px-7"><label className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#080d18] px-3 py-2.5"><Search size={17} className="shrink-0 text-slate-500"/><input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Cari pengirim, subjek, atau isi email..." className="min-w-0 flex-1 bg-transparent text-sm text-slate-200 outline-none placeholder:text-slate-600"/></label><select aria-label="Urutkan email" value={sortOrder} onChange={e => setSortOrder(e.target.value as "newest" | "oldest")} className="rounded-xl border border-white/10 bg-[#080d18] px-3 py-2.5 text-xs text-slate-300"><option value="newest">Terbaru</option><option value="oldest">Terlama</option></select></div>}
          {messages.length > 0 && <div className="grid grid-cols-2 gap-3 border-b border-white/10 px-5 py-4 sm:grid-cols-3 sm:px-7"><div className="rounded-xl bg-white/[0.035] p-3"><div className="text-xs text-slate-500">Total email aktif</div><div className="mt-1 text-xl font-bold text-slate-100">{messages.length}</div></div><div className="rounded-xl bg-white/[0.035] p-3"><div className="text-xs text-slate-500">Segera kedaluwarsa</div><div className="mt-1 text-xl font-bold text-amber-300">{expiringSoonCount}</div></div><div className="col-span-2 rounded-xl bg-white/[0.035] p-3 sm:col-span-1"><div className="text-xs text-slate-500">Email terbaru</div><div className="mt-1 text-sm font-semibold text-slate-200">{latestMessageAt ? new Date(latestMessageAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "—"}</div></div></div>}

          {messages.length === 0 ? <div className="grid min-h-56 place-items-center px-5 text-center"><div><div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-slate-500"><Inbox size={23}/></div><div className="font-medium">Inbox masih kosong</div><p className="mt-2 max-w-sm text-sm text-slate-500">{notice}</p></div></div> :
            <div className="divide-y divide-white/10">{sortedMessages.length === 0 ? <div className="px-5 py-10 text-center text-sm text-slate-500">Tidak ada email yang cocok dengan pencarian.</div> : sortedMessages.map(m => <div key={m.id} className="flex items-start gap-3 px-5 py-4 transition hover:bg-white/[0.025] sm:px-7"><button onClick={() => openMessage(m)} className="min-w-0 flex-1 text-left"><div className="flex flex-wrap justify-between gap-2"><div className="font-semibold">{m.subject || "(Tanpa subjek)"}</div><time className="text-xs text-slate-500">{new Date(m.received_at).toLocaleString("id-ID")}</time></div><div className="mt-1 break-all text-sm text-emerald-300">{m.sender}</div><p className="mt-2 line-clamp-2 text-sm text-slate-400">{m.preview}</p><span className="mt-2 inline-flex items-center gap-1 text-xs text-emerald-300">Buka pesan <ExternalLink size={12}/></span><span className="ml-3 inline-flex items-center gap-1 text-xs text-amber-300"><Clock3 size={12}/>{timeLeft(m.expires_at)}</span></button><button onClick={() => deleteMessage(m)} disabled={deletingId === m.id} aria-label="Hapus email" title="Hapus email" className="shrink-0 rounded-xl border border-red-400/20 p-2.5 text-red-300 transition hover:bg-red-400/10 disabled:opacity-50"><Trash2 size={16}/></button></div>)}</div>}
        </section>

        {selectedMessage && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-5" onClick={() => setSelectedMessage(null)}>
          <section role="dialog" aria-modal="true" aria-label="Detail email" onClick={e => e.stopPropagation()} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-white/10 bg-[#0c1422] p-5 shadow-2xl sm:rounded-3xl sm:p-7">
            <div className="mb-5 flex items-center justify-between"><button onClick={() => setSelectedMessage(null)} className="flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={17}/> Kembali</button><button onClick={() => setSelectedMessage(null)} aria-label="Tutup" className="rounded-xl border border-white/10 p-2"><X size={17}/></button></div>
            {detailLoading ? <div className="py-16 text-center text-slate-400">Memuat isi email...</div> : <>
              <h2 className="break-words text-xl font-bold">{selectedMessage.subject || "(Tanpa subjek)"}</h2>
              <div className="mt-4 rounded-2xl bg-white/[0.04] p-4 text-sm"><div className="text-xs text-slate-500">DARI</div><div className="mt-1 break-all text-emerald-300">{selectedMessage.sender}</div><div className="mt-3 text-xs text-slate-500">DITERIMA</div><div className="mt-1">{new Date(selectedMessage.received_at).toLocaleString("id-ID")}</div></div>
              <button onClick={copyMessageContent} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/5"><Copy size={16}/>{copiedContent ? "Isi email tersalin!" : "Salin isi email"}</button>
              <button onClick={downloadMessageText} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/5"><ExternalLink size={16}/> Unduh isi email (.txt)</button>
              <div className="mt-5 flex items-center justify-between gap-3"><div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Isi email</div>{selectedMessage.body_html && <div className="flex flex-wrap gap-2"><button onClick={() => { setShowHtmlSource(value => !value); setShowHtmlPreview(false); }} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5">{showHtmlSource ? "Lihat teks" : "Sumber HTML"}</button><button onClick={() => { setShowHtmlPreview(value => !value); setShowHtmlSource(false); }} className="rounded-lg border border-emerald-400/20 px-3 py-2 text-xs text-emerald-300 hover:bg-emerald-400/10">{showHtmlPreview ? "Tutup preview" : "Preview HTML"}</button></div>}</div>
              {showHtmlPreview && selectedMessage.body_html ? <div className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-white"><iframe title="Pratinjau HTML email" sandbox="" referrerPolicy="no-referrer" className="h-[55vh] min-h-72 w-full bg-white" srcDoc={`<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; form-action 'none'; base-uri 'none'"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font-family:Arial,sans-serif;color:#111;background:#fff;margin:16px;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style></head><body>${selectedMessage.body_html}</body></html>`} /></div> : showHtmlSource && selectedMessage.body_html ? <pre className="mt-3 max-h-[50vh] overflow-auto whitespace-pre-wrap break-all rounded-xl border border-white/10 bg-black/30 p-4 text-xs leading-6 text-slate-300">{selectedMessage.body_html}</pre> : <div className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-slate-200">{selectedMessage.body_text || selectedMessage.preview || "Email ini tidak memiliki isi teks yang dapat ditampilkan."}</div>}
            </>}
          </section>
        </div>}

        <footer className="flex flex-col justify-between gap-3 py-8 text-xs text-slate-600 sm:flex-row"><span>© {new Date().getFullYear()} RyzanMail. Temporary email service.</span><span className="flex items-center gap-2"><KeyRound size={13}/> Jangan gunakan untuk akun sensitif atau penting.</span></footer>
      </div>
    </main>
  );
}
