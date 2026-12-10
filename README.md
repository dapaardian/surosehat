# SuroSehat

SuroSehat adalah aplikasi web untuk informasi layanan Puskesmas Surabaya, pendaftaran antrean pasien, pemantauan antrean, serta navigasi rute rujukan. Backend menggunakan Node.js/Express, database PostgreSQL (Supabase), autentikasi Supabase Auth, dan frontend HTML/CSS/JavaScript dengan Leaflet/OpenStreetMap.

## Latar Belakang Masalah

Berdasarkan kondisi layanan yang dihadapi warga dan petugas Puskesmas, masalah yang ingin dijawab proyek ini adalah:

- **Informasi fasilitas tidak ringkas di satu tempat.** Warga perlu mengetahui puskesmas mana yang ada di kecamatannya, alamat, kontak, serta poli yang tersedia sebelum datang.
- **Ketidakpastian antrean.** Pasien datang tanpa gambaran nomor antrean, urutan, atau perkiraan waktu layanan, sehingga waktu tunggu sulit diperkirakan.
- **Pencatatan antrean rawan tidak rapi.** Antrean perlu terhubung ke identitas pasien, puskesmas, poli, tanggal kunjungan, dan status yang jelas agar tidak tertukar.
- **Pemantauan petugas terbatas.** Admin puskesmas perlu melihat antrean sesuai wilayah tugasnya, sedangkan pengelola tingkat kota perlu melihat rekap lintas puskesmas.
- **Akses lokasi/rujukan tidak langsung.** Saat perlu rujukan, pengguna butuh bantuan melihat lokasi fasilitas dan arah rute ke rumah sakit rujukan.

## Tujuan Proyek

- Menyediakan direktori Puskesmas Surabaya yang mudah dicari berdasarkan nama, kecamatan, dan layanan.
- Memungkinkan pasien mengambil antrean secara daring dan memantau status antreannya sendiri.
- Memberikan perkiraan waktu layanan yang dihitung dari data antrean aktif dan durasi poli (bukan angka acak).
- Menyediakan panel petugas untuk memantau/mengelola antrean sesuai kewenangan puskesmas.
- Menyediakan peta lokasi fasilitas dan pencarian rute ke rumah sakit rujukan.
- Menjaga data antrean tetap konsisten (nomor urut per puskesmas+poli+tanggal, tidak ganda saat pemesanan bersamaan, tidak dipakai ulang).

## Data Aktual yang Digunakan

Data awal aplikasi menggunakan data nyata yang tercatat di sumber berikut (diringkas di `database/data-sources.md`):

| Data | Nilai aktual di proyek | Sumber |
|---|---|---|
| Cakupan puskesmas | **32 puskesmas** (`database/puskesmas-surabaya.js`) | Direktori UPTD Dinas Kesehatan Kota Surabaya (`dinkes.surabaya.go.id`) |
| Cakupan kecamatan | **31 kecamatan** (`database/districts.js`) | Statistik Sektoral Kota Surabaya Tahun 2026 (tabel fasilitas kesehatan per kecamatan) |
| Atribut puskesmas | Nama, kecamatan, alamat, telepon, koordinat (latitude/longitude) | Direktori UPTD Dinkes Surabaya; koordinat dari Buku Data Dasar Puskesmas Jawa Timur 2018/2019 |
| Rumah sakit rujukan | **3 RS**: RSUD Dr. Soetomo, RSUD Bhakti Dharma Husada, RSUD dr. Mohamad Soewandhie (alamat + koordinat) | Sumber pemetaan/dokumen resmi yang tercantum di `database/data-sources.md` |
| Layanan poli awal | Umum, Ibu dan Anak, Gigi (per puskesmas, data awal seed) | Konfigurasi awal aplikasi (`database/seed.js`) |
| Jam operasional awal | 08:00 - 12:00 (konfigurasi awal) | Konfigurasi awal aplikasi (`database/schema.sql` / `seed.js`) |

Contoh data aktual (dari seed): Puskesmas Asemrowo, Kecamatan Asemrowo, Jl. Asem Raya No. 8 Surabaya, 0315456122, koordinat (-7.251732, 112.71408).

Catatan: koordinat puskesmas berasal dari dokumen 2018/2019 sehingga perlu verifikasi lokasi terbaru sebelum penggunaan operasional. Jadwal/kuota poli adalah konfigurasi awal aplikasi dan harus disesuaikan petugas/fasilitas.

## Solusi yang Ditawarkan Aplikasi

- **Direktori puskesmas terpusat.** Pengguna dapat mencari 32 puskesmas berdasarkan nama/kecamatan/layanan dan melihat detail alamat, kontak, poli, dan kuota.
- **Pendaftaran antrean daring.** Pasien login, memilih puskesmas+poli+tanggal, mengisi data diri, lalu mendapat nomor antrean yang disimpan di database.
- **Nomor antrean konsisten.** Nomor dibuat server-side (transaksi + lock counter per puskesmas+poli+tanggal), berurutan, aman saat pemesanan bersamaan, dan tidak dipakai ulang.
- **Perkiraan waktu transparan.** Waktu mulai patokan 08:00 (Asia/Jakarta); estimasi dihitung dari jumlah antrean aktif di depan pasien ? durasi poli. Status dibatalkan/dilewati/selesai tidak dihitung sebagai antrean di depan.
- **Pemantauan dua peran.** Admin melihat/mengelola antrean puskesmas yang ditugaskan; superadmin melihat seluruh puskesmas. Data ditampilkan dari database (bukan data contoh).
- **Riwayat dan pembatalan.** Pasien dapat melihat/membatalkan antreannya; antrean batal/kedaluwarsa tidak ditampilkan sebagai antrean aktif.
- **Peta dan rute rujukan.** Lokasi puskesmas/RS ditampilkan di peta Leaflet; rute dihitung lewat OSRM dan dipilih dengan algoritma Dijkstra (Graph) di sisi server.
- **Keamanan data dasar.** Auth Supabase, role-based access, NIK disamarkan pada tampilan/API admin, validasi input server-side.

## Fitur Utama

### Pasien
- Masuk/daftar akun pasien (Supabase Auth).
- Melihat daftar Puskesmas Surabaya beserta kecamatan, alamat, kontak, dan poli.
- Melihat detail poli dan kuota layanan.
- Mengambil antrean dengan data pasien (nama lengkap, NIK, nomor HP, tanggal kunjungan).
- Melihat **Antrean saya** (nomor antrean, puskesmas, poli, tanggal, status, perkiraan waktu).
- Membatalkan antrean berstatus `Menunggu`.
- Melihat peta lokasi Puskesmas/rumah sakit rujukan dan mencari rute.

### Petugas (Admin / Superadmin)
- Panel operasional untuk memantau antrean pasien (bukan mengambil antrean).
- Filter antrean berdasarkan tanggal (`Hari ini & mendatang`, `Hari ini`, `Semua tanggal`, atau tanggal tertentu) dan puskesmas (sesuai kewenangan).
- Melihat data antrean: nama pasien, nomor antrean, puskesmas, poli, tanggal kunjungan, status.
- Melihat daftar pasien terdaftar beserta rincian antreannya (NIK disamarkan).
- Mengubah status antrean sesuai alur (`Menunggu -> Dipanggil/Dilewati`, `Dipanggil -> Sedang Dilayani/Dilewati`, `Sedang Dilayani -> Selesai`).
- Mengatur kuota poli per puskesmas dan membatalkan perubahan kuota terakhir (undo).
- **Admin**: hanya data/aksi untuk puskesmas yang ditugaskan (`puskesmas_id` akun).
- **Superadmin**: dapat melihat/mengelola seluruh puskesmas.

## Teknologi

- **Backend**: Node.js, Express
- **Database**: PostgreSQL Supabase (`pg`)
- **Auth**: Supabase Auth (`@supabase/supabase-js`)
- **Frontend**: HTML, CSS, JavaScript (SPA sederhana), Bootstrap Icons, Google Fonts
- **Peta/Rute**: Leaflet, OpenStreetMap tile, OSRM (routing)
- **Testing**: Node test runner (`node --test`)

## Struktur Proyek

```text
.
??? app.js                      # Server Express + API + auth + logika antrean
??? config/
?   ??? database.js             # Koneksi PostgreSQL (pg Pool) + helper transaksi
??? database/
?   ??? schema.sql              # Skema tabel, trigger auth, RLS, indeks
?   ??? setup.js                # Menjalankan schema.sql ke database
?   ??? seed.js                 # Isi data awal (wilayah, puskesmas, poli, RS, akun demo)
?   ??? puskesmas-surabaya.js   # Data sumber puskesmas
?   ??? districts.js            # Data kecamatan
?   ??? data-sources.md         # Catatan sumber data
??? services/
?   ??? structureService.js     # Pemakaian struktur data (Stack/Queue/Tree/Graph/dll)
??? structures/
?   ??? Stack.js                # Stack (LIFO) untuk undo kuota admin
?   ??? Queue.js                # Queue (FIFO) untuk urutan pemanggilan antrean
?   ??? LinkedList.js           # Linked list untuk direktori fasilitas
?   ??? Tree.js                 # Tree hierarki wilayah -> puskesmas
?   ??? Graph.js                # Graph + Dijkstra untuk rute terpendek
?   ??? Recursive.js            # Fungsi rekursif pendukung tree/direktori
??? public/
?   ??? index.html              # UI utama (halaman auth + app)
?   ??? js/app.js               # Logika frontend SPA
?   ??? css/app.css             # Styling utama
??? tests/
?   ??? structures.test.js      # Test struktur data
??? docs/
?   ??? naskah-tree-graph-2-menit.md
??? .env.example
??? SUPABASE-SETUP.md
??? package.json
```

## Prasyarat

- Node.js 18+ (disarankan sesuai `engines`)
- Akun/project Supabase
- Koneksi database PostgreSQL Supabase (`DATABASE_URL`)

## Instalasi dan Menjalankan

1. Install dependensi:
   ```bash
   npm install
   ```
2. Salin file environment:
   ```bash
   cp .env.example .env
   ```
   (Windows PowerShell: `Copy-Item .env.example .env`)
3. Isi `.env` dengan nilai dari project Supabase Anda.
4. Siapkan skema + data awal:
   ```bash
   npm run setup
   ```
   Perintah ini menjalankan `database/setup.js` lalu `database/seed.js`.
5. Jalankan aplikasi:
   ```bash
   npm start
   ```
   Mode development (auto-reload):
   ```bash
   npm run dev
   ```
6. Buka `http://localhost:3000`.

## Konfigurasi Environment

Contoh `.env`:

```env
PORT=3000

SUPABASE_URL=https://PROJECT_REF.supabase.co
SUPABASE_ANON_KEY=your-anon-public-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

DATABASE_URL=postgresql://postgres.PROJECT_REF:PASSWORD@aws-0-REGION.pooler.supabase.com:5432/postgres
# DATABASE_SSL=false
```

Keterangan:
- `SUPABASE_URL` + `SUPABASE_ANON_KEY`: dipakai frontend untuk login/register Supabase Auth.
- `SUPABASE_SERVICE_ROLE_KEY`: dipakai seed untuk membuat/menyelaraskan akun demo (jangan diekspos ke frontend).
- `DATABASE_URL`: koneksi PostgreSQL Supabase untuk backend (`pg`).
- `DATABASE_SSL`: default SSL aktif saat `DATABASE_URL` ada; set `false` bila diperlukan untuk lingkungan lokal tertentu.

## Akun Demo (Seeder)

Seeder membuat/menyelaraskan akun demo berikut (password awal sama):

| Role | Email | Password awal |
|---|---|---|
| Pasien | `pasien@akun.surosehat.local` | `SuroSehat123!` |
| Admin | `admin@akun.surosehat.local` | `SuroSehat123!` |
| Superadmin | `superadmin@akun.surosehat.local` | `SuroSehat123!` |

Catatan:
- Jalankan `npm run seed` untuk membuat/menyelaraskan akun demo dan data referensi.
- Ganti password demo sebelum penggunaan non-pengembangan.
- Jangan menaruh service role key di frontend/log publik.

## Autentikasi dan Otorisasi

- Frontend login/register lewat Supabase Auth (`signInWithPassword`, `signUp`, `signOut`).
- Token akses dikirim ke backend sebagai `Authorization: Bearer <token>`.
- Backend memverifikasi token ke Supabase Auth, lalu memuat profil/role dari tabel `public.users`.
- Trigger `on_auth_user_created` membuat profil `public.users` (default role `pasien`) saat akun Auth baru dibuat.
- RLS aktif pada tabel. Penulisan data layanan dilakukan backend melalui koneksi database server.

Role:
- `pasien`: ambil antrean dan lihat antrean milik sendiri.
- `admin`: kelola antrean/kuota pasien untuk puskesmas yang ditugaskan.
- `superadmin`: akses seluruh puskesmas.

## Alur Antrean (Ringkas)

- Pasien memilih puskesmas + poli + tanggal, lalu mengisi nama/NIK/nomor HP.
- Server memvalidasi input (NIK 16 digit, format nomor HP Indonesia, tanggal valid).
- Nomor antrean dibuat di server dalam transaksi database:
  - Mengunci counter per kombinasi `puskesmas_id + poli_id + tanggal` (`antrean_counter`).
  - Nomor = `max(counter.last_nomor, max(nomor antrean yang pernah terbit pada kombinasi sama)) + 1`.
  - Nomor yang sudah terbit tidak dipakai ulang (termasuk antrean `Dibatalkan`).
  - Aman untuk pemesanan bersamaan (race condition dicegah dengan lock/transaksi).
- Perkiraan waktu:
  - Patokan jam mulai layanan `08:00` (zona `Asia/Jakarta`).
  - `di_depan` dihitung dari antrean aktif (`Menunggu`, `Dipanggil`, `Sedang Dilayani`) pada puskesmas+poli+tanggal yang sama dengan nomor lebih kecil.
  - Antrean `Dibatalkan`, `Dilewati`, `Selesai` tidak menambah waktu tunggu.
  - Jika durasi poli tersedia: perkiraan = `08:00 + di_depan * durasi_menit`.
  - Jika durasi tidak tersedia: perkiraan jam tidak dikarang.
- NIK tidak ditampilkan penuh di UI; API admin/pasien menampilkan NIK tersamar.

## API (Ringkas)

### Publik / Auth
- `GET /api/config` - konfigurasi Supabase publik untuk frontend
- `GET /api/me` - profil user dari token (jika login)
- `GET /api/facilities` - daftar puskesmas + ringkasan kecamatan
- `GET /api/facilities/:id` - detail puskesmas + poli/kuota hari ini
- `GET /api/hospitals` - daftar rumah sakit rujukan
- `GET /api/routes?facility=...&hospital=...` - rute/jarak (OSRM + Graph/Dijkstra)

### Pasien (login)
- `POST /api/queues` - buat antrean
- `POST /api/queues/:id/cancel` - batalkan antrean milik sendiri (jika masih `Menunggu`)
- `GET /api/queues/mine` - daftar antrean milik user login

### Admin / Superadmin (login + role)
- `GET /api/queues/today?date=today|upcoming|all|YYYY-MM-DD&puskesmas_id=...` - daftar antrean (scoped)
- `PATCH /api/queues/:id/status` - ubah status antrean (validasi alur + scope)
- `GET /api/dashboard` - ringkasan operasional
- `GET /api/admin/facilities` - daftar puskesmas yang boleh dikelola
- `GET /api/admin/patients` - daftar pasien + rincian antrean (NIK tersamar)
- `POST /api/admin/facilities/:id/quota` - ubah kuota poli
- `POST /api/admin/undo` - batalkan perubahan kuota terakhir

## Struktur Data yang Digunakan

- `structures/Stack.js` (`Stack`): menyimpan riwayat perubahan kuota admin (LIFO) untuk fitur undo.
- `structures/Queue.js` (`Queue`): FIFO untuk memastikan pasien dipanggil sesuai urutan nomor menunggu.
- `structures/LinkedList.js` (`LinkedList`): membantu membangun direktori fasilitas dari data query.
- `structures/Tree.js` (`Tree`, `TreeNode`): menyusun hierarki `Surabaya -> Kecamatan -> Puskesmas`.
- `structures/Recursive.js`: traversal/rekursif untuk hitung dan ambil data berdasarkan cabang tree.
- `structures/Graph.js` (`Graph`): menyimpan node/edge berbobot dan menjalankan Dijkstra untuk memilih rute terpendek.
- `services/structureService.js`: menghubungkan struktur data di atas ke kebutuhan aplikasi.

Penjelasan naratif Tree/Graph tersedia di `docs/naskah-tree-graph-2-menit.md`.

## Testing

Jalankan test:

```bash
npm test
```

Test saat ini berfokus pada struktur data (`tests/structures.test.js`).

## Data dan Sumber

- Data puskesmas/wilayah/rumah sakit awal di-seed dari file di folder `database/`.
- Sumber dan catatan data ada di `database/data-sources.md`.
- Jadwal/kuota poli di seed adalah data awal aplikasi dan perlu disesuaikan untuk penggunaan operasional nyata.

## Catatan Penting / Batasan

- Konfirmasi email, SMTP, rate limit, dan hardening produksi perlu dikonfigurasi sebelum dipakai publik.
- OSRM publik dipakai untuk rute; ketersediaan layanan eksternal dapat memengaruhi fitur rute.
- Navigasi/rute bersifat bantuan informasi, bukan pengganti keputusan medis/rujukan resmi.
- Jika port 3000 sudah dipakai (`EADDRINUSE`), hentikan proses yang memakai port tersebut atau jalankan dengan `PORT` lain.

## Lisensi

Belum ditentukan (tambahkan lisensi jika proyek akan dipublikasikan).
