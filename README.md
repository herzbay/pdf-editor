<div align="center">
  <img src="./public/logoEditinPDF.png" alt="Logo editinPDF" width="88" height="88" />
  <h1>PDF Editor Online - editinPDF</h1>
  <p>
    <strong>Edit Dokumen PDF Langsung di Browser dengan Cepat, Praktis, & 100% Privat Tanpa Unggah ke Server</strong>
  </p>

  <!-- Tech Stack Badges -->
  <p>
    <img src="https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js" />
    <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
    <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/PDF.js-EC1C24?style=for-the-badge&logo=adobeacrobatreader&logoColor=white" alt="PDF.js" />
    <img src="https://img.shields.io/badge/pdf--lib-B91C1C?style=for-the-badge&logo=files&logoColor=white" alt="pdf-lib" />
  </p>

  <p>
    <img src="https://img.shields.io/badge/Client--Side_Processing-100%25_Local-10B981?style=flat-square" alt="100% Local" />
    <img src="https://img.shields.io/badge/License-Non--Commercial_Only-B91C1C?style=flat-square" alt="Non-Commercial License" />
  </p>
</div>

---

## Tentang Aplikasi

**editinPDF** adalah aplikasi web editor PDF berbasis browser (*client-side*) yang dirancang untuk mempermudah proses penyuntingan dokumen PDF sehari-hari tanpa perlu menginstal perangkat lunak berat maupun mengunggah dokumen sensitif ke server eksternal.

### Tujuan & Manfaat
- **Privasi Terjaga 100%:** Seluruh proses pembacaan, penyuntingan, hingga ekspor file PDF berjalan sepenuhnya di memori perangkat pengguna (*browser*). File Anda tidak pernah dikirim atau disimpan di server mana pun.
- **Efisiensi Waktu:** Mengoreksi salah ketik (*typo*), mengisi formulir, membubuhkan tanda tangan, hingga menambahkan stempel dokumen selesai dalam hitungan detik.
- **Ringan & Responsif:** Dapat digunakan dengan nyaman baik melalui desktop maupun perangkat mobile tanpa hambatan.

---

## Fitur Utama

| Kategori | Kemampuan |
| :--- | :--- |
| **Edit & Tambah Teks** | Ketuk langsung teks asli pada PDF untuk mengubah isi, mengatur jenis font (*Serif, Sans, Mono*), ukuran, **Bold**, *Italic*, warna teks, hingga menggeser posisi teks secara presisi. |
| **Draw & Stabilo** | Mode coret-coret bebas (*Pen*) dan penstabilo (*Highlight*) dengan pilihan warna serta ketebalan garis untuk menandai revisi dokumen. |
| **Shapes & Whiteout** | Menyisipkan bentuk kotak, lingkaran, garis, panah, tanda centang/silang formulir, serta blok **Whiteout** untuk menutup bagian dokumen yang tidak diinginkan. |
| **Sisipkan Gambar** | Menambahkan gambar (`PNG`, `JPG`, `WebP`) lengkap dengan fitur geser posisi, ubah ukuran (*resize*), dan potong gambar (*crop*). |
| **Tanda Tangan Digital** | Membuat tanda tangan langsung di kanvas *Signature Pad* atau mengunggah gambar tanda tangan untuk ditempelkan ke dokumen. |
| **Watermark & Stempel** | Menambahkan watermark teks diagonal maupun stempel resmi (*Approved, Confidential, Draft*, dsb.) pada satu halaman atau seluruh halaman sekaligus. |
| **Manajemen Halaman & Ekspor** | Navigasi halaman cepat, zoom (`±25%`), *Fit to Page*, rotasi halaman `90°`, *Undo/Redo* bertingkat, serta opsi ekspor **Ukuran Kecil (Kompresi)** atau **Kualitas Tinggi (HD)**. |

---

## Tampilan Aplikasi

<div align="center">
  <table>
    <tr>
      <td align="center">
        <img src="./public/screenshots/berandaEditinPDF.png" alt="Tampilan Beranda editinPDF" width="800" />
        <br />
        <sub><b>Halaman Beranda</b> - Area unggah dokumen PDF (Drag & Drop) dengan pemrosesan 100% lokal di browser.</sub>
      </td>
    </tr>
  </table>
</div>

---

## Cara Penggunaan

1. **Unggah Dokumen PDF**
   Buka halaman utama **editinPDF**, lalu pilih atau seret (*drag & drop*) file `.pdf` dari perangkat Anda.
2. **Pilih Alat Penyuntingan**
   - Ketuk langsung pada baris teks mana pun di dokumen untuk mengedit teks yang sudah ada.
   - Atau pilih tool pada toolbar atas: **Text**, **Draw**, **Shapes**, **Image**, **Signature**, maupun **Stamp**.
3. **Atur Posisi & Gaya**
   Gunakan sub-toolbar untuk menyesuaikan font, ukuran, warna, ketebalan garis, atau seret elemen untuk memindahkan posisinya.
4. **Simpan & Unduh Hasil**
   Klik tombol **Simpan PDF** di pojok kanan atas, pilih kualitas output (**Ukuran Kecil** atau **Kualitas Tinggi**), lalu klik **Unduh Hasil PDF**.

---

## Teknologi yang Digunakan

| Lapisan | Teknologi | Peran & Fungsi |
| :--- | :--- | :--- |
| **Framework & UI** | **[Next.js](https://nextjs.org/) & [React](https://react.dev/)** | Framework utama untuk membangun antarmuka aplikasi web modern, modular, dan reaktif. |
| **Bahasa Pemrograman** | **[TypeScript](https://www.typescriptlang.org/)** | Menjamin keamanan tipe data (*type-safety*) untuk perhitungan koordinat kanvas PDF dan manajemen state editor. |
| **Styling & Layout** | **[Tailwind CSS](https://tailwindcss.com/)** | Merancang tampilan antarmuka yang bersih, ringan, dan responsif di perangkat desktop maupun mobile. |
| **PDF Renderer & Parser** | **[PDF.js (`pdfjs-dist`)](https://mozilla.github.io/pdf.js/)** | Merender halaman dokumen PDF ke kanvas HTML5 sekaligus mengekstrak posisi, ukuran, dan jenis teks asli. |
| **PDF Modifier & Exporter** | **[pdf-lib](https://pdf-lib.js.org/)** | Memodifikasi struktur dokumen PDF asli dan menyematkan perubahan (teks, vektor, gambar, rotasi) menjadi file `.pdf` baru langsung di browser. |
| **Ikonografi** | **[Lucide React](https://lucide.dev/)** | Menyediakan koleksi ikon vektor yang tajam, ringan, dan konsisten di seluruh toolbar editor. |

---

## Lisensi & Ketentuan Penggunaan

```text
Copyright (c) 2026 Herzbay. All Rights Reserved.

NON-COMMERCIAL LICENSE (LISENSI NON-KOMERSIAL)

1. Kode sumber (source code) dalam repositori ini disediakan hanya untuk tujuan
   pembelajaran, referensi portofolio, dan penggunaan pribadi (non-komersial).
2. DILARANG KERAS memperjualbelikan, menyewakan, mendistribusikan ulang untuk
   keuntungan finansial, atau menggunakan sebagian maupun seluruh kode ini
   dalam produk/layanan komersial tanpa izin tertulis dari pengembang.
3. Segala bentuk penggunaan ulang untuk keperluan edukasi wajib menyertakan
   atribusi kepada pengembang asli.