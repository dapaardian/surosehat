# SuroSehat

Aplikasi informasi antrean dan navigasi layanan Puskesmas Surabaya. Backend Node.js/Express, MySQL (`mysql2`), UI HTML/CSS/JavaScript, Leaflet/OpenStreetMap. Struktur data diterapkan pada proses antrean, pengelolaan fasilitas, hierarki wilayah, undo admin, dan perhitungan jalur.

## Menjalankan aplikasi

1. Pasang Node.js 18+ dan MySQL 8+.
2. Salin `.env.example` menjadi `.env`, lalu sesuaikan kredensial MySQL dan `SESSION_SECRET`.
3. Pasang dependensi: `npm install`.
4. Buat database, tabel, dan data awal sekaligus: `npm run setup`.
5. Jalankan: `npm start`, lalu buka `http://localhost:3000`.
6. Jalankan tes struktur data: `npm test`.

Akun awal lokal (kata sandi awal seluruhnya `SuroSehat123!`):

- Pasien: `pasien@akun.surosehat.local`
- Admin: `admin@akun.surosehat.local`
- Administrator kota: `superadmin@akun.surosehat.local`

Ganti kata sandi awal dan secret sesi sebelum dipakai untuk layanan publik. Server saat ini menyimpan sesi melalui MemoryStore; untuk deployment gunakan session store persisten.

## Implementasi struktur data

- `structures/Stack.js`: LIFO menyimpan jejak perubahan kuota; petugas dapat membatalkan perubahan terakhir dan sistem memeriksa konflik sebelum memulihkan data.
- `structures/Queue.js`: FIFO menentukan pasien berikutnya yang boleh dipanggil dari antrean MySQL.
- `structures/LinkedList.js`, `structures/Tree.js`, dan `structures/Recursive.js`: membentuk direktori Puskesmas yang dikelompokkan per kecamatan dan menghitung jumlah fasilitas untuk filter pencarian.
- `structures/Graph.js`: graf alternatif rute OSRM; Dijkstra memilih rute jalan dengan jarak terpendek dari pilihan yang dikembalikan layanan rute.

## Data dan batas informasi

Seeder mengisi nama, kecamatan, alamat, dan telepon Puskesmas berdasarkan direktori UPTD Dinas Kesehatan Kota Surabaya. Koordinat titik Puskesmas berasal dari Buku Data Dasar Puskesmas Jawa Timur 2019 dan ditampilkan pada peta; verifikasi lokasi terbaru dianjurkan sebelum pemakaian operasional. Sumber dicatat di `database/data-sources.md`. Jadwal, kuota, dan layanan poli adalah konfigurasi awal aplikasi dan harus disesuaikan oleh fasilitas sebelum dipakai untuk pelayanan nyata. OSRM digunakan untuk rute jalan jika titik tujuan tersedia dan layanan aktif. Navigasi membantu menemukan lokasi dan tidak menggantikan proses rujukan tenaga kesehatan.

## Catatan cakupan

Fitur tersedia: beranda yang berbeda setelah login, registrasi/login pasien dan petugas, direktori fasilitas dengan filter kecamatan, peta Puskesmas, detail poli dan kontak, pemesanan antrean dengan tanggal, riwayat dan pembatalan antrean pasien, panel petugas untuk memanggil pasien sesuai FIFO, pengaturan kuota, pembatalan perubahan terakhir, dan pencarian rute jalan.

Sebelum digunakan sebagai layanan operasional, siapkan session store persisten, perlindungan CSRF dan rate limit, jadwal/hari libur dan kapasitas poli yang ditetapkan masing-masing fasilitas, pengelolaan akun/fasilitas, serta data dan kredensial resmi. Jika jadwal belum tersedia untuk tanggal yang dipilih, aplikasi menggunakan kapasitas konfigurasi awal 30 pasien; ubah sesuai kebijakan fasilitas.
