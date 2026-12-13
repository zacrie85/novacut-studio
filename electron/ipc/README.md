# electron/ipc/ — modul IPC main process (Tahap 2 refactor main.cjs)

main.cjs (1.849 baris) dipecah jadi modul kecil, tiap file < 400 baris:

- `fs.cjs`       — dialog pilih folder/file, stat file tahan-banting, pembersihan
                   otomatis folder temp per-part, simpan konfigurasi/preset.
- `window.cjs`   — manajemen jendela, flag akselerasi hardware, powerSaveBlocker
                   (PC tidak sleep saat merender playlist panjang).
- `system.cjs`   — halaman sistem: auto-shutdown, hidupkan/kill proses bantu,
                   keep-awake (CATATAN: aplikasi TIDAK memakai binary FFmpeg —
                   semua encode via WebCodecs di renderer; nama ffmpeg.cjs tidak
                   dipakai agar tidak menyesatkan).

Didaftarkan lewat helper kecil `registerIpcModules(ipcMain)` dari `index.cjs`.
