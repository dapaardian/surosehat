# Naskah Presentasi: Tree dan Graph (SuroSehat)

## Cara Pakai
- Dokumen ini bisa dipakai sebagai naskah presentasi (per slide) sekaligus materi penjelasan.
- Contoh kode mengacu ke implementasi proyek: `structures/Tree.js`, `structures/Graph.js`, `services/structureService.js`, `app.js`.

---

## Slide 1 — Judul
**Judul:** Struktur Data Tree dan Graph pada Aplikasi SuroSehat

**Poin slide:**
- Nama proyek: SuroSehat
- Topik: Tree (pohon) dan Graph (graf)
- Fokus: konsep, operasi, dan penerapan di aplikasi

**Naskah presenter:**
"Selamat pagi/siang. Pada presentasi ini saya akan menjelaskan dua struktur data penting, yaitu Tree dan Graph. Saya juga akan menunjukkan bagaimana keduanya dipakai di aplikasi SuroSehat."

---

## Slide 2 — Mengapa Struktur Data Penting
**Poin slide:**
- Data perlu disimpan dengan bentuk yang sesuai masalahnya.
- Struktur data yang tepat membuat pencarian/pengolahan lebih mudah.
- SuroSehat memakai:
  - Tree untuk hierarki wilayah dan puskesmas.
  - Graph untuk perhitungan rute.

**Naskah presenter:**
"Struktur data menentukan cara data diorganisasi. Jika strukturnya sesuai, program lebih mudah dibuat dan dipahami. Di SuroSehat, data wilayah bersifat bertingkat sehingga cocok memakai Tree, sedangkan data rute antar lokasi cocok memakai Graph."

---

## Slide 3 — Pengertian Tree
**Poin slide:**
- Tree = struktur data hierarkis (bertingkat), seperti pohon terbalik.
- Terdiri dari node (simpul) yang saling terhubung.
- Satu node akar (root), node lain punya induk (parent) dan bisa punya anak (children).
- Tidak membentuk siklus.

**Naskah presenter:**
"Tree adalah struktur data berbentuk hierarki. Ada satu simpul paling atas yang disebut root. Dari root bisa bercabang ke anak-anaknya. Hubungan ini mirip struktur organisasi atau folder di komputer."

---

## Slide 4 — Istilah Penting Tree
**Poin slide:**
- **Root**: node paling atas.
- **Parent / Child**: induk / anak.
- **Leaf**: node tanpa anak.
- **Edge**: hubungan antar node.
- **Depth/Level**: kedalaman node dari root.
- **Traversal**: cara mengunjungi node (preorder, postorder).

**Naskah presenter:**
"Istilah penting pada tree: root adalah akar, parent adalah induk, child adalah anak, dan leaf adalah node yang tidak punya anak. Traversal adalah urutan kunjungan node, misalnya preorder dan postorder."

---

## Slide 5 — Contoh Tree di SuroSehat
**Poin slide:**
- Hierarki yang dipakai:
  - `Kota Surabaya` (root)
  - `Kecamatan` (child)
  - `Puskesmas` (child dari kecamatan)
- Implementasi: `structures/Tree.js`
- Dibangun oleh: `services/structureService.js` (`createTree`)

**Diagram sederhana:**
```text
Kota Surabaya (root)
├── Asemrowo (kecamatan)
│   └── Puskesmas Asemrowo
├── Benowo (kecamatan)
│   └── Puskesmas Sememi
└── ...
```

**Naskah presenter:**
"Di SuroSehat, tree dipakai untuk menyusun data lokasi. Root-nya adalah Kota Surabaya. Di bawahnya ada node kecamatan, lalu di bawah kecamatan ada node puskesmas. Struktur ini memudahkan pengelompokan puskesmas per wilayah."

---

## Slide 6 — Operasi Tree (Kode Proyek)
**Poin slide:**
- `insertNode(parentId, node)`: menambah node anak.
- `searchNode(id)`: mencari node berdasarkan id.
- `deleteNode(id)`: menghapus node.
- `preorderTraversal()`: root → anak.
- `postorderTraversal()`: anak → root.
- `depth(id)`: kedalaman node.

**Contoh kode (ringkas):**
```js
class Tree {
  insertNode(parentId, node) { /* cari parent lalu push child */ }
  searchNode(id, node = this.root) { /* DFS rekursif */ }
  preorderTraversal(node = this.root, out = []) { /* root, lalu children */ }
}
```

**Naskah presenter:**
"Implementasi Tree di proyek punya operasi dasar. `insertNode` menambah puskesmas ke kecamatan yang sesuai. `searchNode` mencari node secara rekursif. `preorderTraversal` mengunjungi root dulu lalu cabangnya, sedangkan postorder mengunjungi cabang dulu baru root."

---

## Slide 7 — Pengertian Graph
**Poin slide:**
- Graph = kumpulan **vertex/node** (titik) dan **edge** (sisi/penghubung).
- Edge bisa punya **bobot** (weight), misalnya jarak.
- Bisa menggambarkan jaringan jalan/lokasi.
- Bisa berarah (directed) atau tidak berarah (undirected).

**Naskah presenter:**
"Graph adalah struktur data yang terdiri dari titik dan garis penghubung. Kalau tree harus bertingkat dan tanpa siklus, graph lebih fleksibel. Graph cocok untuk merepresentasikan peta atau jaringan rute."

---

## Slide 8 — Jenis Graph
**Poin slide:**
- **Undirected**: hubungan dua arah (A-B sama dengan B-A).
- **Directed**: hubungan satu arah.
- **Weighted**: edge punya bobot (jarak/biaya/waktu).
- **Unweighted**: edge tanpa bobot.
- Graph SuroSehat: *weighted, undirected* (bobot jarak, dua arah).

**Naskah presenter:**
"Jenis graph dibedakan dari arah dan bobotnya. Pada SuroSehat, graph dipakai untuk rute, jadi bobotnya adalah jarak. Hubungannya dua arah, sehingga termasuk weighted undirected graph."

---

## Slide 9 — Representasi Graph (Adjacency List)
**Poin slide:**
- Proyek memakai **adjacency list** (`Map`).
- Setiap vertex menyimpan daftar tetangga + bobot.
- Efisien untuk graph yang tidak terlalu padat.

**Contoh kode (ringkas):**
```js
class Graph {
  constructor() { this.adj = new Map(); }
  addVertex(v) { if (!this.adj.has(v)) this.adj.set(v, new Map()); }
  addEdge(a, b, w, { bidirectional = true } = {}) {
    this.addVertex(a); this.addVertex(b);
    this.adj.get(a).set(b, w);
    if (bidirectional) this.adj.get(b).set(a, w);
  }
}
```

**Naskah presenter:**
"Di kode proyek, graph disimpan dengan adjacency list menggunakan `Map`. Kuncinya adalah vertex, nilainya daftar tetangga beserta bobot jarak. Cara ini sederhana dan mudah dipakai untuk mencari tetangga suatu titik."

---

## Slide 10 — Algoritma Dijkstra
**Poin slide:**
- Dijkstra mencari **jalur terpendek** dari titik awal ke tujuan.
- Syarat: bobot tidak negatif.
- Langkah inti:
  1. Set jarak awal = 0, lainnya = tak hingga.
  2. Pilih node belum dikunjungi dengan jarak terkecil.
  3. Perbarui jarak tetangganya (relaksasi).
  4. Ulangi sampai tujuan tercapai.

**Naskah presenter:**
"Untuk mencari rute terpendek, proyek memakai algoritma Dijkstra. Algoritma ini bekerja dengan memilih titik berjarak paling kecil secara bertahap, lalu memperbarui jarak ke tetangganya. Dijkstra cocok karena bobot jarak tidak bernilai negatif."

---

## Slide 11 — Graph/Dijkstra di SuroSehat
**Poin slide:**
- Dipakai pada endpoint rute: `GET /api/routes` (`app.js`).
- Server mengambil rute dari OSRM, lalu membangun graph alternatif.
- `graph.dijkstra('asal','tujuan')` memilih rute terpendek.
- Hasil: path, jarak, dan geometri rute.

**Contoh alur:**
```js
const graph = new structures.Graph();
graph.addVertex('asal');
graph.addVertex('tujuan');
data.routes.forEach((route, index) => {
  const alternative = `rute-${index}`;
  graph.addEdge('asal', alternative, route.distance/2);
  graph.addEdge(alternative, 'tujuan', route.distance/2);
});
const shortest = graph.dijkstra('asal', 'tujuan');
```

**Naskah presenter:**
"Pada fitur rute, aplikasi mengambil beberapa alternatif rute. Alternatif itu dimasukkan ke graph sebagai node dengan bobot jarak. Lalu Dijkstra memilih jalur dengan jarak total paling kecil untuk ditampilkan ke pengguna."

---

## Slide 12 — Perbandingan Tree vs Graph
**Poin slide:**

| Aspek | Tree | Graph |
|---|---|---|
| Struktur | Hierarkis | Jaringan bebas |
| Root | Ada 1 root | Tidak wajib |
| Siklus | Tidak ada | Bisa ada |
| Hubungan | Parent-child | Node saling terhubung |
| Contoh SuroSehat | Wilayah → Puskesmas | Rute asal → tujuan |
| Algoritma umum | Traversal, search | Dijkstra, BFS/DFS |

**Naskah presenter:**
"Tree adalah kasus khusus yang lebih teratur, sedangkan graph lebih umum dan fleksibel. Jadi tree cocok untuk data bertingkat seperti wilayah, dan graph cocok untuk data hubungan/rute seperti peta."

---

## Slide 13 — Penutup
**Poin slide:**
- Tree: cocok untuk data hierarki (Surabaya → Kecamatan → Puskesmas).
- Graph: cocok untuk relasi/jaringan (rute antar lokasi).
- Dijkstra membantu memilih rute terpendek.
- Pemilihan struktur data harus sesuai kebutuhan fitur.

**Naskah presenter:**
"Kesimpulannya, Tree dan Graph sama-sama penting tetapi dipakai untuk masalah yang berbeda. Di SuroSehat, Tree membantu menata data puskesmas berdasarkan wilayah, sedangkan Graph membantu menentukan rute terpendek. Terima kasih."

---

## Lampiran A — Penjelasan Singkat (Ringkas)

### Tree
Tree adalah struktur data non-linear berbentuk hierarki. Node paling atas disebut root. Setiap node dapat memiliki nol atau lebih child. Tree tidak memiliki siklus. Pada SuroSehat, tree merepresentasikan `Kota Surabaya -> Kecamatan -> Puskesmas`.

Operasi utama:
- Tambah node (`insertNode`)
- Cari node (`searchNode`)
- Hapus node (`deleteNode`)
- Telusuri node (`preorderTraversal`, `postorderTraversal`)

### Graph
Graph adalah struktur data yang terdiri dari vertex dan edge. Edge dapat berbobot. Graph cocok untuk memodelkan jaringan seperti jalan/rute. Pada SuroSehat, graph merepresentasikan hubungan rute asal-tujuan dengan bobot jarak.

Operasi utama:
- Tambah vertex/edge (`addVertex`, `addEdge`)
- Ambil tetangga (`getNeighbors`)
- Cari jalur terpendek (`dijkstra`)

---

## Lampiran B — Glosarium
- **Node/Vertex**: titik/simpul data.
- **Edge**: penghubung antar node.
- **Root**: node akar pada tree.
- **Leaf**: node tanpa anak.
- **Weight/Bobot**: nilai pada edge (mis. jarak).
- **Adjacency List**: daftar tetangga tiap vertex.
- **Dijkstra**: algoritma jalur terpendek berbobot non-negatif.
- **Traversal**: proses mengunjungi node.
