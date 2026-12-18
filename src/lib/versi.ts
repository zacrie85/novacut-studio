// NOVACUT Studio — SATU SUMBER NOMOR VERSI (v1.1.0 — BASIS v1.0.77 + 4 FITUR BARU)
// package.json adalah sumber sebenarnya; konstanta ini dibaca UI (banner tombol
// render & layar) agar screenshot laporan pengguna langsung menunjukkan build
// mana yang sedang dijalankan.
import pkg from "../../package.json";

export const VERSI = "1.2.12";
export const VERSI_LABEL = `v${pkg.version}`;
