# Catatan sumber data wilayah dan fasilitas

Diperiksa pada 1 Desember 2026.

- Daftar 31 kecamatan mengikuti *Statistik Sektoral Kota Surabaya Tahun 2026*, tabel fasilitas kesehatan per kecamatan (angka tahun 2025): https://satudata.surabaya.go.id/validasi/files/sektoral/2026/3-Bab%20III%20Penduduk%20dan%20Tenaga%20Kerja.pdf
- Direktori UPTD resmi Dinas Kesehatan mencantumkan nama, kecamatan, kelurahan, alamat, dan nomor telepon: https://dinkes.surabaya.go.id/portal_dinkes/uptd
- Profil resmi Puskesmas Benowo: https://dinkes.surabaya.go.id/portal_dinkes/d/pkm_benowo/dokumen
- Dataset Dinas Kesehatan *Jumlah Puskesmas Kota Surabaya* menyediakan nama, alamat, kelurahan, dan wilayah kerja; diperbarui 6 Agustus 2026: https://opendata.surabaya.go.id/kumpulan_dataset/1700-5326-156
- Resource CSV: https://opendata.surabaya.go.id/dataset/resource/1700-5326-156/f081595b-7b44-4d97-b864-4c751aec619d
- Koordinat fasilitas Puskesmas: *Data Dasar Puskesmas Jawa Timur 2018/2019* (dokumen tabel koordinat): https://id.scribd.com/document/518912840/Buku-Data-Dasar-PKM-JATIM-2019
- Koordinat RSUD Dr. Soetomo: Sistem Informasi Nama Rupabumi BIG, data hasil survei toponim: https://sinar.big.go.id/Pencarian/Detail/12564
- Koordinat RSUD Bhakti Dharma Husada: sumber pemetaan fasilitas: https://www.findlatitudeandlongitude.com/l/RSUD%2BBhakti%2BDharma%2BHusada%2C%2BSememi%2C%2BSurabaya%2C%2BSurabaya%2C%2BEast%2BJava%2C%2BIndonesia/7690245/
- Koordinat RSUD dr. Mohamad Soewandhie: laporan proyek UPN Veteran Jawa Timur (alamat dan titik koordinat proyek): https://repository.upnjatim.ac.id/3435/2/1.PDF

Seed awal fasilitas memakai nama dan informasi kontak dari direktori UPTD di atas serta koordinat dari daftar Puskesmas Jawa Timur 2018/2019. Karena koordinat lebih lama daripada direktori nama/alamat saat ini, lokasi pin perlu dikonfirmasi ke fasilitas sebelum digunakan untuk navigasi operasional. Nama kecamatan mengikuti lokasi yang dicantumkan Dinas Kesehatan. Jadwal dan kuota poli yang dibuat oleh seeder adalah konfigurasi awal aplikasi, bukan jadwal resmi fasilitas, dan perlu disesuaikan melalui admin sebelum dipakai operasional.
