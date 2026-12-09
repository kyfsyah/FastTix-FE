"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Navbar from "@/app/components/common/Navbar";
import Footer from "@/app/components/common/Footer";
import TicketCategoryList from "./TicketCategoryList";
import VenueMap from "./VenueMap";
import { eventService, BackendEvent } from "@/lib/event";

interface EventDetailProps {
  eventId: string;
}

export default function EventDetail({ eventId }: EventDetailProps) {
  const [activeTab, setActiveTab] = useState<"deskripsi" | "syarat">("deskripsi");
  const [backendEvent, setBackendEvent] = useState<BackendEvent | null>(null);

  // Fetch event detail from backend
  useEffect(() => {
    let isMounted = true;
    const fetchDetail = async () => {
      try {
        const data = await eventService.getById(eventId);
        if (data && isMounted) {
          setBackendEvent(data);
        }
      } catch (err) {
        console.warn("Backend fetch failed, using fallback display data:", err);
      }
    };

    fetchDetail();
    return () => {
      isMounted = false;
    };
  }, [eventId]);

  // Fallback defaults matching the user's screenshot "Simak Siar Vol 37"
  const title = backendEvent?.nama_konser || (eventId === "2" ? "FastTix Music Festival" : "Simak Siar Vol 37");
  const categoryName = backendEvent?.category?.nama_kategori || "Musik";
  const organizerName = backendEvent?.organizer?.nama_organizer || (eventId === "2" ? "FastTix Organizer" : "Simak Siar");
  
  // Date formatting
  const formattedDate = backendEvent?.tanggal_mulai
    ? new Date(backendEvent.tanggal_mulai).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "03 Desember 2026";

  const timeRange = "18:00 - 23:00 WIB";

  const venueName = backendEvent?.venue?.nama || "Gedung Societet Militaire, Taman Budaya Yogyakarta";
  const venueLocation = backendEvent?.venue?.kota
    ? `${backendEvent.venue.nama}, ${backendEvent.venue.alamat || ""}, ${backendEvent.venue.kota}, ${backendEvent.venue.provinsi || ""}`
    : "Gedung Societet Militaire, Taman Budaya Yogyakarta, Kota Yogyakarta, Daerah Istimewa Yogyakarta";

  const priceFormatted = "Rp35.000";
  const priceNumber = 35000;

  return (
    <div className="min-h-screen bg-[#FDFDFD] flex flex-col justify-between text-slate-800">
      <Navbar />

      <main className="max-w-[1240px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 flex-1">
        {/* Breadcrumb Navigation */}
        <nav className="flex items-center gap-2 text-xs text-slate-400 mb-6 font-medium">
          <Link href="/" className="hover:text-slate-600 transition">
            Beranda
          </Link>
          <span>/</span>
          <Link href="/explore" className="hover:text-slate-600 transition">
            Jelajah
          </Link>
          <span>/</span>
          <span className="text-slate-700 font-semibold truncate max-w-[240px]">
            {title}
          </span>
        </nav>

        {/* 2-Column Responsive Layout matching Artatix / FastTix Screenshot */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* ================= LEFT COLUMN: Event Info, Tabs, Deskripsi, Syarat ================= */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            
            {/* 1. Category Tag */}
            <div>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-blue-50 text-[#1D63E8] border border-blue-100 text-xs font-semibold">
                <svg
                  className="w-3.5 h-3.5 text-[#1D63E8]"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M19.44 3.11a1.5 1.5 0 0 0-2.12 0l-4.6 4.6-1.88-.47a2 2 0 0 0-1.9.53l-1.5 1.5a1 1 0 0 0 0 1.41l.7.71-2.83 2.83a3.5 3.5 0 1 0 3.54 3.54l2.83-2.83.71.7a1 1 0 0 0 1.41 0l1.5-1.5a2 2 0 0 0 .53-1.9l-.47-1.88 4.6-4.6a1.5 1.5 0 0 0 0-2.12l-.52-.52ZM8.5 17.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />
                </svg>
                {categoryName}
              </span>

              {/* Event Title */}
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 mt-3 tracking-tight leading-tight">
                {title}
              </h1>
            </div>

            {/* 2. Penyelenggara (Organizer) */}
            <div>
              <h2 className="text-xs text-slate-400 font-semibold tracking-wider uppercase mb-2">
                Penyelenggara
              </h2>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#DE2828] text-white flex items-center justify-center font-black text-xs shadow-xs shrink-0">
                  <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14.5v-9l6 4.5-6 4.5z"/>
                  </svg>
                </div>
                <span className="text-sm font-bold text-slate-900">
                  {organizerName}
                </span>
              </div>
            </div>

            {/* 3. Media Sosial */}
            <div>
              <h2 className="text-xs text-slate-400 font-semibold tracking-wider uppercase mb-2">
                Media Sosial
              </h2>
              <div className="flex items-center gap-2.5 flex-wrap">
                <a
                  href="https://instagram.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50/70 hover:bg-blue-100 text-[#1D63E8] text-xs font-semibold border border-blue-100 transition"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                  </svg>
                  <span>Instagram</span>
                </a>

                <a
                  href="https://tiktok.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50/70 hover:bg-blue-100 text-[#1D63E8] text-xs font-semibold border border-blue-100 transition"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>
                  </svg>
                  <span>TikTok</span>
                </a>
              </div>
            </div>

            {/* 4. Tab Navigation matching screenshot */}
            <div className="border-b border-slate-200 mt-8">
              <div className="flex items-center gap-8 text-sm font-bold">
                <button
                  type="button"
                  onClick={() => setActiveTab("deskripsi")}
                  className={`pb-3 border-b-2 transition cursor-pointer ${
                    activeTab === "deskripsi"
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-400 hover:text-slate-600"
                  }`}
                >
                  Deskripsi
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("syarat")}
                  className={`pb-3 border-b-2 transition cursor-pointer ${
                    activeTab === "syarat"
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-400 hover:text-slate-600"
                  }`}
                >
                  Syarat & Ketentuan
                </button>
              </div>
            </div>

            {/* 5. Deskripsi Section */}
            <section className={activeTab === "deskripsi" ? "block" : "hidden sm:block"}>
              <h3 className="text-base font-bold text-slate-900 mb-3">
                Deskripsi
              </h3>
              <div className="text-[13px] leading-relaxed text-slate-600 space-y-4 text-justify">
                {backendEvent?.deskripsi ? (
                  <p>{backendEvent.deskripsi}</p>
                ) : (
                  <>
                    <p>
                      Geliat industri musik Yogyakarta mulai mengeluarkan taringnya. Hal ini disambut baik simbiosis mutualisme yang berpadu-padan antara musisi-musisi representatif dan basis-basis penggemar yang militan. Bagaikan lantunan nada Tak Lelo Ledung, ekosistem yang mulai berkobar ini harus dijaga, dirawat, dan dikembangkan bersama, sehingga spirit ini mampu membawa dampak positif bagi para penggiat musik yang terlibat di dalamnya.
                    </p>
                    <p>
                      Menilik urgensi tersebut, Hectic Creative dengan spirit yang setara, hadir dengan tajuk Simak Siar Gigs untuk industri musik Yogyakarta. Acara ini akan menjadi wadah dan ruang jalinan relasi bagi seluruh warga. Jalinan relasi yang terbangun diharapkan bersifat timbal balik, ditonton-menonton, dinikmati-menikmati, dibagikan-membagikan. Melalui Simak Siar Gigs, bersama kita menciptakan ekosistem musik yang sehat di Yogyakarta. Menyimak dan menyiarkan dengan lantang.
                    </p>
                  </>
                )}
              </div>
            </section>

            {/* 6. Syarat & Ketentuan Section */}
            <section className={activeTab === "syarat" ? "block pt-2" : "hidden sm:block pt-4"}>
              <h3 className="text-base font-bold text-slate-900 mb-3">
                Syarat & Ketentuan
              </h3>
              
              <ol className="list-decimal pl-4 text-[12px] leading-relaxed text-slate-600 space-y-2.5 text-justify marker:text-slate-500 marker:font-semibold">
                <li>Entry Pass yang valid adalah yang dibeli melalui official website.</li>
                <li>Satu Entry Pass berlaku untuk satu orang.</li>
                <li>Panitia dan Promotor tidak bertanggung jawab/tidak ada penggantian kerugian atas pembelian tiket acara melalui calo/tempat/kanal/platform/yang bukan mitra resmi penjualan tiket {title}.</li>
                <li>Tiket yang hilang/dicuri tidak akan diganti atau diterbitkan ulang. Meskipun anda memiliki bukti pembelian. Tiket kalian merupakan tanggung jawab kalian.</li>
                <li>Panitia acara, Promotor, dan Pengisi Acara tidak bertanggung jawab atas biaya transportasi atau akomodasi yang telah dikeluarkan penonton untuk mengunjungi acara jika seandainya acara harus dibatalkan atau dipindahkan ke hari dan/atau waktu lain.</li>
                <li>Dalam keadaan-keadaan kahar seperti bencana alam, kerusuhan, perang, wabah, dan semua keadaan darurat yang diumumkan secara resmi oleh Pemerintah. Panitia/penyelenggara/promotor berhak untuk membatalkan dan/atau merubah waktu acara dan tata letak tempat tanpa pemberitahuan sebelumnya.</li>
                <li>Panitia/Penyelenggara/Promotor berhak untuk merevisi waktu acara, tata letak tempat dan kapasitas penonton tanpa pemberitahuan sebelumnya.</li>
                <li>Jika acara dibatalkan, Promotor harus mengembalikan uang pembelian tiket yang sudah dibeli dengan jangka waktu yang akan diinfokan lebih lanjut oleh Promotor, tetapi akan dipotong biaya bank, biaya lain-lain dan pembayaran lain yang mungkin dikenakan untuk mentransfer uang kembali ke pelanggan.</li>
                <li>Panitia acara/penanggung jawab tempat acara, promotor, dan pengisi acara tidak bertanggung jawab atas hilangnya barang-barang pribadi para penonton atau kejadian-kejadian yang mengakibatkan cedera di semua area acara selama acara berlangsung, apapun alasannya.</li>
                <li>Harap membawa kartu ID asli dan e-Ticket saat melakukan penukaran tiket.</li>
                <li>Kami menyarankan agar para penonton menggunakan transportasi online saat datang ke {title}.</li>
                <li>
                  Promotor berhak untuk:
                  <ul className="list-disc pl-5 mt-1 space-y-1">
                    <li>Melarang penonton masuk jika Entry Pass telah digunakan oleh orang lain.</li>
                    <li>Melarang penonton masuk ke area {title} jika Entry Pass yang digunakan tidak valid.</li>
                    <li>Memproses atau mengajukan hukuman, baik perdata maupun pidana, terhadap pengunjung yang mendapatkan Entry Pass secara tidak sah, termasuk ditemukannya memalsukan dan menggandakan Entry Pass yang sah atau memperoleh Entry Pass dengan cara yang tidak sesuai dengan prosedur.</li>
                  </ul>
                </li>
                <li>Penyelenggara mengambil tindakan tegas, dan berhak mengeluarkan pengunjung dari {title} jika tidak mematuhi protokol kesehatan yang telah diterapkan.</li>
                <li>
                  Barang yang boleh dibawa kedalam venue:
                  <ul className="list-disc pl-5 mt-1 space-y-1">
                    <li>Membawa kartu identitas dan uang pribadi</li>
                    <li>Membawa bukti tiket/tanda masuk</li>
                    <li>Membawa masker dan hand sanitizer</li>
                    <li>Membawa obat-obatan pribadi</li>
                    <li>Membawa handphone / perangkat komunikasi</li>
                  </ul>
                </li>
                <li>
                  Barang yang tidak diperbolehkan dibawa kedalam {title}:
                  <ul className="list-disc pl-5 mt-1 space-y-1">
                    <li>Makanan dan minuman dari luar ke dalam area {title}.</li>
                    <li>Kamera profesional seperti Drone, SLR, DSLR.</li>
                    <li>Tongsis atau Selfie Stick.</li>
                    <li>Obat-obatan terlarang, psikotropika, atau barang yang mengandung zat berbahaya lainnya.</li>
                    <li>Senjata tajam/api, bahan peledak, dan benda-benda yang dilarang menurut ketentuan peraturan perundang-undangan yang berlaku.</li>
                    <li>Cairan dan benda yang mudah terbakar.</li>
                    <li>Tas atau ransel berukuran besar.</li>
                    <li>Laser dan pointer.</li>
                    <li>Barang yang berbahaya untuk orang lain maupun diri sendiri walaupun tidak disebutkan pada peraturan diatas.</li>
                  </ul>
                </li>
                <li>Pihak promotor/penyelenggara acara berhak mengambil, menyita dan tidak mengembalikan kepada penonton jika ditemukannya barang terlarang saat pengecekan barang.</li>
                <li>Dilarang membuat kerusuhan dalam situasi apapun di dalam area {title}.</li>
              </ol>

              {/* Legal disclaimer statement at bottom */}
              <div className="mt-8 p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] font-bold text-slate-800 leading-relaxed uppercase space-y-2">
                <p>
                  SAYA TELAH MEMBACA DAN MEMAHAMI SYARAT DAN KETENTUAN PEMBELIAN DAN PENGGUNAAN ENTRY PASS DI ATAS. DAN JIKA ADA PERUBAHAN ATURAN PROMOTOR, AKAN SEGERA DIINFORMASIKAN DI AKUN MEDIA SOSIAL PROMOTOR.
                </p>
                <p>
                  DAN SAYA MEMBERIKAN PERSETUJUAN SAYA UNTUK DIKONTRAKKAN SECARA HUKUM DENGAN SYARAT DAN KETENTUAN.
                </p>
              </div>
            </section>

            {/* 7. Venue Map Component */}
            <div className="pt-4">
              <VenueMap
                venueName={venueName}
                city={backendEvent?.venue?.kota || "Kota Yogyakarta"}
                province={backendEvent?.venue?.provinsi || "Daerah Istimewa Yogyakarta"}
              />
            </div>

            {/* 8. Ticket Category Selection Box */}
            <div id="pilihan-tiket" className="pt-4">
              <TicketCategoryList
                eventName={title}
                basePrice={priceNumber}
              />
            </div>
          </div>

          {/* ================= RIGHT COLUMN: Sticky Event Poster, Detail, & CTA ================= */}
          <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24 space-y-4">
            
            {/* Event Card Container */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_4px_20px_rgba(0,0,0,0.06)] overflow-hidden">
              
              {/* Event Poster Visual Box */}
              {backendEvent?.foto ? (
                <div className="w-full aspect-[16/10] bg-slate-900 relative overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={backendEvent.foto}
                    alt={title}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-full aspect-[16/10] bg-[#111111] relative overflow-hidden flex flex-col justify-between p-5 text-white">
                  {/* Background decorative artwork / concert vibe */}
                  <div
                    className="absolute inset-0 opacity-80"
                    style={{
                      background:
                        "radial-gradient(circle at 80% 20%, #E65100 0%, #B71C1C 40%, #1A1A1A 85%)",
                    }}
                  />

                  {/* Hand-drawn / street-art style concert graphic representation */}
                  <div className="relative z-10 flex items-start justify-between">
                    <div className="bg-black/60 backdrop-blur-xs border border-white/20 px-3 py-1.5 rounded-lg text-left">
                      <span className="text-[18px] font-black tracking-wider block uppercase font-mono text-amber-300">
                        {title}
                      </span>
                      <span className="text-[10px] text-white/80 uppercase font-semibold">
                        Live Performance
                      </span>
                    </div>

                    <span className="text-[11px] font-extrabold bg-[#F59E0B] text-slate-950 px-2.5 py-1 rounded-md shadow-xs">
                      HTM 35k
                    </span>
                  </div>

                  <div className="relative z-10 text-right space-y-0.5 mt-8">
                    <p className="text-xs font-bold tracking-tight text-white/90">
                      Kamis, {formattedDate}
                    </p>
                    <p className="text-[11px] text-white/70 truncate">
                      {venueName.split(",")[0]}
                    </p>
                    <p className="text-[10px] font-semibold text-amber-400">
                      Official Ticket via FastTix
                    </p>
                  </div>
                </div>
              )}

              {/* Detail Acara Section */}
              <div className="p-5 space-y-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">
                  Detail Acara
                </h3>

                <div className="space-y-3 text-xs text-slate-600">
                  {/* Date */}
                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#1D63E8] flex items-center justify-center shrink-0">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">{formattedDate}</p>
                      <p className="text-[11px] text-slate-400">Pukul {timeRange}</p>
                    </div>
                  </div>

                  {/* Time */}
                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#1D63E8] flex items-center justify-center shrink-0">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">{timeRange}</p>
                      <p className="text-[11px] text-slate-400">Open Gate 17:00 WIB</p>
                    </div>
                  </div>

                  {/* Location */}
                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#1D63E8] flex items-center justify-center shrink-0">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800 leading-snug">
                        {venueLocation}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Price and CTA Booking Box matching screenshot */}
              <div className="p-5 bg-slate-50/70 flex items-center justify-between gap-4">
                <div>
                  <span className="text-[11px] text-slate-500 font-medium block">
                    Harga mulai dari
                  </span>
                  <span className="text-lg font-black text-slate-900 tracking-tight">
                    {priceFormatted}
                  </span>
                </div>

                <a
                  href="#pilihan-tiket"
                  className="px-6 py-2.5 rounded-xl bg-[#1D63E8] hover:bg-[#1650c4] text-white font-bold text-xs shadow-md hover:shadow-lg transition cursor-pointer flex items-center gap-1.5"
                >
                  <span>Pesan Sekarang</span>
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </a>
              </div>
            </div>

            {/* Security Guarantee Box */}
            <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-100 flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-blue-100 text-[#1D63E8] flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <div className="text-xs">
                <p className="font-bold text-slate-800">Garansi 100% Tiket Resmi</p>
                <p className="text-[11px] text-slate-500">Tiket langsung terbit & terverifikasi dengan QR Code unik.</p>
              </div>
            </div>
          </div>

        </div>
      </main>

      <Footer />
    </div>
  );
}
