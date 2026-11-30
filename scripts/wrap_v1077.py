#!/usr/bin/env python3
"""v1.0.77 — bungkus fase render (setelah writer dibuka) dgn try/catch di
turboExport.ts & fastExport.ts: bila bagian gagal/dibatalkan (watchdog/tombol
Lewati/Stop), file parsial DIKOSONGKAN (purgePartialFile) agar RESUME batch
tidak menganggap file rusak sbg "sudah ada". Re-indent +2 spasi otomatis."""
import re

def wrap(path, start_marker, end_ret_prefix, catch_block, pre_insert=None, extra_pre=None):
    with open(path) as f:
        lines = f.readlines()
    # 1) temukan marker awal
    ia = next(i for i, l in enumerate(lines) if l.rstrip("\n") == start_marker)
    ins = ["  try {\n"]
    if pre_insert:
        ins = pre_insert + ins
    lines[ia:ia] = ins
    ia += len(ins) - 1  # indeks baris "try {" — konten mulai ia+1
    # 2) temukan return akhir (prefix) lalu "}" penutup fungsi
    ir = next(i for i, l in enumerate(lines) if i > ia and l.startswith(end_ret_prefix))
    assert lines[ir + 1].rstrip("\n") == "}", f"baris setelah return bukan '}}': {lines[ir+1]!r}"
    # 3) indent +2 semua baris non-kosong di antara try dan catch
    for i in range(ia + 1, ir + 1):
        if lines[i].strip():
            lines[i] = "  " + lines[i]
    # 4) sisip catch sebelum "}" penutup
    lines[ir + 1:ir + 1] = [l + "\n" for l in catch_block]
    with open(path, "w") as f:
        f.writelines(lines)
    print(f"OK {path}: try di baris {ia+1}, return di {ir+len(catch_block)+2}")

# ============ turboExport.ts ============
catch_turbo = [
    "  } catch (e) {",
    "    // v1.0.77: bagian gagal / dibatalkan — tutup & KOSONGKAN file parsial",
    "    // agar resume batch tidak menganggap file rusak sbg \"sudah ada\"",
    "    if (writer) {",
    "      try {",
    "        await writer.abort();",
    "      } catch {",
    "        /* abaikan */",
    "      }",
    "      await purgePartialFile(opts.directSave!.dir, opts.directSave!.name + \".mp4\");",
    "    }",
    "    throw e;",
    "  }",
]
wrap(
    "src/lib/editor/turboExport.ts",
    "  // ==== muxer (MP4) ====",
    '  return { blob, ext: ".mp4", mime: "video/mp4"',
    catch_turbo,
    pre_insert=[
        "  // v1.0.77: semua kerja SETELAH file dibuka dibungkus try — gagal/watchdog/",
        "  // tombol Lewati-Stop → file parsial dikosongkan (tidak menggantung korup)",
    ],
)

# ============ fastExport.ts ============
catch_fast = [
    "  } catch (e) {",
    "    // v1.0.77: bagian gagal / dibatalkan — bersihkan pompa/elemen video,",
    "    // buang cache audio bila milik sendiri, lalu KOSONGKAN file parsial",
    "    // agar resume batch tidak menganggap file rusak sbg \"sudah ada\"",
    "    try {",
    "      bersihkanRender?.();",
    "    } catch {",
    "      /* abaikan */",
    "    }",
    "    try {",
    "      bersihkanAudio?.();",
    "    } catch {",
    "      /* abaikan */",
    "    }",
    "    if (writer) {",
    "      try {",
    "        await writer.abort();",
    "      } catch {",
    "        /* abaikan */",
    "      }",
    "      await purgePartialFile(opts.directSave!.dir, opts.directSave!.name + support.ext);",
    "    }",
    "    throw e;",
    "  }",
]
wrap(
    "src/lib/editor/fastExport.ts",
    "  // ==== muxer ====",
    "  return { blob, ext: support.ext, mime, duration: dur, savedPath",
    catch_fast,
    pre_insert=[
        "  // v1.0.77: semua kerja SETELAH file dibuka dibungkus try — gagal/watchdog/",
        "  // tombol Lewati-Stop → elemen render dibersihkan & file parsial dikosongkan",
        "  let bersihkanRender: (() => void) | null = null;",
        "  let bersihkanAudio: (() => void) | null = null;",
    ],
)
print("SELESAI")
