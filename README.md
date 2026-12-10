# SuroSehat

SuroSehat adalah aplikasi web layanan Puskesmas Surabaya untuk melihat informasi fasilitas, mengambil antrean daring, memantau antrean, dan mencari rute rujukan.

## Masalah

- **Informasi puskesmas tersebar.** Warga sulit melihat dengan cepat daftar puskesmas, kecamatan, alamat, kontak, dan poli yang tersedia.
- **Antrean tidak pasti.** Pasien datang tanpa kepastian nomor antrean, urutan, dan perkiraan waktu layanan.
- **Pengelolaan antrean rawan tidak rapi.** Data antrean harus terhubung dengan pasien, puskesmas, poli, tanggal, dan status yang benar agar tidak tertukar.
- **Pemantauan petugas terbatas.** Admin puskesmas perlu memantau antrean sesuai wilayah tugasnya, sedangkan superadmin perlu memantau seluruh puskesmas.
- **Akses rujukan kurang praktis.** Pengguna butuh bantuan melihat lokasi fasilitas dan rute ke rumah sakit rujukan.

Data awal proyek ini menggunakan data aktual: **32 puskesmas** di **31 kecamatan** Surabaya (nama, kecamatan, alamat, telepon, koordinat) serta **3 rumah sakit rujukan** (RSUD Dr. Soetomo, RSUD Bhakti Dharma Husada, RSUD dr. Mohamad Soewandhie). Sumber data dicatat di `database/data-sources.md`.

## Tujuan

- Menyediakan direktori Puskesmas Surabaya yang mudah dicari.
- Memudahkan pasien mengambil dan memantau antrean secara daring.
- Memberikan perkiraan waktu layanan berdasarkan data antrean aktif dan durasi poli.
- Membantu admin/superadmin memantau dan mengelola antrean sesuai kewenangan.
- Menyediakan peta lokasi fasilitas dan rute ke rumah sakit rujukan.

## Solusi

SuroSehat menjawab masalah di atas dengan:

- **Direktori fasilitas.** Menampilkan 32 puskesmas Surabaya lengkap dengan kecamatan, alamat, kontak, dan poli.
- **Antrean daring.** Pasien login, memilih puskesmas + poli + tanggal, lalu mendapat nomor antrean yang tersimpan di database.
- **Nomor antrean konsisten.** Nomor dibuat di server (transaksi/lock per puskesmas + poli + tanggal), berurutan, aman saat pemesanan bersamaan, dan tidak dipakai ulang.
- **Perkiraan waktu jelas.** Patokan mulai layanan 08:00 (Asia/Jakarta). Perkiraan = `08:00 + jumlah antrean aktif di depan ? durasi poli`. Status Dibatalkan/Dilewati/Selesai tidak dihitung sebagai antrean di depan.
- **Panel petugas sesuai peran.** Admin hanya mengelola puskesmas yang ditugaskan; superadmin dapat memantau seluruh puskesmas. NIK ditampilkan tersamar.
- **Peta dan rute rujukan.** Lokasi ditampilkan dengan Leaflet/OpenStreetMap; rute OSRM dipilih menggunakan Graph + Dijkstra.
- **Akses aman dasar.** Login Supabase Auth, pembatasan role, validasi input, dan RLS/pemisahan akses data.

## Cara Menjalankan Aplikasi

### Prasyarat
- Node.js 18+
- Project Supabase (URL, anon key, service role key, dan `DATABASE_URL` PostgreSQL)

### Langkah
1. Install dependensi:
   ```bash
   npm install
   ```
2. Salin environment:
   ```bash
   cp .env.example .env
   ```
   (Windows PowerShell: `Copy-Item .env.example .env`)
3. Isi `.env`:
   ```env
   PORT=3000
   SUPABASE_URL=https://PROJECT_REF.supabase.co
   SUPABASE_ANON_KEY=your-anon-public-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   DATABASE_URL=postgresql://postgres.PROJECT_REF:PASSWORD@aws-0-REGION.pooler.supabase.com:5432/postgres
   ```
4. Siapkan skema dan data awal:
   ```bash
   npm run setup
   ```
5. Jalankan aplikasi:
   ```bash
   npm start
   ```
   Mode development:
   ```bash
   npm run dev
   ```
6. Buka `http://localhost:3000`.

### Akun demo (setelah seed)
| Role | Email | Password |
|---|---|---|
| Pasien | `pasien@akun.surosehat.local` | `SuroSehat123!` |
| Admin | `admin@akun.surosehat.local` | `SuroSehat123!` |
| Superadmin | `superadmin@akun.surosehat.local` | `SuroSehat123!` |

## Penjelasan Struktur Data

Proyek ini menerapkan beberapa struktur data sesuai kebutuhan fitur:

- **Tree (`structures/Tree.js`)**  
  Menyimpan data hierarki `Kota Surabaya -> Kecamatan -> Puskesmas`. `TreeNode` menyimpan `id`, `name`, `type`, `data`, dan `children`. Fungsi utamanya: `insertNode` (menambah node), `searchNode` (mencari node), `deleteNode` (menghapus node), `findChildren` (ambil anak), `preorderTraversal`/`postorderTraversal` (penelusuran), `displayTree` dan `depth` (tampilkan kedalaman). Tree dipakai untuk mengelompokkan puskesmas per kecamatan.

- **Graph (`structures/Graph.js`)**  
  Menyimpan jaringan titik (vertex) dan hubungan berbobot (edge) dengan adjacency list (`Map`). Fungsi utamanya: `addVertex`, `addEdge` (bobot harus non-negatif, default dua arah), `removeEdge/removeVertex`, `getNeighbors`, `displayGraph`, dan `dijkstra(start, end)`. Dijkstra dipakai untuk mencari rute terpendek (`path` dan `distance`) pada fitur rute rujukan.

- **Stack (`structures/Stack.js`)**  
  Struktur LIFO untuk menyimpan riwayat perubahan kuota admin. Perubahan terakhir bisa dibatalkan lewat fitur undo.

- **Queue (`structures/Queue.js`)**  
  Struktur FIFO untuk menjaga urutan pemanggilan antrean pasien sesuai nomor/urutan masuk yang valid.

- **LinkedList (`structures/LinkedList.js`)**  
  Digunakan untuk membangun/mengolah daftar direktori fasilitas secara berurutan.

- **Recursive (`structures/Recursive.js`)**  
  Fungsi rekursif pendukung pengolahan Tree/direktori, misalnya menghitung jumlah fasilitas dalam cabang wilayah.

Implementasi pemakaiannya dirangkai di `services/structureService.js` dan dipakai oleh endpoint aplikasi di `app.js`.
