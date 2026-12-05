'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Type,
  PenTool,
  Signature,
  Shapes,
  ImagePlus,
  Stamp,
  ShieldCheck,
  Zap,
  HardDrive,
  Menu,
  X,
  Loader2,
  Lock,
  Smartphone,
} from 'lucide-react';
import PdfDropzone from '@/components/PdfDropzone';

const PdfEditorWorkspace = dynamic(
  () => import('@/components/PdfEditorWorkspace'),
  {
    ssr: false,
    loading: () => (
      <div className="h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
        <Loader2 className="w-8 h-8 text-red-700 animate-spin" />
        <p className="text-xs font-semibold text-slate-600">
          Memuat ruang kerja editinPDF...
        </p>
      </div>
    ),
  }
);

const PdfDownloadSuccess = dynamic(
  () => import('@/components/PdfDownloadSuccess'),
  { ssr: false }
);

type UiLang = 'id' | 'en';

const HOME_COPY = {
  id: {
    navHome: 'BERANDA',
    navFeatures: 'FITUR',
    navAbout: 'TENTANG',
    typewriterPhrases: ['SEMUA FITUR GRATIS', 'PRIVASI DOKUMEN AMAN', 'EDIT SESUKAMU'],
    heroTitle: 'Edit PDF Online, Aman, Bebas Tanpa Batas!',
    heroSubtitle:
      'Ubah teks asli PDF, sisipkan gambar, bubuhkan tanda tangan digital, coret revisi, tutup bagian sensitif dengan whiteout, hingga pasang watermark/stampel secara instan dalam satu tempat.',
    trustPrivacy: 'Privasi Terjaga (Client-Side)',
    trustNoLogin: 'Tanpa Login & Tanpa Watermark',
    trustLocal: '100% Proses Browser Lokal',
    featuresEyebrow: 'FITUR UNGGULAN',
    featuresTitle: 'Semua Alat Edit PDF dalam Satu Layar',
    featuresSubtitle:
      'Dirancang padat dan fungsional untuk kebutuhan revisi dokumen kerja, administrasi, maupun akademik.',
    features: [
      {
        title: 'Edit & Tambah Teks',
        desc: 'Klik teks mana pun di PDF untuk mengubah isi, ukuran font, tebal/miring, warna, atau geser posisinya.',
        icon: Type,
      },
      {
        title: 'Tanda Tangan Digital',
        desc: 'Gambar tanda tangan langsung di kanvas atau unggah foto tanda tangan transparan lalu tempel di halaman.',
        icon: Signature,
      },
      {
        title: 'Coretan Pen & Stabilo Highlight',
        desc: 'Tandai bagian penting menggunakan stabilo transparan atau beri catatan coretan bebas saat memeriksa dokumen.',
        icon: PenTool,
      },
      {
        title: 'Whiteout & Bentuk Geometris',
        desc: 'Tutup teks yang salah dengan kotak whiteout putih bersih, atau tambahkan panah, lingkaran, dan centang formulir.',
        icon: Shapes,
      },
      {
        title: 'Sisipkan & Potong Gambar',
        desc: 'Tempel gambar PNG, JPG, atau WebP, atur proporsi ukuran, dan potong bagian gambar langsung di editor.',
        icon: ImagePlus,
      },
      {
        title: 'Stempel & Watermark Dokumen',
        desc: 'Pasang stempel seperti LUNAS, RAHASIA, atau DRAFT di satu halaman maupun seluruh halaman sekaligus.',
        icon: Stamp,
      },
    ],
    aboutEyebrow: 'TENTANG APLIKASI',
    aboutTitle: 'Mengapa editinPDF Dibuat?',
    aboutProblem:
      'Banyak layanan edit PDF daring membatasi fitur dasar khususnya edit teks yang kerap dikunci berbayar serta memaksa unggah berkas ke server luar, membatasi jumlah pemakaian harian, hingga menempelkan watermark pada hasil unduhan.',
    aboutSolution:
      'editinPDF hadir sebagai solusi gratis tanpa batas yang memproses seluruh pembacaan dan modifikasi dokumen langsung di browser perangkat Anda, tanpa login dan tanpa mengirim file ke server mana pun.',
    benefit1Title: 'Keamanan Dokumen Sensitif',
    benefit1Desc:
      'KTP, kontrak kerja, invoice, dan berkas akademik tetap berada di memori browser Anda sendiri.',
    benefit2Title: 'Ringan & Responsif',
    benefit2Desc:
      'Optimal diakses dari laptop maupun perangkat mobile tanpa perlu menginstal aplikasi tambahan.',
    devRole: 'Developer',
    devName: 'Herzbay',
    devDesc:
      'Merancang dan membangun keseluruhan aplikasi ini dari nol. Mulai dari ide, perancangan sistem, desain antarmuka, hingga penulisan kode.',
    supportRole: 'Life Support',
    supportName: 'Kimiimiyuu',
    supportDesc:
      'Keberadaannya penting sebagai life support si developer. Berperan sebagai penyemangat utama, memberi masukan berharga, dan menjaga developer agar tidak stres.',
    footerCopy: '@2026 editinPDF - Editor PDF Online',
  },
  en: {
    navHome: 'HOME',
    navFeatures: 'FEATURES',
    navAbout: 'ABOUT',
    typewriterPhrases: ['ALL FEATURES FREE', 'SECURE DOCUMENT PRIVACY', 'EDIT FREELY'],
    heroTitle: 'Edit PDF Online, Safe, Free Without Limits!',
    heroSubtitle:
      'Modify existing PDF text, insert images, sign digitally, highlight revisions, cover sensitive info with whiteout, and apply watermarks/stamps instantly in one place.',
    trustPrivacy: 'Strict Privacy (Client-Side)',
    trustNoLogin: 'No Login & No Watermark',
    trustLocal: '100% Local Browser Processing',
    featuresEyebrow: 'CORE FEATURES',
    featuresTitle: 'Every Essential PDF Tool in One Workspace',
    featuresSubtitle:
      'Compact and purpose-built for administrative forms, academic revisions, and everyday office documents.',
    features: [
      {
        title: 'Edit & Add Text',
        desc: 'Click any existing text line to edit content, font family, size, bold/italic, color, or reposition it freely.',
        icon: Type,
      },
      {
        title: 'Digital Signature',
        desc: 'Draw your signature smoothly on screen or upload a clean signature image and place it anywhere.',
        icon: Signature,
      },
      {
        title: 'Freehand Pen & Highlighter',
        desc: 'Mark key clauses with translucent highlighter strokes or draw freehand review notes.',
        icon: PenTool,
      },
      {
        title: 'Whiteout & Geometric Shapes',
        desc: 'Cover typos cleanly using whiteout blocks, or add arrows, boxes, circles, and form checkmarks.',
        icon: Shapes,
      },
      {
        title: 'Insert & Crop Images',
        desc: 'Embed PNG, JPG, or WebP graphics, resize proportionally, and crop unwanted edges inline.',
        icon: ImagePlus,
      },
      {
        title: 'Document Stamps & Watermarks',
        desc: 'Apply custom stamps like APPROVED, CONFIDENTIAL, or DRAFT on a single page or across all pages.',
        icon: Stamp,
      },
    ],
    aboutEyebrow: 'ABOUT THE APP',
    aboutTitle: 'Why editinPDF Was Built',
    aboutProblem:
      'Many online PDF tools lock essential features especially direct text editing-behind paywalls, require uploading private files to remote servers, enforce daily usage caps, and stamp forced watermarks on your downloads.',
    aboutSolution:
      'editinPDF solves this with an unlimited, free, browser-native editor that renders and reconstructs your PDF locally on your device-no sign-up and zero server uploads.',
    benefit1Title: 'Sensitive File Privacy',
    benefit1Desc:
      'ID cards, contracts, invoices, and academic records never leave your local browser memory.',
    benefit2Title: 'Fast & Responsive',
    benefit2Desc:
      'Works smoothly across desktop and mobile browsers without installing heavy software.',
    devRole: 'Developer',
    devName: 'Herzbay',
    devDesc:
      'Created and built this entire application end-to-end from initial idea, architecture, and UI design to full implementation.',
    supportRole: 'Life Support',
    supportName: 'Kimiimiyuu',
    supportDesc:
      'My existence is quite important as a life support for the developer. It acts as providing constant encouragement, thoughtful feedback, and keeping stress away.',
    footerCopy: '@2026 editinPDF - Editor PDF Online',
  },
} as const;

export default function HomePage() {
  const [lang, setLang] = useState<UiLang>('id');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // State tap untuk perangkat mobile pada Flip Cards
  const [flippedDev, setFlippedDev] = useState(false);
  const [flippedSupport, setFlippedSupport] = useState(false);

  // State Typewriter loop
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [displayedChars, setDisplayedChars] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [savedResult, setSavedResult] = useState<{
    downloadUrl: string;
    editedCount: number;
  } | null>(null);

  const t = HOME_COPY[lang];
  const phrases = t.typewriterPhrases;

  useEffect(() => {
    setPhraseIdx(0);
    setDisplayedChars(0);
    setIsDeleting(false);
  }, [lang]);

  useEffect(() => {
    const currentPhrase = phrases[phraseIdx % phrases.length];

    let timeout: ReturnType<typeof setTimeout>;
    if (!isDeleting && displayedChars < currentPhrase.length) {
      timeout = setTimeout(() => {
        setDisplayedChars((c) => c + 1);
      }, 65);
    } else if (!isDeleting && displayedChars === currentPhrase.length) {
      timeout = setTimeout(() => {
        setIsDeleting(true);
      }, 1700);
    } else if (isDeleting && displayedChars > 0) {
      timeout = setTimeout(() => {
        setDisplayedChars((c) => c - 1);
      }, 40);
    } else {
      setIsDeleting(false);
      setPhraseIdx((prev) => (prev + 1) % phrases.length);
    }

    return () => clearTimeout(timeout);
  }, [phrases, phraseIdx, displayedChars, isDeleting]);

  const activeTypewriterText = phrases[phraseIdx % phrases.length].slice(
    0,
    displayedChars
  );

  const handleCloseModal = () => {
    if (savedResult?.downloadUrl) {
      URL.revokeObjectURL(savedResult.downloadUrl);
    }
    setSavedResult(null);
  };

  if (selectedFile) {
    return (
      <>
        <PdfEditorWorkspace
          file={selectedFile}
          onResetFile={() => {
            handleCloseModal();
            setSelectedFile(null);
          }}
          onSaveComplete={(downloadUrl, editedCount) => {
            setSavedResult({ downloadUrl, editedCount });
          }}
        />

        {savedResult && (
          <PdfDownloadSuccess
            isOpen={Boolean(savedResult)}
            downloadUrl={savedResult.downloadUrl}
            originalFileName={selectedFile.name}
            editedCount={savedResult.editedCount}
            lang={lang}
            onClose={handleCloseModal}
          />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-red-700 selection:text-white">
      {/* Flying / Sticky Navbar */}
      <div className="sticky top-0 z-40 px-3 pt-2.5">
        <header className="max-w-3xl mx-auto bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-sm rounded-2xl px-3.5 py-2">
          <div className="flex items-center justify-between gap-2">
            {/* Brand Logo + Nama Aplikasi */}
            <a
              href="#beranda"
              className="flex items-center gap-2 group focus:outline-none shrink-0"
            >
              <img
                src="/logoEditinPDF.png"
                alt="Logo editinPDF"
                width={32}
                height={32}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-contain shrink-0"
              />
              <span className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 group-hover:text-red-700 transition-colors">
                editin<span className="text-red-700">PDF</span>
              </span>
            </a>

            {/* Menu Desktop + Switch Bahasa */}
            <div className="flex items-center gap-2 sm:gap-3">
              <nav className="hidden md:flex items-center gap-0.5 text-[11px] font-bold tracking-wide text-slate-700">
                <a
                  href="#beranda"
                  className="px-2.5 py-1.5 rounded-lg hover:bg-red-50 hover:text-red-700 transition"
                >
                  {t.navHome}
                </a>
                <a
                  href="#fitur"
                  className="px-2.5 py-1.5 rounded-lg hover:bg-red-50 hover:text-red-700 transition"
                >
                  {t.navFeatures}
                </a>
                <a
                  href="#tentang"
                  className="px-2.5 py-1.5 rounded-lg hover:bg-red-50 hover:text-red-700 transition"
                >
                  {t.navAbout}
                </a>
              </nav>

              <div
                className="flex items-center bg-slate-100 border border-slate-200 p-0.5 rounded-lg"
                role="group"
                aria-label="Language Switcher"
              >
                <button
                  type="button"
                  onClick={() => setLang('id')}
                  className={`px-2 py-0.5 text-[11px] font-bold rounded-md transition cursor-pointer ${
                    lang === 'id'
                      ? 'bg-red-700 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-red-700'
                  }`}
                >
                  ID
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2 py-0.5 text-[11px] font-bold rounded-md transition cursor-pointer ${
                    lang === 'en'
                      ? 'bg-red-700 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-red-700'
                  }`}
                >
                  EN
                </button>
              </div>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label="Toggle Menu"
                className="md:hidden p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                {mobileMenuOpen ? (
                  <X className="w-4 h-4" />
                ) : (
                  <Menu className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <nav className="md:hidden mt-2 pt-2 border-t border-slate-100 flex flex-col gap-0.5 text-[11px] font-bold tracking-wide text-slate-700">
              <a
                href="#beranda"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-1.5 rounded-lg hover:bg-red-50 hover:text-red-700 transition"
              >
                {t.navHome}
              </a>
              <a
                href="#fitur"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-1.5 rounded-lg hover:bg-red-50 hover:text-red-700 transition"
              >
                {t.navFeatures}
              </a>
              <a
                href="#tentang"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-1.5 rounded-lg hover:bg-red-50 hover:text-red-700 transition"
              >
                {t.navAbout}
              </a>
            </nav>
          )}
        </header>
      </div>

      {/* SECTION 1: BERANDA & DROPZONE */}
      <section
        id="beranda"
        className="scroll-mt-20 max-w-4xl mx-auto px-3 sm:px-4 min-h-[calc(100vh-4.5rem)] flex flex-col justify-center pt-5 pb-12 sm:pt-7 sm:pb-16"
      >
        <div className="text-center mx-auto mb-6 sm:mb-7">
          <div className="h-5 flex items-center justify-center mb-1.5">
            <span className="font-mono text-[11px] sm:text-xs font-extrabold tracking-widest uppercase text-red-700">
              {activeTypewriterText}
              <span className="inline-block w-[2px] h-3.5 bg-red-700 ml-0.5 align-middle animate-pulse" />
            </span>
          </div>

          <h1 className="text-[14px] min-[375px]:text-[15.5px] sm:text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap">
            {t.heroTitle}
          </h1>

          <p className="mt-2.5 text-xs sm:text-sm text-slate-600 max-w-2xl mx-auto leading-relaxed">
            {t.heroSubtitle}
          </p>
        </div>

        <PdfDropzone onFileSelected={setSelectedFile} lang={lang} />

        {/* Strip Kepercayaan */}
        <div className="mt-6 sm:mt-8 pt-1 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11px] sm:text-xs font-semibold text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-red-700 shrink-0" />
            {t.trustPrivacy}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-red-700 shrink-0" />
            {t.trustNoLogin}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <HardDrive className="w-4 h-4 text-red-700 shrink-0" />
            {t.trustLocal}
          </span>
        </div>
      </section>

      {/* SECTION 2: FITUR UNGGULAN */}
      <section
        id="fitur"
        className="scroll-mt-20 bg-red-800 text-white py-10 sm:py-14 px-4 border-t border-red-900"
      >
        <div className="max-w-5xl mx-auto">
          <div className="mb-7">
            <span className="inline-block rounded-lg bg-white border-2 border-red-600 px-3 py-1 text-[11px] font-extrabold tracking-widest uppercase text-red-700 shadow-2xs">
              {t.featuresEyebrow}
            </span>

            <h2 className="mt-2.5 text-xl sm:text-2xl font-extrabold text-white">
              {t.featuresTitle}
            </h2>

            <p className="mt-1.5 text-xs sm:text-sm text-red-100/95 lg:whitespace-nowrap">
              {t.featuresSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
            {t.features.map((feat) => {
              const IconComp = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl border border-red-700/80 bg-red-900/55 p-4 sm:p-5 hover:bg-red-900/85 hover:border-red-500/60 transition"
                >
                  <div className="w-9 h-9 rounded-lg bg-white text-red-800 flex items-center justify-center mb-3 shadow-2xs">
                    <IconComp className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-white">
                    {feat.title}
                  </h3>
                  <p className="mt-1 text-xs text-red-100/90 leading-relaxed">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 3: TENTANG & FLIP CARD KONTAK */}
      <section
        id="tentang"
        className="scroll-mt-20 bg-white text-slate-900 pt-10 pb-6 sm:pt-14 sm:pb-8 px-4 border-t border-slate-200"
      >
        <div className="max-w-5xl mx-auto">
          {/* Grid Rasio 2:1 */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
            {/* Kolom Kiri (2/3 Rasio): Card Tentang */}
            <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:p-7 flex flex-col justify-between">
              <div>
                <span className="inline-block rounded-lg bg-white border border-red-200 px-2.5 py-1 text-[11px] font-extrabold tracking-widest uppercase text-red-700">
                  {t.aboutEyebrow}
                </span>
                <h2 className="mt-2.5 text-xl sm:text-2xl font-extrabold text-slate-900">
                  {t.aboutTitle}
                </h2>
                <p className="mt-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {t.aboutProblem}
                </p>
                <p className="mt-2.5 text-xs sm:text-sm text-slate-700 font-medium leading-relaxed">
                  {t.aboutSolution}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-white border border-red-200/80 p-3.5 shadow-2xs">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-6 h-6 rounded-md bg-red-50 text-red-700 flex items-center justify-center shrink-0">
                      <Lock className="w-3.5 h-3.5" />
                    </div>
                    <h3 className="text-xs font-extrabold text-slate-900">
                      {t.benefit1Title}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {t.benefit1Desc}
                  </p>
                </div>

                <div className="rounded-xl bg-white border border-red-200/80 p-3.5 shadow-2xs">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-6 h-6 rounded-md bg-red-50 text-red-700 flex items-center justify-center shrink-0">
                      <Smartphone className="w-3.5 h-3.5" />
                    </div>
                    <h3 className="text-xs font-extrabold text-slate-900">
                      {t.benefit2Title}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {t.benefit2Desc}
                  </p>
                </div>
              </div>
            </div>

            {/* Kolom Kanan (1/3 Rasio): 2 Flip Card */}
            <div className="lg:col-span-1 grid grid-cols-2 lg:grid-cols-1 gap-3.5">
              {/* Flip Card 1: Developer */}
              <div
                onClick={() => setFlippedDev((prev) => !prev)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setFlippedDev((prev) => !prev);
                  }
                }}
                style={{ perspective: '1000px' }}
                className="group cursor-pointer min-h-[180px] sm:min-h-[185px] focus:outline-none"
              >
                <div
                  style={{ transformStyle: 'preserve-3d' }}
                  className={`relative w-full h-full transition-transform duration-500 md:group-hover:[transform:rotateY(180deg)] ${
                    flippedDev ? '[transform:rotateY(180deg)]' : ''
                  }`}
                >
                  {/* Sisi Depan Card 1 */}
                  <div
                    style={{ backfaceVisibility: 'hidden' }}
                    className="absolute inset-0 rounded-2xl border border-slate-200 bg-slate-50 group-hover:border-red-300 p-3 flex flex-col items-center justify-center text-center shadow-2xs"
                  >
                    <img
                      src="/logodev1.png"
                      alt="Developer Icon"
                      width={112}
                      height={112}
                      loading="lazy"
                      className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-contain mb-1.5"
                    />
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                      {t.devRole}
                    </span>
                  </div>

                  {/* Sisi Belakang Card 1 */}
                  <div
                    style={{
                      backfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                    }}
                    className="absolute inset-0 rounded-2xl border border-red-700 bg-red-800 text-white p-4 flex flex-col justify-center text-center shadow-sm"
                  >
                    <h4 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                      {t.devName}
                    </h4>
                    <span className="text-[11px] sm:text-xs italic text-red-200 mt-0.5">
                      {t.devRole}
                    </span>
                    <p className="mt-2 text-[11px] text-red-50 leading-snug">
                      {t.devDesc}
                    </p>
                  </div>
                </div>
              </div>

              {/* Flip Card 2: Life Support */}
              <div
                onClick={() => setFlippedSupport((prev) => !prev)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setFlippedSupport((prev) => !prev);
                  }
                }}
                style={{ perspective: '1000px' }}
                className="group cursor-pointer min-h-[180px] sm:min-h-[185px] focus:outline-none"
              >
                <div
                  style={{ transformStyle: 'preserve-3d' }}
                  className={`relative w-full h-full transition-transform duration-500 md:group-hover:[transform:rotateY(180deg)] ${
                    flippedSupport ? '[transform:rotateY(180deg)]' : ''
                  }`}
                >
                  {/* Sisi Depan Card 2 */}
                  <div
                    style={{ backfaceVisibility: 'hidden' }}
                    className="absolute inset-0 rounded-2xl border border-slate-200 bg-slate-50 group-hover:border-red-300 p-3 flex flex-col items-center justify-center text-center shadow-2xs"
                  >
                    <img
                      src="/logodev2.png"
                      alt="Life Support Icon"
                      width={112}
                      height={112}
                      loading="lazy"
                      className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-contain mb-1.5"
                    />
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                      {t.supportRole}
                    </span>
                  </div>

                  {/* Sisi Belakang Card 2 */}
                  <div
                    style={{
                      backfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                    }}
                    className="absolute inset-0 rounded-2xl border border-red-700 bg-red-800 text-white p-4 flex flex-col justify-center text-center shadow-sm"
                  >
                    <h4 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                      {t.supportName}
                    </h4>
                    <span className="text-[11px] sm:text-xs italic text-red-200 mt-0.5">
                      {t.supportRole}
                    </span>
                    <p className="mt-2 text-[11px] text-red-50 leading-snug">
                      {t.supportDesc}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Teks Kaligrafi */}
          <div className="mt-6 text-center select-none">
            <p
              style={{ fontFamily: 'var(--font-script), cursive' }}
              className="text-2xl sm:text-3xl text-red-700 tracking-wide leading-tight"
            >
              Thank Me Later!
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-3.5 px-4 text-center">
        <p className="text-xs font-medium text-slate-600">{t.footerCopy}</p>
      </footer>
    </div>
  );
}