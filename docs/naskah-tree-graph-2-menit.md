# Naskah (?2 Menit): Penjelasan `structures/Tree.js` dan `structures/Graph.js`

Assalamualaikum warahmatullahi wabarakatuh. Pada kesempatan ini saya akan menjelaskan dua struktur data yang kami buat sendiri di proyek SuroSehat, yaitu Tree pada `structures/Tree.js` dan Graph pada `structures/Graph.js`. Keduanya dipakai agar data di aplikasi tersusun rapi dan mudah diolah.

Pertama, `Tree.js`. Di file ini ada dua class, yaitu `TreeNode` dan `Tree`. `TreeNode` adalah satu simpul data. Setiap node menyimpan `id`, `name`, `type`, dan `data`, serta punya `children` untuk menampung anak-anaknya. Class `Tree` menyimpan satu `root` sebagai akar. Saat tree dibuat, root langsung diisi node "Kota Surabaya", jadi seluruh data bercabang dari kota ini.

Untuk menambah data, kami memakai `insertNode(parentId, node)`. Fungsinya mencari induk dengan `searchNode(parentId)`, lalu memasukkan node baru ke `children` induk tersebut. `searchNode` menelusuri tree dari root ke anak-anaknya sampai id yang dicari ditemukan. Jika data perlu dihapus, `deleteNode` mencari node lalu mengeluarkannya dari daftar anak. Ada juga `findChildren` untuk mengambil anak dari sebuah node.

`Tree.js` juga punya fungsi penelusuran. `preorderTraversal` mengunjungi node dari atas ke bawah: root dulu, lalu anak-anaknya. `postorderTraversal` kebalikannya, anak-anak diproses dulu baru induknya. Fungsi `displayTree` menampilkan isi tree beserta kedalamannya, dan `depth` menghitung level sebuah node dari root. Di SuroSehat, tree ini dipakai untuk hierarki wilayah: Kota Surabaya sebagai root, kecamatan sebagai cabang, dan puskesmas sebagai anak kecamatan.

Kedua, `Graph.js`. Graph disimpan dengan adjacency list menggunakan `Map` pada `this.adj`. Setiap vertex menyimpan daftar tetangga dan bobotnya. `addVertex` menambah titik, sedangkan `addEdge(a, b, w)` menghubungkan dua titik dengan bobot `w`. Ada pengecekan penting: bobot harus angka dan tidak boleh negatif. Secara default hubungan dibuat dua arah (`bidirectional: true`), sehingga jalur A ke B dan B ke A sama-sama tersimpan. Kami juga menyediakan `removeEdge`, `removeVertex`, `getNeighbors`, dan `displayGraph`.

Fungsi paling penting adalah `dijkstra(start, end)`. Fungsi ini mencari jalur terpendek dari titik awal ke tujuan. Semua jarak awal diisi tak hingga, kecuali titik awal bernilai nol. Lalu program memilih titik belum dikunjungi dengan jarak terkecil, memperbarui jarak tetangganya, dan menyimpan jalur sebelumnya jika ditemukan rute yang lebih pendek. Proses berlanjut sampai tujuan tercapai. Hasilnya adalah `path` (urutan jalur) dan `distance` (total jarak). Di SuroSehat, Dijkstra dipakai untuk menentukan rute terpendek.

Jadi, `Tree.js` menangani data bertingkat seperti wilayah dan puskesmas, sedangkan `Graph.js` menangani hubungan antar lokasi dan pencarian rute terpendek. Sekian, terima kasih.
