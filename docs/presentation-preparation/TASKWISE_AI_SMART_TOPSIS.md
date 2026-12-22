# TaskWise AI — Dokumentasi SPK: SMART & TOPSIS

> **Ruang Lingkup Metode SPK TaskWise AI**:  
> - **SMART** (*Simple Multi-Attribute Rating Technique*) sebagai **metode utama**.  
> - **TOPSIS** (*Technique for Order Preference by Similarity to Ideal Solution*) sebagai **metode pembanding**.  
> - Metode **SAW, WP, dan AHP TIDAK diimplementasikan** di dalam repositori ini.  
>
> Referensi kode aktual: `src/utils/smart.ts`, `src/utils/spkEngine.ts`, `src/pages/SpkComparisonPage.tsx`, `src/pages/TasksSmartPage.tsx`, dan `server.ts` (`GET /api/criteria`).

---

## 1. Metode Utama: SMART (*Simple Multi-Attribute Rating Technique*)

### 1.1 Pengertian & Tujuan di TaskWise AI
**SMART** adalah metode pengambilan keputusan multi-kriteria yang diperkenalkan oleh Edward (1977) untuk mengevaluasi beberapa alternatif berdasarkan bobot setiap kriteria dan nilai utilitas liniernya.

Di TaskWise AI, SMART dipilih sebagai **metode utama** karena:
1. **Stabil (independen)**: Skor satu tugas tidak berubah meskipun tugas lain ditambah, diedit, atau dihapus.
2. **Transparan dan mudah dipahami mahasiswa**: Setiap kriteria menyumbang poin yang jelas menuju total skor `0–100`.
3. **Cocok untuk klasifikasi tingkat prioritas absolut**: Langsung memetakan skor ke tier `Kritis`, `Tinggi`, `Sedang`, atau `Rendah`.

### 1.2 Alternatif, Kriteria, Bobot, & Atribut
- **Alternatif ($A_i$)**: Daftar tugas kuliah milik pengguna (pada `SpkComparisonPage.tsx`, pengguna dapat memilih cakupan **Tugas Aktif** atau **Semua Tugas**).
- **Kriteria (`SMART_CRITERIA` di `src/utils/smart.ts` & `SMART_CRITERIA_DATA` di `server.ts`)**:

| Kode | Nama Kriteria | Deskripsi | Atribut | Bobot Default ($w_j$) | Skala `1` | Skala `2` | Skala `3` | Skala `4` | Skala `5` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **C1** | Deadline / Urgensi | Kedekatan batas waktu pengumpulan | `benefit` | **0.35 (35%)** | > 14 hari | 8–14 hari | 4–7 hari | 2–3 hari | ≤ 24 jam |
| **C2** | Bobot Nilai | Kontribusi terhadap nilai akhir MK | `benefit` | **0.25 (25%)** | < 5% | 5–9% | 10–19% | 20–29% | ≥ 30% |
| **C3** | Kompleksitas | Tingkat kesulitan teknis/analisis | `benefit` | **0.15 (15%)** | Sangat ringan | Ringan | Menengah | Tinggi | Sangat tinggi |
| **C4** | Estimasi Waktu | Total jam fokus pengerjaan | `benefit` | **0.15 (15%)** | < 1 jam | 1–2 jam | 3–5 jam | 6–10 jam | > 10 jam |
| **C5** | Dampak Tim | Seberapa besar keterlambatan menghambat tim | `benefit` | **0.10 (10%)** | Mandiri penuh | Koordinasi ringan | Berbagi hasil | Menghambat sebagian | Kritis bagi tim |

$$\sum_{j=1}^{5} w_j = 0.35 + 0.25 + 0.15 + 0.15 + 0.10 = 1.00 \; (100\%)$$

> **Mengapa semua kriteria bertipe `benefit`?**  
> Dalam konteks **urgensi prioritas tugas**, semakin tinggi nilai pada skala 1–5 (deadline semakin mepet, bobot nilai makin besar, makin kompleks, butuh waktu lebih lama, makin berdampak pada tim), **semakin tinggi prioritas tugas tersebut untuk segera dikerjakan**. Namun, kode `smart.ts` dan `spkEngine.ts` tetap mendukung cabang rumus `cost` apabila di masa depan ada kriteria bertipe `cost`.

### 1.3 Rumus Matematis Aktual di Kode Sumber
Pada `src/utils/smart.ts` (`calculateSmartBreakdown`) dan `src/utils/spkEngine.ts` (`runSmartEngine`), rentang skor adalah $x_{\min} = 1$, $x_{\max} = 5$, sehingga $\text{SCORE\_RANGE} = 5 - 1 = 4$.

**1. Normalisasi Utilitas Linier:**
- Untuk kriteria **`benefit`** (seluruh C1–C5 saat ini):
$$u(x_{ij}) = \frac{x_{ij} - x_{\min}}{x_{\max} - x_{\min}} = \frac{x_{ij} - 1}{4}$$
- Untuk kriteria **`cost`** (didukung di kode):
$$u(x_{ij}) = \frac{x_{\max} - x_{ij}}{x_{\max} - x_{\min}} = \frac{5 - x_{ij}}{4}$$

*Keterangan variabel:*
- $x_{ij}$ = nilai mentah tugas ke-$i$ pada kriteria ke-$j$ (dibulatkan & dijepit ke integer $1 \dots 5$).
- $u(x_{ij})$ = nilai utilitas ternormalisasi pada rentang $[0, 1]$, dibulatkan `4` desimal (`Math.round(utility * 10000) / 10000`).

**2. Skor Terbobot per Kriteria:**
$$b_{ij} = \text{round}_4\big(w_j \times u(x_{ij})\big)$$

**3. Nilai Preferensi Akhir (Skala 0–100):**
$$V(A_i) = \sum_{j=1}^{5} b_{ij}$$
$$\text{SMART Score}_i = \text{round}_2\big(V(A_i) \times 100\big)$$

**4. Ambang Batas Prioritas (`getPriorityLevel` di `src/utils/smart.ts`):**
- $\ge 75.00 \rightarrow$ **Kritis**
- $50.00 \text{ s.d. } 74.99 \rightarrow$ **Tinggi**
- $25.00 \text{ s.d. } 49.99 \rightarrow$ **Sedang**
- $< 25.00 \rightarrow$ **Rendah**

**5. Proses Perankingan (`assignRanks` di `src/utils/spkEngine.ts`):**
Diurutkan berdasarkan skor **menurun** (*descending*). Jika dua tugas memiliki selisih skor $\le 10^{-9}$, diurutkan secara alfabetis berdasarkan judul (`localeCompare(..., 'id')`).

### 1.4 Fitur Pendukung: Saran Skor Otomatis (`suggestScoresFromMetadata`)
Pada `TaskModal.tsx` (dan saat impor tugas baru SIMAK), sistem membantu mengisi saran nilai awal dari metadata:
- `C1` dihitung dari sisa jam menuju deadline WIB (`≤24 jam → 5`, `≤72 jam → 4`, `≤168 jam → 3`, `≤336 jam → 2`, `>336 jam → 1`).
- `C2` dari persentase bobot nilai (`≥30 → 5`, `≥20 → 4`, `≥10 → 3`, `≥5 → 2`, `<5 → 1`).
- `C4` dari estimasi jam (`>10 → 5`, `≥6 → 4`, `≥3 → 3`, `≥1 → 2`, `<1 → 1`).
- `C5` dari flag tugas tim (`isTeamTask ? 4 : 1`).
- `C3` (Kompleksitas) ditentukan oleh mahasiswa karena membutuhkan pertimbangan teknis.

### 1.5 Contoh Perhitungan Numerik SMART
*(Menggunakan 3 tugas contoh dari `src/data/seed.ts` sebagai ilustrasi; bukan data live pengguna.)*

| Tugas | C1 ($w=0.35$) | C2 ($w=0.25$) | C3 ($w=0.15$) | C4 ($w=0.15$) | C5 ($w=0.10$) |
| --- | :---: | :---: | :---: | :---: | :---: |
| **T1 — IF501** (Laporan Akhir) | 5 | 5 | 4 | 4 | 5 |
| **T2 — IF502** (Lab Eksploitasi) | 4 | 4 | 4 | 4 | 1 |
| **T3 — IF503** (Presentasi AI) | 3 | 3 | 3 | 3 | 4 |

**Langkah 1 — Nilai Utilitas $u(x) = (x - 1) / 4$:**
- **T1**: `[1.0000, 1.0000, 0.7500, 0.7500, 1.0000]`
- **T2**: `[0.7500, 0.7500, 0.7500, 0.7500, 0.0000]`
- **T3**: `[0.5000, 0.5000, 0.5000, 0.5000, 0.7500]`

**Langkah 2 — Skor Terbobot & Total:**
- **T1**:
  $$(0.35 \times 1.00) + (0.25 \times 1.00) + (0.15 \times 0.75) + (0.15 \times 0.75) + (0.10 \times 1.00)$$
  $$= 0.3500 + 0.2500 + 0.1125 + 0.1125 + 0.1000 = 0.9250 \Rightarrow \mathbf{92.50} \; (\text{Kritis, Rank \#1})$$
- **T2**:
  $$(0.35 \times 0.75) + (0.25 \times 0.75) + (0.15 \times 0.75) + (0.15 \times 0.75) + (0.10 \times 0.00)$$
  $$= 0.2625 + 0.1875 + 0.1125 + 0.1125 + 0.0000 = 0.6750 \Rightarrow \mathbf{67.50} \; (\text{Tinggi, Rank \#2})$$
- **T3**:
  $$(0.35 \times 0.50) + (0.25 \times 0.50) + (0.15 \times 0.50) + (0.15 \times 0.50) + (0.10 \times 0.75)$$
  $$= 0.1750 + 0.1250 + 0.0750 + 0.0750 + 0.0750 = 0.5250 \Rightarrow \mathbf{52.50} \; (\text{Tinggi, Rank \#3})$$

### 1.6 Penanganan Nilai Tidak Valid & Edge Cases pada SMART
- **`clampScoreInt()` / `Math.min`/`Math.max`**: Nilai di luar `1–5` dijepit (*clamped*) ke `[1, 5]`; nilai `NaN`/`undefined` jatuh ke nilai aman `1`.
- **Validasi Firestore (`firestore.rules`)**: Operasi tulis ke database menolak nilai `C1`–`C5` jika bukan integer `1–5`.
- **Validasi Bobot (`validateWeights()` di `spkEngine.ts`)**: Jika total bobot $\neq 100\%$ (toleransi $\pm 0.5\%$), sistem menampilkan peringatan dan otomatis memakai bobot ternormalisasi ($w_j / \sum w$). Jika total bobot $\le 0$, sistem kembali ke `DEFAULT_SPK_WEIGHTS`.

---

## 2. Metode Pembanding: TOPSIS (*Technique for Order Preference by Similarity to Ideal Solution*)

### 2.1 Pengertian & Tujuan sebagai Metode Pembanding
**TOPSIS** (Hwang & Yoon, 1981) adalah metode SPK yang memilih alternatif berdasarkan prinsip geometris: **alternatif terbaik adalah yang paling dekat dengan Solusi Ideal Positif ($A^+$) dan paling jauh dari Solusi Ideal Negatif ($A^-$)**.

Di TaskWise AI (`src/utils/spkEngine.ts` → `runTopsisEngine()`), TOPSIS berfungsi secara **independen** sebagai **pembanding** untuk melihat apakah posisi relatif antar tugas mengubah urutan prioritas yang dihasilkan SMART.

### 2.2 Langkah & Rumus Matematis Aktual (`runTopsisEngine`)

1. **Matriks Keputusan ($X$)**:
   Berisi nilai mentah integer $x_{ij} \in [1, 5]$ untuk $m$ tugas dan $n = 5$ kriteria.

2. **Normalisasi Vektor (Euclidean Norm)**:
   $$d_j = \text{round}_4\left(\sqrt{\sum_{i=1}^{m} x_{ij}^2}\right), \qquad r_{ij} = \frac{x_{ij}}{d_j}$$
   *(Catatan implementasi: jika $d_j = 0$, maka $r_{ij} = 0$.)*

3. **Matriks Normalisasi Terbobot ($V$)**:
   $$v_{ij} = w_j \times r_{ij}$$
   *(Menggunakan bobot ternormalisasi $w_j$.)*

4. **Solusi Ideal Positif ($A^+$) dan Negatif ($A^-$)**:
   - Untuk kriteria `benefit`: $A_j^+ = \max_i v_{ij}$, $A_j^- = \min_i v_{ij}$
   - Untuk kriteria `cost`: $A_j^+ = \min_i v_{ij}$, $A_j^- = \max_i v_{ij}$

5. **Jarak Euclidean ke Solusi Ideal**:
   $$D_i^+ = \sqrt{\sum_{j=1}^{5} (v_{ij} - A_j^+)^2}, \qquad D_i^- = \sqrt{\sum_{j=1}^{5} (v_{ij} - A_j^-)^2}$$

6. **Koefisien Kedekatan Relatif ($C_i$) & Skor 0–100**:
   $$C_i = \frac{D_i^-}{D_i^+ + D_i^-} \in [0, 1], \qquad \text{TOPSIS Score}_i = \text{round}_2(C_i \times 100)$$
   *(Edge case di kode: jika $D_i^+ + D_i^- \le 10^{-12}$, maka saat $m=1$ → $C_i = 0$; saat $m \ge 2$ dan semua skor identik → $C_i = 0.5$.)*

7. **Perankingan Akhir**: Diurutkan menurun berdasarkan `topsisScore` (seri diurutkan alfabetis berdasarkan judul Bahasa Indonesia).

### 2.3 Contoh Perhitungan Numerik TOPSIS (Langkah demi Langkah)
*(Menggunakan 3 tugas contoh yang sama dari `src/data/seed.ts` dengan bobot default `0.35, 0.25, 0.15, 0.15, 0.10`.)*

**Langkah 1 — Pembagi Normalisasi Vektor ($d_j = \sqrt{\sum x_{ij}^2}$):**
- **C1**: $\sqrt{5^2 + 4^2 + 3^2} = \sqrt{50} = \mathbf{7.0711}$
- **C2**: $\sqrt{5^2 + 4^2 + 3^2} = \sqrt{50} = \mathbf{7.0711}$
- **C3**: $\sqrt{4^2 + 4^2 + 3^2} = \sqrt{41} = \mathbf{6.4031}$
- **C4**: $\sqrt{4^2 + 4^2 + 3^2} = \sqrt{41} = \mathbf{6.4031}$
- **C5**: $\sqrt{5^2 + 1^2 + 4^2} = \sqrt{42} = \mathbf{6.4807}$

**Langkah 2 — Matriks Ternormalisasi ($r_{ij}$):**

| Tugas | C1 | C2 | C3 | C4 | C5 |
| --- | :---: | :---: | :---: | :---: | :---: |
| **T1** | `0.7071` | `0.7071` | `0.6247` | `0.6247` | `0.7715` |
| **T2** | `0.5657` | `0.5657` | `0.6247` | `0.6247` | `0.1543` |
| **T3** | `0.4243` | `0.4243` | `0.4685` | `0.4685` | `0.6172` |

**Langkah 3 — Matriks Terbobot ($v_{ij} = w_j \times r_{ij}$):**

| Tugas | C1 (`0.35`) | C2 (`0.25`) | C3 (`0.15`) | C4 (`0.15`) | C5 (`0.10`) |
| --- | :---: | :---: | :---: | :---: | :---: |
| **T1** | `0.2475` | `0.1768` | `0.0937` | `0.0937` | `0.0772` |
| **T2** | `0.1980` | `0.1414` | `0.0937` | `0.0937` | `0.0154` |
| **T3** | `0.1485` | `0.1061` | `0.0703` | `0.0703` | `0.0617` |

**Langkah 4 — Solusi Ideal Positif ($A^+$) & Negatif ($A^-$):**
- **$A^+$** ($\max$ per kolom): `[0.2475, 0.1768, 0.0937, 0.0937, 0.0772]`
- **$A^-$** ($\min$ per kolom): `[0.1485, 0.1061, 0.0703, 0.0703, 0.0154]`

**Langkah 5 — Jarak Euclidean ($D^+, D^-$), Koefisien Kedekatan ($C_i$), & Ranking:**

| Tugas | $D^+$ | $D^-$ | $C_i = \frac{D^-}{D^+ + D^-}$ | Skor TOPSIS (`C_i × 100`) | Ranking TOPSIS |
| --- | :---: | :---: | :---: | :---: | :---: |
| **T1 — IF501** | `0.0000` | `0.1404` | `1.0000` | **100.00** | **#1** |
| **T2 — IF502** | `0.0867` | `0.0693` | `0.4442` | **44.42** | **#2** |
| **T3 — IF503** | `0.1270` | `0.0463` | `0.2671` | **26.71** | **#3** |

> *(Catatan kecil: pada kode sumber `runTopsisEngine()`, perhitungan `r`, `v`, $A^+$, $A^-$, $D^+$, dan $D^-$ mempertahankan presisi floating-point penuh lalu dibulatkan `4` desimal saat ditampilkan pada tabel. Itulah sebabnya tidak terjadi akumulasi galat pembulatan.)*

---

## 3. Perbandingan SMART vs TOPSIS

### 3.1 Tabel Perbandingan Karakteristik
| Aspek | SMART (Metode Utama) | TOPSIS (Metode Pembanding) |
| --- | --- | --- |
| Pendekatan Matematis | Utilitas linier aditif (*multi-attribute utility*) | Geometris berbasis jarak Euclidean ke $A^+$ & $A^-$ |
| Normalisasi | Linier terhadap skala tetap `1–5`: $(x - 1) / 4$ | Normalisasi vektor terhadap seluruh tugas aktif: $x / \sqrt{\sum x^2}$ |
| Sifat Skor | **Absolut & stabil** (independen per tugas) | **Relatif** (berubah jika daftar tugas berubah — fenomena *rank reversal*) |
| Rentang Output | `0.00 – 100.00` | $C_i \in [0, 1]$ (ditampilkan `0.00 – 100.00`) |
| Klasifikasi Tier | Ya (`Kritis` / `Tinggi` / `Sedang` / `Rendah`) | Tidak (fokus pada posisi ranking relatif) |
| Minimum Tugas | Berfungsi sejak **1 tugas** | Bermakna secara matematis mulai **≥ 2 tugas** |
| Kelebihan Utama | Mudah dijelaskan, konsisten untuk dashboard harian | Peka terhadap nilai ekstrem & jarak ke solusi terburuk |

### 3.2 Mengapa Ranking SMART dan TOPSIS Bisa Berbeda?
1. **Perbedaan metode normalisasi**: SMART membandingkan nilai terhadap batas skala tetap (`1` sampai `5`), sedangkan TOPSIS membagi tiap nilai dengan panjang vektor kolom yang dipengaruhi sebaran tugas lain.
2. **Dampak penalti ekstrem pada jarak Euclidean**: Karena jarak Euclidean mengkuadratkan selisih, satu kriteria yang sangat buruk (misalnya `C5 = 1` saat tugas lain `4–5`) dapat memperbesar $D^+$ lebih drastis di TOPSIS dibanding pengurangan linier di SMART.
3. **Pergeseran Peringkat (`rankDelta`)**: Di `src/utils/spkEngine.ts`, didefinisikan sebagai:
   $$\Delta = \text{smartRank} - \text{topsisRank}$$
   - $\Delta > 0$: TOPSIS menempatkan tugas tersebut **lebih tinggi** (lebih prioritas) daripada SMART.
   - $\Delta < 0$: TOPSIS menempatkan tugas tersebut **lebih rendah** daripada SMART.
   - $\Delta = 0$: Kedua metode sepakat pada peringkat yang sama.

### 3.3 Korelasi Peringkat Spearman ($\rho$)
Untuk mengukur seberapa selaras kedua metode secara statistik, `computeSpearmanCorrelation()` menghitung **Spearman's Rank Correlation** menggunakan *fractional average ranks* (menangani nilai seri/*ties* dengan benar):

$$\rho = \frac{\sum (R_A - \bar{R}_A)(R_B - \bar{R}_B)}{\sqrt{\sum (R_A - \bar{R}_A)^2 \cdot \sum (R_B - \bar{R}_B)^2}}$$

**Interpretasi nilai $\rho$**:
- $\rho = +1.00$: Urutan peringkat SMART dan TOPSIS **identik sempurna** (seperti pada contoh 3 tugas di atas: T1 → T2 → T3).
- $0.70 \le \rho < 1.00$: Keselarasan sangat kuat (hanya ada pergeseran minor antar tugas yang skornya berdekatan).
- $0.30 \le \rho < 0.70$: Keselarasan sedang (terdapat perbedaan cukup nyata akibat profil nilai ekstrem).
- $\rho < 0.30$ atau negatif: Keselarasan lemah/berlawanan (perlu meninjau ulang distribusi bobot dan skor).
- `null`: Muncul jika jumlah tugas $< 2$ atau seluruh nilai pada salah satu metode identik (varians `0`).

### 3.4 Ringkasan Penanganan Edge Cases (SMART + TOPSIS)
| Kondisi / Edge Case | Perilaku di SMART (`runSmartEngine`) | Perilaku di TOPSIS (`runTopsisEngine`) |
| --- | --- | --- |
| **0 tugas** | Array hasil kosong | `degenerate: true` + pesan meminta tambah tugas |
| **1 tugas** | Dihitung normal (`0–100`) | `degenerate: true`, $D^+=0, D^-=0, C_i=0$ + pesan butuh minimal 2 tugas |
| **Semua skor identik** ($m \ge 2$) | Skor sama; urutan ditentukan alfabetis judul | `degenerate: true`, $C_i=0.5000$ (`50.00`) + pesan semua skor identik |
| **Total bobot ≠ 100%** | Peringatan + otomatis pakai bobot ternormalisasi | Peringatan + otomatis pakai bobot ternormalisasi |
| **Total bobot ≤ 0%** | Kembali aman ke `DEFAULT_SPK_WEIGHTS` | Kembali aman ke `DEFAULT_SPK_WEIGHTS` |
| **Skor kosong / di luar 1–5** | Dijepit (*clamp*) ke integer `[1, 5]` (fallback `1`) | Dijepit (*clamp*) ke integer `[1, 5]` (fallback `1`) |

### 3.5 Catatan Penting Implementasi Bobot Kustom
Saat ini pada `src/pages/SpkComparisonPage.tsx`, mahasiswa dapat menggeser slider bobot `C1`–`C5` dan langsung melihat efeknya pada **kedua metode** (SMART & TOPSIS), grafik, tabel $\Delta$, dan korelasi $\rho$. **Namun**, perubahan bobot tersebut saat ini baru tersimpan di *state* memori halaman (`useState`), **belum disimpan permanen ke Firestore**, dan halaman lain (`DashboardPage`, `TasksSmartPage`, `AiAssistantPage`) selalu memakai `DEFAULT_SPK_WEIGHTS` (`35/25/15/15/10`).
