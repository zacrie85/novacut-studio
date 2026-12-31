// ============================================================
// UJI MAGE WEB v1.1.8 — jembatan semi-otomatis mage.space dalam app
// Dijalankan dengan BUN: bun scripts/uji_mage_web.js
// Permintaan pengguna: "buatkan browser tersendiri untuk menu Mage agar bisa
// mengakses web mage.space" seperti Mivo (QRIS · semi-otomatis) — karena bonus
// Gems pendaftaran hanya berlaku di APLIKASI WEB (API butuh pembayaran, v1.1.7).
// ============================================================
const fs = require("fs");

let jumlah = 0;
function harus(kondisi, label) {
  if (kondisi) {
    console.log(`  ✓ ${label}`);
    jumlah++;
  } else {
    console.error(`  ✗ GAGAL: ${label}`);
    process.exitCode = 1;
    jumlah++;
  }
}
function baca(p) {
  return fs.readFileSync(p, "utf8");
}

console.log("(A) main.cjs — jembatan Mage Web lengkap (pola Mivo):");
const mc = baca("electron/main.cjs");
harus(mc.includes('ipcMain.handle("mage:web-start"'), "handler mage:web-start (folder+clipboard+buka browser)");
harus(mc.includes('ipcMain.handle("mage:web-poll"'), "handler mage:web-poll (panen + scan folder)");
harus(mc.includes('ipcMain.handle("mage:open-folder"'), "handler mage:open-folder (buka folder NOVACUT-Mage)");
harus(mc.includes('ipcMain.handle("mage:web-open"'), "handler mage:web-open (browser Mage manual, tanpa otomasi)");
harus(mc.includes('path.join(base, "NOVACUT-Mage")'), "folder kerja NOVACUT-Mage (ala NOVACUT-Mivo)");
harus(mc.includes('partition: "persist:mage"'), "BrowserWindow sesi persist:mage — login & Gems tersimpan");
harus(mc.includes('loadURL("https://www.mage.space/")') && !mc.includes("mage.space/explore"), "v1.2.11: browser memuat HOME mage.space — persis alur video pengguna (feed Model + tombol Buat + panel Hasil generasi)");
harus(mc.includes("const kandidat = () =>"), "v1.1.9: skor kandidat komposer (viewport + terbesar)");
harus(mc.includes('!e.closest("a,article")'), "v1.1.9: kartu CONTOH (dalam <a>/<article>) tidak dianggap komposer");
harus(mc.includes('document.execCommand("insertText"'), "v1.1.9: isi prompt contenteditable via execCommand insertText");
harus(mc.includes('new ClipboardEvent("paste"') && mc.includes('new DragEvent("drop"'), "v1.1.9: gambar referensi bisa PASTE/DROP langsung ke komposer gaya chat");
harus(mc.includes('cara = "paste-komposer"'), "v1.1.9: jalur paste-komposer tercatat");
harus(mc.includes("unggahSemua"), "v1.1.9: SEMUA input[type=file] dicoba termasuk TERSEMBUNYI (v1.1.8 hanya yang tampil — itu sebabnya gagal)");
harus(mc.includes("Komposer mage.space belum ketemu"), "v1.1.9: GERBANG otomasi — komposer belum siap → status tunggu, tidak ditandai selesai");
harus(mc.includes("kirimDalam") && mc.includes("window.innerHeight * 0.45"), "v1.1.9: tombol kirim dicari di dalam kontainer komposer lalu paruh bawah layar");
harus(mc.includes("reKirim") && mc.includes("send|run|submit"), "v1.1.9: regex kirim mencakup Generate/Dream/Create/Send/Run/Submit");

console.log("(A2) v1.2.0 — laporan pengguna: browser tidak terbuka + 'Cannot find package z-ai-web-dev-sdk':");
harus(mc.includes('j.provider === "mageweb" ? "mageweb"'), "AKAR 1 DIPERBAIKI: readAIPrefs mengenali mageweb (dulu dibaca balik jadi zai)");
harus(mc.includes('app.isPackaged ? "mageweb" : "zai"'), "AKAR 1b: bawaan provider build DESKTOP = mageweb (tanpa kunci API, langsung jalan)");
harus(mc.includes("Mesin poster Z.ai tidak terpasang dalam build desktop"), "AKAR 2: pesan jelas saat paket SDK hilang (bukan mentah 'Cannot find package')");
const cov = baca("src/lib/editor/covers.ts");
harus(cov.includes("viaMageWeb"), "AKAR 3a: helper Mage Web diekstrak (dipakai 2 jalur)");
harus((cov.match(/provider === "zai" && ai\?\.mageWebStart\) return mivoGiliran\(viaMageWeb\)/g) || []).length >= 2, "AKAR 3b: JARING PENGAMAN — Z.ai gagal ATAU timeout → lanjut OTOMATIS ke Mage Web (browser terbuka)");
const yml = baca("electron-builder.yml");
harus(yml.includes("node_modules/z-ai-web-dev-sdk/**/*"), "AKAR 4: z-ai-web-dev-sdk masuk ASAR (dulu '!node_modules/**/*' membuang semua deps)");
harus(mc.includes("will-download") && mc.includes("HASIL-download-"), "unduhan browser Mage diarahkan ke folder (HASIL-download-*)");
harus(mc.includes('fs.writeFileSync(path.join(dir, "REFERENSI-frame.png")'), "frame referensi ditulis ke folder (REFERENSI-frame.png)");
harus(mc.includes("clipboard.writeText(promptFinal"), "prompt final tersalin ke clipboard (fallback manual)");
harus(mc.includes("skripTeksMage") && mc.includes("skripModelMage"), "skrip otomasi mage.space ada (3 fase: model → gambar → prompt → Generate)");
harus(mc.includes("snapshotImgLamaMage"), "snapshot dini img lama (anti poster tertukar — ala Mivo v1.0.64)");
harus(mc.includes("tutupMageWebOtomatis"), "browser Mage ditutup otomatis setelah hasil masuk");
harus(mc.includes('send?.("mage:web-status"'), "status otomasi di-push ke renderer (mage:web-status)");
harus(mc.includes("jembatan Mage Web habis (12 menit)"), "batas waktu jembatan 12 menit");
harus(mc.includes("mageWebOtomasi?.selesaiBytes?.has(sha)"), "panen L2: sha256 byte anti poster lama");
harus(mc.includes("hashSudahAda(h, mageWebOtomasi?.selesaiHash)"), "panen L3: sidik piksel aHash anti poster lama");
harus(mc.includes("window.__ncPanen"), "panen L1: kandidat wajib muncul SETELAH otomasi (pengamat mutasi)");
harus(mc.includes("mageGiliranN += 1"), "giliran poster Mage Web dihitung (batch = satu per satu)");
harus(mc.includes("win = mivoStudioWin"), "sidikDariBytes digeneralisasi (win param — Mivo tak berubah)");
harus(mc.includes("const list = daftar || mivoStudioOtomasi?.selesaiHash"), "hashSudahAda digeneralisasi (daftar param)");
harus(mc.includes('payload?.provider === "mageweb" ? "mageweb"'), "prefs whitelist: mageweb MASUK (pelajaran bug v1.0.61)");

console.log("(B) preload + fsBridge — jembatan terekspos ke renderer:");
const pl = baca("electron/preload.cjs");
harus(pl.includes('mageWebStart: (image, prompt, size)'), "preload: mageWebStart");
harus(pl.includes('mageWebPoll: (id)'), "preload: mageWebPoll");
harus(pl.includes('openMageFolder: ()'), "preload: openMageFolder");
harus(pl.includes('mageWebOpen: ()'), "preload: mageWebOpen");
harus(pl.includes('onMageWebStatus: (cb)'), "preload: onMageWebStatus (status live)");
const fb = baca("src/lib/editor/fsBridge.ts");
harus(fb.includes("mageWebStart?: (image: string, prompt: string, size: string)"), "tipe bridge: mageWebStart");
harus(fb.includes("mageWebPoll?: (id: string)"), "tipe bridge: mageWebPoll");
harus(fb.includes("onMageWebStatus?: (cb:"), "tipe bridge: onMageWebStatus");

console.log("(C) covers.ts — provider mageweb + antrean giliran yang SAMA dgn Mivo:");
const cv = baca("src/lib/editor/covers.ts");
harus(cv.includes('prefs?.provider === "mageweb" ? "mageweb"'), "pemetaan provider mageweb di aiPosterizeDataURL");
harus(cv.includes('if (provider === "mageweb" && ai?.mageWebStart)'), "cabang jembatan Mage Web (v1.2.0: helper viaMageWeb)");
harus(cv.includes("ai?.mageWebPoll?.(st.id || \"\")"), "poll hasil tiap 3 dtk (v1.2.0: viaMageWeb)");
harus(cv.includes('_jalurPosterAI = "mage-web"'), "jalur sukses dicatat = mage-web");
harus(cv.includes("waktu tunggu jembatan Mage Web habis (12 menit)"), "batas 12 menit di renderer");
harus((cv.match(/return mivoGiliran\(viaMageWeb\)/g) || []).length >= 2, "antrean giliran global Mivo dipakai (cabang mageweb + jaring pengaman zai)");
harus(cv.includes('prefs?.provider === "mivo" || prefs?.provider === "mageweb"'), "providerPosterMivo juga True utk mageweb (pratinjau tak buka browser)");

console.log("(D) AIKeyCard — UI pill + kartu Mage Web:");
const ai = baca("src/components/editor/AIKeyCard.tsx");
harus(ai.includes('"zai" | "cloudflare" | "mage" | "minimax" | "pollinations" | "mivo" | "mageweb"'), "tipe Provider + pollinations (v1.2.29) + mageweb");
harus(ai.includes('gantiProvider("mageweb")'), "pill Mage Web memanggil gantiProvider");
harus(ai.includes("Mage Web (browser · Gems gratis)"), "pill: Mage Web (browser · Gems gratis)");
harus(ai.includes('if (p?.provider === "mageweb") setProvider("mageweb");'), "pilihan dipulihkan saat app dibuka");
harus(ai.includes("● Mage Web siap (browser)"), "badge status Mage Web");
harus(ai.includes("Gems gratis pendaftaran BERLAKU di sini (web)"), "kartu: Gems gratis berlaku di web (bukan API)");
harus(ai.includes("Buka Browser Mage (login tersimpan)"), "tombol buka browser Mage");
harus(ai.includes("Buka folder NOVACUT-Mage"), "tombol buka folder NOVACUT-Mage");
harus(ai.includes("statusMageWeb.map((s, i)"), "feed status otomasi Mage Web tampil");
harus(ai.includes("window.novacutAI?.onMageWebStatus?.((d) =>"), "listener status Mage Web terpasang");

console.log("(E) STATIS pendaftaran — suite ikut rilis:");
const rel = baca("scripts/release.mjs");
harus(rel.includes('"uji_mage_web"'), "uji_mage_web terdaftar di SUITES release.mjs");

console.log("(F) v1.2.1 — model GPT Image 2.5 flare + prompt disamakan Mivo (laporan pengguna: model terpakai Mango 4 & prompt belum sama):");
harus(mc.includes("const ekorFoto = /real photograph/i.test(mp)"), "pengaman ekor fotoreal TIDAK digandakan (handler Mivo & Mage)");
harus((mc.match(/const ekorFoto/g) || []).length === 1, "pengaman ekor kini HANYA di handler Mivo (Mage TANPA tambahan apa pun — v1.2.4)");
harus(mc.includes("const pilihModel = async (catatan)"), "langkah pilih model di skrip otomasi Mage");
harus(mc.includes("gpt\\\\s*image\\\\s*2\\\\.5\\\\s*flare/i.test(nama(e)) && !/2\\\\.6/i.test(nama(e))"), "target model PERSIS frasa 'GPT Image 2.5 Flare' + TOLAK elemen bertuliskan 2.6 (anti salah klik 2.6 Flare 38 Gems)");
const jk = mc.slice(mc.indexOf("const jalankanOtomasiMage"), mc.indexOf("const bukaMageWeb"));
harus(jk.indexOf("skripGambarMage(") > -1 && jk.indexOf("skripGambarMage(") < jk.indexOf("skripTeksMage(") && jk.indexOf("skripTeksMage(") < jk.indexOf("skripModelMage(") && jk.indexOf("skripModelMage(") < jk.indexOf("skripGenerateMage"), "urutan BARU permintaan pengguna: gambar dulu → prompt → model TERAKHIR → Generate");
harus(mc.includes("Model Mage dipilih otomatis"), "status lapor model terpilih tampil di feed");
harus(cov.includes("const ekorFotoreal = \" The result must look like a REAL PHOTOGRAPH (photorealistic)"), "ekor fotoreal didefinisikan di covers.ts");
harus((cov.match(/promptPosterBridges/g) || []).length === 2, "template Mivo (promptPosterBridges) kini KHUSUS Mivo — Mage punya prompt sendiri");
harus(cov.includes("ai?.mageWebStart?.(frameUrl, promptMageKhusus, size)"), "jembatan Mage memakai PROMPT KHUSUS MAGE (v1.2.3)");

console.log("(G) v1.2.2 — klik tak lagi terlalu cepat: alur manual pengguna (screenshot: kotak pencarian 'gpt' + daftar model; laporan: 'belum mengklik kolom pencarian dan tidak memasukan kata kunci GPT'):");
harus(mc.includes("PILIH MODEL alur manual pengguna"), "header v1.2.2 di skrip otomasi");
harus(mc.includes("const kotakCari = () =>"), "KOTAK PENCARIAN model dicari di daftar (input visible)");
harus(mc.includes('set.call(kotak, "gpt")'), "kata kunci 'gpt' DIKETIK ke kotak pencarian (alur manual pengguna)");
harus(mc.includes("for (let i = 0; i < 8 && !target; i++) { await sleep(700); target = opsiGPT(); }"), "hasil pencarian di-POLL (8×700ms) — bukan sleep tetap yang terlalu cepat");
harus(mc.includes("coba < 3 && !model"), "pemilihan model DIULANG sampai 3× bila belum berhasil");
harus(mc.includes("klik terkirim tapi pemicu masih"), "VERIFIKASI baca balik tombol model setelah klik opsi");
harus(mc.includes("tetap bawaan setelah 3 coba"), "pesan akhir jelas bila 3 coba gagal (poster tetap dibuat, pilih manual)");
harus(!mc.includes("target.scrollIntoView"), "TANPA scrollIntoView pada opsi model — daftar virtualized bisa daur ulang node saat scroll");

console.log("(H) v1.2.3 — anti salah klik 2.6 + prompt khusus Mage anti-kartun (laporan pengguna: 'kamu malah memilih GPT Image 2.6 Flare bukan 2.5 Flare' & 'kenapa hasilnya menjadi cartoon'):");
harus(mc.includes('tolak elemen bertuliskan "2.6" + tanpa scrollIntoView'), "header v1.2.3 di skrip otomasi");
harus(mc.includes("/gpt\\\\s*image\\\\s*2\\\\.5\\\\s*flare/i.test(nama(cek))"), "verifikasi baca balik pakai FRASA UTUH 'GPT Image 2.5 Flare' (2.6 Flare otomatis gagal → diulang)");
harus(cov.includes("const judulBersih = opts?.judul"), "judul dibersihkan sekali, dipakai dua template");
harus(cov.includes("untuk tulisan judulnya buat kombinasi huruf besar dan kecil yang estetik dan dengan background cerah Estetik cinematik bokeh"), "PROMPT KHUSUS MAGE persis permintaan pengguna (frasa baru 'untuk tulisan judulnya buat kombinasi…')");
harus(!cov.includes("ekorFotorealMage"), "ekor fotoreal Mage DIHAPUS total dari covers.ts (v1.2.4: prompt murni tanpa tambahan)");
harus(cov.includes("estetik dan dengan background cerah Estetik cinematik bokeh`"), "template Mage berakhir di '…cinematik bokeh' — TIDAK ada teks lain setelahnya");
harus(cov.includes("const promptMageKhusus = judulBersih"), "promptMageKhusus terdefinisi (judul otomatis + ekor diperkuat)");
harus(cov.includes("dengan huruf besar dan kecil yang estetik dan dengan background cerah Estetik cinematik bokeh${ekorFotoreal}"), "template Mivo TIDAK berubah (v1.0.61 + ekor)");

console.log("(I) v1.2.4 — prompt Mage MURNI tanpa tambahan + anti prompt tergandakan (laporan pengguna: teks prompt dobel/tersisap di komposer Mage & 'jangan ditambahkan apa apa lagi'):");
harus(mc.includes("const promptFinal = mp;"), "handler Mage: promptFinal = mp SAJA — tanpa aturanTanpaTeks, tanpa ekor fotoreal");
harus(mc.includes("v1.2.4: PENJAGA JALAN"), "penjaga anti-otomasi-ganda terpasang");
harus(mc.includes("if (o.jalan) return;") && mc.includes("o.jalan = true;"), "skrip otomasi hanya boleh berjalan SATU pada satu waktu (flag jalan)");
harus((mc.match(/o\.jalan = false/g) || []).length === 4, "flag jalan turun di SEMUA jalur keluar (komposer kosong, gerbang gambar 2 jalur, sukses — + jalur catch via mageWebOtomasi) — tidak pernah macet");
harus(mc.includes('document.execCommand("selectAll"') && mc.includes('document.execCommand("delete"'), "isiPrompt: HAPUS DULU isi lama sebelum memasukkan teks (anti sisipan tengah)");
harus(mc.includes("cacah === 1"), "VERIFIKASI duplikat: potongan awal prompt harus muncul TEPAT 1× di komposer");
harus(cov.includes("const promptMageKhusus = judulBersih") && !cov.includes("ekorFotorealMage"), "promptMageKhusus = template MURNI (judul + '…cinematik bokeh' — TAMBAHAN: nol karakter)");
harus(cov.includes("dengan huruf besar dan kecil yang estetik dan dengan background cerah Estetik cinematik bokeh${ekorFotoreal}"), "template Mivo TIDAK tersentuh (tetap dgn ekor fotoreal)");

console.log("(J) v1.2.5 — URUTAN permintaan pengguna (model → jeda 1 dtk → gambar → jeda 1 dtk → prompt → Generate) + UNGGAH VIA MESIN CHROME (CDP) + VERIFIKASI thumbnail (video: 'tidak ada gambar referensi yang masuk'):");
harus(mc.includes("const dasarMage = "), "helpers otomasi dibagi bersama 3 fase (dasarMage)");
harus(mc.includes("DOM.setFileInputFiles"), "unggah via MESIN CHROME (CDP) — file ASLI, event change terpercaya (cara resmi Puppeteer)");
harus(mc.includes('dbg.attach("1.3")'), "debugger CDP dipasang (protokol 1.3) & dipakai ulang tiap giliran");
harus(mc.includes("const skripSnapImg"), "snapshot src <img> SEBELUM unggah (dasar verifikasi diff)");
harus(mc.includes("terverifikasi"), "VERIFIKASI thumbnail <img> BARU yang muncul setelah unggah (bukan sekadar percobaan terkirim)");
harus(mc.includes("const tombolPlus"), "tombol '+' komposer juga dicoba (selain tombol Reference)");
harus(mc.includes("mageWebFileRef = pathRef"), "lokasi REFERENSI-frame.png disimpan utk CDP");
harus(mc.includes("executeJavaScript(skripModelMage(), false)") && mc.includes('executeJavaScript(skripTeksMage(JSON.stringify(o.prompt || ""), JSON.stringify(false))'), "semua fase TANPA userGesture — klik sintetis tak pernah membuka dialog file native");
harus((jk.match(/await tidur\(1000\)/g) || []).length === 3, "JEDA 1 DTK antar fase (gambar→prompt→model→generate), persis permintaan pengguna");
harus(mc.includes("(1/4): memasukkan gambar referensi") && mc.includes("(2/4): klik lagi kolom prompt") && mc.includes("(3/4): memilih model") && mc.includes("(4/4): klik tombol Generate"), "status feed menyebut urutan BARU 1/4 gambar → 2/4 klik kolom+prompt → 3/4 model → 4/4 generate");
harus(mc.includes("Gambar referensi masuk & TERVERIFIKASI"), "feed lapor gambar TERVERIFIKASI (bukan sekadar 'masuk')");
harus(mc.includes("(generate|dream|create|send|run|submit|buat)"), "tombol 'Buat' (UI Indonesia) juga dicocokkan utk Generate");

console.log("(K) v1.2.6 — KLIK NYATA tombol '+' via CDP Input.dispatchMouseEvent + INTERSEP dialog pilih file (Page.setInterceptFileChooserDialog → Page.fileChooserOpened) — screenshot: 'tanda + itu untuk memasukan gambar referensi tapi kamu tidak memasukannya':");
harus(mc.includes("Page.setInterceptFileChooserDialog"), "dialog pilih file DIINTERSEP (tidak pernah muncul & membekukan otomasi)");
harus(mc.includes("Page.fileChooserOpened"), "event pilihan file ditangkap (backendNodeId)");
harus((mc.match(/Input\.dispatchMouseEvent/g) || []).length >= 2, "klik NYATA (mousePressed + mouseReleased) — input terpercaya level mesin Chrome, Mage menganggapnya klik pengguna sungguhan");
harus(mc.includes("backendNodeId"), "file asli disetel via DOM.setFileInputFiles + backendNodeId (input dibuat Mage SAAT dialog diminta)");
harus(mc.includes("const skripKoordinatUnggah"), "koordinat tombol '+' / Reference / ikon unggah dicari otomatis utk klik nyata");
harus(mc.includes('type: "mousePressed"') && mc.includes('type: "mouseReleased"'), "dua fase klik nyata lengkap");
harus(mc.includes("Page.setInterceptFileChooserDialog\", { enabled: false }"), "intersep DIMATIKAN setelah fase unggah — klik '+' manual pengguna tetap normal");
harus(mc.includes("klik tombol + secara NYATA"), "feed status menjelaskan klik nyata tombol + (jalur pilihan pengguna)");
harus(mc.includes("cdp.ok ? cdp.cara"), "cara unggah dilaporkan dari hasil CDP nyata (bukan anggapan)");

console.log("(L) v1.2.7 — URUTAN BARU pengguna: gambar DULU → GERBANG (gambar tak masuk = prompt TIDAK jalan) → prompt → model TERAKHIR + jalur CLIPBOARD (Ctrl+C → Ctrl+V nyata via CDP):");
harus(mc.includes("clipboard.writeImage") && mc.includes("nativeImage.createFromPath"), "frame referensi disalin ke clipboard OS (setara Ctrl+C pengguna)");
harus((mc.match(/Input\.dispatchKeyEvent/g) || []).length >= 4, "Ctrl+V NYATA via CDP Input.dispatchKeyEvent (keyDown Ctrl + keyDown V + keyUp V + keyUp Ctrl) — input terpercaya, paste native browser");
harus(mc.includes("windowsVirtualKeyCode: 86") && mc.includes("windowsVirtualKeyCode: 17"), "kode tombol V + Ctrl benar (86/17)");
harus(mc.includes("const skripFokusKomposer"), "komposer difokus sebelum Ctrl+V (paste menempel pada elemen aktif)");
harus(mc.includes("paste NATIF wc.paste()") && mc.includes("TERVERIFIKASI"), "jalur paste diverifikasi langsung (diff snapshot ketat) sebelum lanjut lapis lain");
harus(mc.indexOf("(1/4): memasukkan gambar referensi") < mc.indexOf("(2/4): klik lagi kolom prompt") && mc.indexOf("(2/4): klik lagi kolom prompt") < mc.indexOf("(3/4): memilih model") && mc.indexOf("(3/4): memilih model") < mc.indexOf("(4/4): klik tombol Generate"), "urutan kode: gambar → prompt → model → Generate (model TERAKHIR)");
harus(mc.includes("prompt TIDAK dikirim sebelum gambar masuk") && mc.includes("o.gambarCoba"), "GERBANG: gambar belum masuk → prompt TIDAK jalan (percobaan dihitung, maksimal 3)");
harus(mc.includes("otomasi berhenti total") && mc.includes("prompt & model DILEWATI"), "3 percobaan gagal → otomasi berhenti total + instruksi manual lengkap");
harus(mc.includes("JSON.stringify(false)), false)"), "fase prompt TIDAK mengklik Generate (ditahan sampai model dipilih)");
harus(mc.includes("const skripGenerateMage") && mc.includes("executeJavaScript(skripGenerateMage(JSON.stringify(gemAwal), JSON.stringify(dasarHasil)), false)"), "Generate TERPISAH — baru diklik SETELAH gambar+prompt+model lengkap (bawa sinyal Gems/hasil utk verifikasi)");
harus(mc.includes("const skripKomposerMage") && mc.includes("executeJavaScript(skripKomposerMage, false)"), "gerbang komposer ringan tanpa efek samping sebelum fase gambar");

console.log("(M) v1.2.8 — GERBANG BOCOR DITUTUP (verifikasi ketat: hanya img DI DALAM area komposer, ≥28px) + urutan klik persis pengguna: klik KOTAK PROMPT → paste → klik LAGI kolom prompt → prompt (laporan: gambar tak masuk tapi prompt/model/generate jalan):");
harus(mc.includes("const kotKomposer") && mc.includes("const imgKomposer"), "AREA KOMPOSER didefinisikan (kotak prompt + tombolnya) — dasar verifikasi ketat");
harus(mc.includes("ir.width >= 28") && mc.includes("ir.height >= 28"), "hanya gambar ≥28px dihitung (avatar/ikon halaman TIDAK ikut dihitung)");
harus(mc.includes("komposer tidak ketemu — verifikasi ketat menutup gerbang"), "komposer tak ketemu = TIDAK terverifikasi (gerbang menutup, tidak lolos)");
harus(mc.includes("imgKomposer().map((i) => (i.src || \"\").slice(0, 80)).sort()"), "snapshot awal HANYA img area komposer (dasar diff konsisten)");
harus(mc.includes("imgKomposer().filter((i) => !sebelum.has((i.src || \"\").slice(0, 80)))"), "skripGambarMage + skripCekGambar sama-sama KETAT (area komposer)");
harus(!mc.includes('map((i) => (i.src || "").slice(0, 80)).filter((s) => s && !sebelum.has(s))'), "verifikasi lama SEMUA-img halaman HILANG (sumber false positive gerbang bocor)");
harus(mc.includes("const skripKotakKomposer"), "koordinat kotak prompt untuk klik nyata CDP");
harus((mc.match(/Input\.dispatchMouseEvent/g) || []).length >= 6, "klik nyata ×3 pasang: kotak prompt (sebelum paste) + tombol +/Reference + klik LAGI kolom prompt (sebelum mengetik)");
harus(mc.includes("KLIK NYATA pada KOTAK PROMPT dulu"), "urutan persis pengguna: klik box prompt → paste gambar");
harus(mc.includes("klik lagi kolom prompt"), "fase 2: klik LAGI kolom prompt → baru prompt dimasukan");

console.log("(N) v1.2.9 — dari VIDEO pengguna (prompt+model masuk, gambar TIDAK pernah masuk): paste NATIF Electron wc.paste() (bukan hanya key-event) + DETEKTOR event paste + verifikasi DOM-CONTAINMENT (hanya img anak kandung komposer — gambar feed DI BELAKANG overlay TIDAK dihitung) + klik menu 'Upload from computer':");
harus(mc.includes("wc.paste()"), "paste NATIF Electron (jalur sama dgn menu Edit > Paste / Ctrl+V fisik — key-event CDP sering TIDAK memicu paste native)");
harus(mc.includes("const skripPerekamPaste") && mc.includes("__ncPasteLog"), "DETEKTOR event paste dipasang — bukti apakah paste benar-benar sampai ke Mage");
harus(mc.includes("const skripBacaPasteLog"), "log paste dibaca balik & dilaporkan ke feed");
harus(mc.includes('kot.querySelectorAll("img")'), "verifikasi DOM-CONTAINMENT: hanya <img> anak kandung komposer — gambar feed di belakang overlay tak mungkin terhitung (akar gerbang bocor v1.2.8)");
harus(mc.includes("blob:") && mc.includes("data:image"), "sinyal kuat thumbnail blob:/data: (preview unggahan) — feed CDN tidak mungkin lolos");
harus(mc.includes("event paste SAMPAI ke Mage"), "feed menjelaskan hasil detektor paste (diagnostik jujur)");
harus(mc.includes("const skripMenuUnggah"), "item menu 'Upload from computer' diklik nyata ~1.2 dtk setelah '+' (bila + membuka menu kustom Mage)");
harus(mc.includes("anak kandung komposer"), "alasan gerbang tertulis: img di luar komposer tidak dihitung");
harus(mc.includes("paste natif+Ctrl+V terkirim"), "cara0 menjelaskan dua jalur paste + status detektor");

console.log("(O) v1.2.10 — dari screenshot pengguna (Mage BERHASIL generate poster BENAR, tapi app jatuh ke 'Frame klasik (AI gagal)'): Generate diklik NYATA via CDP + VERIFIKASI SUBMIT (komposer kosong / tombol hilang / hasil baru — bukan teks tombol) + konfirmasi popup Gems di dialog + o.selesai HANYA bila terverifikasi (retry otomatis tanpa kirim ulang gambar) + panen KECUALIKAN img komposer:");
harus(mc.includes("const skripKotakGenerate"), "koordinat tombol Generate utk klik NYATA CDP (+status disabled)");
harus(mc.includes("klik nyata + klik sintetis + Enter + verifikasi submit"), "fase 4: 3 cara submit dinyatakan jujur di feed");
harus(mc.includes("GENERASI MULAI — bukti nyata"), "verifikasi submit: BUKTI nyata di feed (Gems berkurang / berjalan / hasil baru)");
harus(mc.includes("Sisa") && mc.includes("Gems"), "verifikasi submit: Sisa Gems BERKURANG = bukti terkirim (video: 121 → 93)");
harus(mc.includes("aria-disabled"), "tombol disabled (unggahan/preview belum siap) terdeteksi & dilaporkan");
harus(mc.includes('[role="dialog"],[role="alertdialog"]') && mc.includes("res.konfirmasi = true"), "popup/modal konfirmasi (Gems) diklik otomatis — HANYA tombol di dalam dialog (bukan nav halaman)");
harus(mc.includes('if (nyala) o.selesai.add("otomasi")'), "otomasi HANYA ditandai selesai bila ada SINYAL nyata — poll mencoba ulang otomatis");
harus(mc.includes("const skripSudahAdaGambar") && mc.includes("SUDAH ada di komposer"), "percobaan lanjutan: thumbnail sudah ada → gambar TIDAK dikirim ulang (anti duplikat)");
harus(mc.includes("(!kot || !kot.contains(img))"), "panen: img DI DALAM komposer (thumbnail referensi) dikecualikan — tak dipanen sbg hasil");
harus(mc.includes("BELUM menyala setelah 3 cara"), "feed jujur saat Buat gagal: klik nyata+klik sintetis+Enter tanpa sinyal + retry otomatis");

console.log("(P) v1.2.11 — dari VIDEO ALUR ASLI pengguna (43 dtk, frame per frame): tombol oranye 'Buat' ditembak PERSIS (teks eksak — '+ Buat' nav tak tertukar), prompt TIDAK dikosongkan setelah Buat (verifikasi 'komposer kosong' v1.2.10 MUSTAHIL lolos — akar 'Generate tidak pernah ditekan'), 3 CARA submit (klik nyata CDP → klik sintetis+dialog → Enter VK13), bukti submit = SINYAL NYATA (Sisa Gems berkurang 121→93 / entri 'berjalan' / hasil baru), gerbang gambar 3→6 & jembatan tetap hidup (hasil klik MANUAL pengguna ikut dipanen), URL = HOME mage.space persis video:");
harus(mc.includes("const skripGemMage"), "pembaca Sisa Gems dari innerText halaman (sinyal biaya dipotong)");
harus(mc.includes("const skripCekSubmitMage") && mc.includes("const skripHasilLuarMage"), "verifikasi submit = sinyal NYATA (Gems berkurang / berjalan / hasil baru di luar komposer)");
harus(mc.includes("/^(buat|generate|create|run)$/i"), "tombol Buat dicari TEKS EKSAK (tombol oranye komposer di bawah — bukan '+ Buat' nav atas)");
harus(mc.includes("windowsVirtualKeyCode: 13") && mc.includes('code: "Enter"'), "CARA 3: Enter (VK 13) via CDP di kolom prompt (komposer chat: Enter = kirim)");
harus(mc.includes("percobaan ${o.gambarCoba}/6"), "gerbang gambar diperlongas 3 → 6 percobaan (jembatan tak cepat putus)");
harus(mc.includes("HASIL TETAP DIPANEN OTOMATIS") && mc.includes("klik MANUAL pengguna tetap dipanen"), "hasil klik MANUAL pengguna ikut dipanen — jembatan tidak diputus dini");
harus(mc.includes("Gems " + "…") || mc.includes("(biaya dipotong — generasi mulai)"), "sinyal Gems menyebut biaya dipotong (video: 121 → 93)");
harus(mc.includes("berjalan"), "sinyal entri 'berjalan' di panel Hasil generasi (teks nyata di halaman)");
harus(mc.includes("label: (tb.textContent || \"\").trim().slice(0, 20)"), "koordinat klik menyertakan label tombol (diagnostik jujur di log)");

console.log(`\n=== ${jumlah} asersi: ${process.exitCode ? "ADA YANG GAGAL ✗" : "SEMUA LULUS ✓"} ===`);
