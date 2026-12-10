# Panduan Setup Supabase untuk SuroSehat

Panduan ini berisi semua langkah manual yang harus Anda kerjakan. Seluruh kode aplikasi sudah dimigrasikan ke PostgreSQL Supabase dan Supabase Auth.

## Ringkasan arsitektur baru

- **Database**: PostgreSQL Supabase, diakses backend melalui `DATABASE_URL` dengan driver `pg`.
- **Auth**: Supabase Auth di browser (`signUp`, `signInWithPassword`, `signOut`). Backend memverifikasi Bearer token lewat Supabase Auth.
- **Profil & role**: tabel `public.users` (uuid yang terhubung ke `auth.users`), role `pasien`, `admin`, atau `superadmin`.
- **Keamanan**: RLS aktif; penulisan data hanya lewat backend. Service role key hanya dipakai seeder, tidak pernah dikirim ke browser.

## Langkah 1 - Buat project Supabase

1. Buka https://supabase.com/dashboard dan masuk.
2. Klik **New project**.
3. Isi nama project (mis. `SuroSehat`), pilih region **Singapore** (terdekat untuk Indonesia), dan buat **Database Password** yang kuat. Simpan password ini.
4. Tunggu hingga project selesai provisioning.

## Langkah 2 - Atur autentikasi email

1. Buka **Authentication > Sign In / Providers > Email**.
2. Matikan **Confirm email** untuk development/demo, lalu simpan.
3. Jika tersedia, atur **Minimum password length** menjadi `8`.
4. Buka **Authentication > URL Configuration**:
   - **Site URL**: `http://localhost:3000`
   - **Redirect URLs**: tambahkan `http://localhost:3000/**`

Saat production, aktifkan kembali **Confirm email** dan atur SMTP kustom sebelum go-live.

## Langkah 3 - Ambil kredensial

Salin empat nilai berikut dari dashboard:

1. **Project URL** dan **anon public key**
   - Buka **Project Settings > API** (atau **API Keys**).
   - Salin **Project URL** dan **anon public** key.
2. **service_role key**
   - Masih di **Project Settings > API / API Keys**, salin **service_role** key.
   - Kunci ini rahasia. Jangan taruh di frontend dan jangan commit ke git.
3. **Connection string PostgreSQL**
   - Klik tombol **Connect** di atas dashboard atau buka **Project Settings > Database**.
   - Pilih tab **Session pooler** (port `5432`) agar kompatibel IPv4. Jika koneksi langsung `db.<project-ref>.supabase.co` tersedia dan mendukung IPv4 di project Anda, itu juga bisa.
   - Salin URI seperti:
     ```
     postgresql://postgres.PROJECT_REF:PASSWORD@aws-0-REGION.pooler.supabase.com:5432/postgres
     ```
   - Ganti `PASSWORD` dengan database password dari Langkah 1. Jika password mengandung karakter khusus (`@`, `#`, `%`, dan sebagainya), URL-encode dulu.

## Langkah 4 - Isi file `.env`

Dari root project:

```powershell
Copy-Item .env.example .env
notepad .env
```

Isi menjadi:

```dotenv
PORT=3000

SUPABASE_URL=https://PROJECT_REF.supabase.co
SUPABASE_ANON_KEY=anon-public-key-anda
SUPABASE_SERVICE_ROLE_KEY=service-role-key-anda

DATABASE_URL=postgresql://postgres.PROJECT_REF:PASSWORD@aws-0-REGION.pooler.supabase.com:5432/postgres
# DATABASE_SSL=false
```

Catatan:

- `DATABASE_SSL=false` hanya untuk PostgreSQL lokal tanpa SSL. Untuk Supabase biarkan baris itu tetap dikomentari.
- File `.env` sudah masuk `.gitignore`.

## Langkah 5 - Pasang dependensi

```powershell
npm install
```

Jika PowerShell memblokir `npm.ps1`, gunakan `npm.cmd install`.

## Langkah 6 - Jalankan semua SQL

Seluruh SQL yang dibutuhkan ada di **`database/schema.sql`**. File itu membuat tabel, trigger auth, RLS, dan policy. Jalankan **seluruh isi file**, jangan sebagian.

Pilih salah satu cara:

**Cara A - SQL Editor (disarankan untuk pemula)**

1. Buka **SQL Editor > New query** di dashboard Supabase.
2. Salin seluruh isi `database/schema.sql`.
3. Klik **Run**.

**Cara B - Terminal**

```powershell
npm run setup
```

Perintah ini mengeksekusi `database/schema.sql` melalui `DATABASE_URL`, lalu langsung menjalankan seeder. Artinya Langkah 7 ikut selesai dan boleh dilewati. Jika ingin schema saja tanpa seed, jalankan `node database/setup.js`.

Yang dibuat oleh SQL tersebut:

- `public.wilayah`, `public.puskesmas`, `public.users`, `public.poli`, `public.jadwal_poli`, `public.antrean`, `public.rumah_sakit`, `public.aktivitas_admin`, `public.kunjungan`.
- Trigger `on_auth_user_created` yang otomatis membuat profil `public.users` ber-role `pasien` saat ada pendaftaran Supabase Auth.
- RLS dan policy baca publik untuk tabel direktori, serta policy baca data sendiri untuk `users` dan `antrean`.

## Langkah 7 - Isi data awal dan akun demo

Lewati langkah ini jika Anda memakai `npm run setup` pada Langkah 6.

```powershell
npm run seed
```

Seeder akan:

- Mengisi 31 kecamatan dan seluruh data Puskesmas dari `database/puskesmas-surabaya.js`.
- Membuat 3 poli dan jadwal kuota awal untuk setiap Puskesmas.
- Mengisi 3 rumah sakit rujukan.
- Membuat 3 akun demo lewat Supabase Admin API dengan kata sandi `SuroSehat123!`.

Akun demo:

| Peran | Email | Kata sandi |
| --- | --- | --- |
| Pasien | `pasien@akun.surosehat.local` | `SuroSehat123!` |
| Admin Puskesmas Benowo | `admin@akun.surosehat.local` | `SuroSehat123!` |
| Superadmin | `superadmin@akun.surosehat.local` | `SuroSehat123!` |

Jika `SUPABASE_SERVICE_ROLE_KEY` kosong, seeder tetap mengisi data fasilitas tetapi melewati pembuatan akun demo.

## Langkah 8 - Jalankan aplikasi

```powershell
npm start
```

Buka http://localhost:3000.

## Langkah 9 - Verifikasi

Di browser:

1. Daftar akun pasien baru, lalu pastikan langsung bisa masuk.
2. Ambil antrean, cek ringkasan pasien, lalu batalkan antrean.
3. Masuk sebagai `admin@akun.surosehat.local`, panggil antrean sesuai FIFO, ubah kuota, lalu coba **Batalkan perubahan terakhir**.
4. Masuk sebagai `superadmin@akun.surosehat.local` dan pastikan seluruh fasilitas terlihat.
5. Cek peta dan pencarian rute.

Verifikasi data lewat SQL Editor:

```sql
select
  (select count(*) from public.puskesmas) as puskesmas,
  (select count(*) from public.poli) as poli,
  (select count(*) from public.jadwal_poli) as jadwal,
  (select count(*) from public.rumah_sakit) as rumah_sakit,
  (select count(*) from public.users) as pengguna;

select email, role, puskesmas_id from public.users order by role, email;

select tgname from pg_trigger where tgname = 'on_auth_user_created';
```

## SQL manual yang sering dibutuhkan

Jalankan di **SQL Editor**.

Jadikan akun (yang sudah mendaftar lewat aplikasi) sebagai admin sebuah Puskesmas:

```sql
update public.users
set role = 'admin',
    puskesmas_id = (select id from public.puskesmas where nama = 'Puskesmas Benowo')
where email = 'petugas@contoh.com';
```

Jadikan akun sebagai superadmin:

```sql
update public.users
set role = 'superadmin', puskesmas_id = null
where email = 'admin.kota@contoh.com';
```

Kembalikan akun menjadi pasien:

```sql
update public.users
set role = 'pasien', puskesmas_id = null
where email = 'akun@contoh.com';
```

Lihat antrean hari ini:

```sql
select a.id, a.nomor, a.status, u.nama as pasien, p.nama as puskesmas, po.nama as poli
from public.antrean a
join public.users u on u.id = a.user_id
join public.puskesmas p on p.id = a.puskesmas_id
join public.poli po on po.id = a.poli_id
where a.tanggal = current_date
order by a.puskesmas_id, a.poli_id, a.nomor;
```

Reset total database (hapus semua data, lalu ulangi Langkah 6 dan 7):

```sql
drop table if exists
  public.kunjungan,
  public.aktivitas_admin,
  public.antrean,
  public.jadwal_poli,
  public.poli,
  public.users,
  public.rumah_sakit,
  public.puskesmas,
  public.wilayah
cascade;

drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();
```

Akun di Supabase Auth tidak ikut terhapus oleh SQL di atas. Hapus lewat **Authentication > Users** jika ingin mengulang dari nol.

## Troubleshooting

| Gejala | Penyebab | Solusi |
| --- | --- | --- |
| Frontend menampilkan "Supabase belum dikonfigurasi" | `SUPABASE_URL`/`SUPABASE_ANON_KEY` kosong | Isi `.env`, lalu restart `npm start` |
| Login: "Invalid login credentials" | Password salah atau akun belum ada | Cek **Authentication > Users**, reset password lewat dashboard |
| Login: "Email not confirmed" | Konfirmasi email masih aktif | Matikan **Confirm email** atau klik tautan di email |
| Registrasi tidak membuat profil | Trigger belum dijalankan | Jalankan ulang seluruh `database/schema.sql` |
| `password authentication failed` | `DATABASE_URL` salah atau password belum URL-encode | Salin ulang connection string dari dashboard |
| `getaddrinfo ENOTFOUND` atau error IPv6 | Memakai koneksi langsung yang hanya IPv6 | Gunakan **Session pooler** port `5432` |
| `relation "public.users" does not exist` | SQL schema belum dijalankan | Jalankan Langkah 6 |
| `permission denied for table ...` | `DATABASE_URL` memakai user yang salah | Gunakan user `postgres.<project-ref>` dari Session pooler |
| Seed: error service role | `SUPABASE_SERVICE_ROLE_KEY` salah/kosong | Salin service_role key dengan benar |
| Project tidak merespons setelah lama idle | Free tier Supabase di-pause | Restore project dari dashboard |
| Sesi berakhir terus | Token kedaluwarsa/refresh gagal | Login ulang; pastikan browser mengizinkan localStorage |
| Perubahan kode schema tidak terlihat | `create table if not exists` tidak mengubah tabel lama | Ikuti SQL reset di atas, lalu jalankan schema dan seed lagi |

## Catatan untuk production

- Aktifkan kembali **Confirm email**, atur SMTP kustom, dan batasi redirect URL.
- Ganti kata sandi seluruh akun demo atau hapus akun demo.
- Jangan pernah memakai service_role key di frontend. Frontend hanya memakai anon key yang diambil dari `/api/config`.
- Backend saat ini terhubung sebagai pemilik database, sehingga RLS tidak membatasi backend. Jika ingin RLS juga membatasi backend, buat role PostgreSQL khusus dengan hak terbatas dan ganti `DATABASE_URL`.
- Aktifkan backup dan pantau penggunaan di dashboard Supabase.

## Jika ingin mempertahankan akun pengguna MySQL lama

Seeder hanya membuat ulang akun demo. Akun pengguna nyata dari MySQL tidak bisa dipindahkan otomatis karena password lama disimpan sebagai hash bcrypt di tabel `users`. Supabase Auth mendukung impor bcrypt melalui Admin API (`password_hash`), tetapi langkah ini membutuhkan skrip khusus dan kredensial database lama. Jika Anda membutuhkannya, beri tahu saya dan saya buatkan skrip impornya.
