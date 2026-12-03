// NOVACUT Studio — v1.1.0 FITUR: PERAWATAN APLIKASI
// Daftar URL blob yang pernah dibuat aplikasi (hasil export yang diunduh lewat
// browser, thumbnail cover, dsb.) — bisa dicabut sekaligus untuk membebaskan
// memori renderer (blob yang tidak dicabut menahan RAM sampai tab ditutup).

const aktif = new Set<string>();

/** Catat URL blob yang baru dibuat (dipanggil di tempat URL.createObjectURL). */
export function catatUrlBlob(url: string) {
  if (url && url.startsWith("blob:")) aktif.add(url);
}

/** Cabut SEMUA URL blob yang tercatat — memori langsung bebas. Return jumlah. */
export function cabutSemuaUrlBlob(): number {
  let n = 0;
  for (const url of aktif) {
    try {
      URL.revokeObjectURL(url);
      n++;
    } catch {
      /* sudah dicabut — lewati */
    }
  }
  aktif.clear();
  return n;
}

/** Jumlah URL blob yang masih tercatat aktif (untuk laporan Perawatan). */
export function jumlahUrlBlob(): number {
  return aktif.size;
}
