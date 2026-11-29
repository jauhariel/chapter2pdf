#!/usr/bin/env python3
"""Membuat zip rilis dengan separator path yang benar.

Dipakai oleh package.sh. Argumen:
  <staging_dir>  folder sementara yang berisi subfolder chapter2pdf/
  <output_zip>   path zip tujuan
  <root_name>    nama folder di dalam zip (mis. chapter2pdf)

Ditulis terpisah karena PowerShell Compress-Archive memakai backslash
sebagai pemisah path, yang tidak sesuai spesifikasi ZIP.
"""

import os
import sys
import zipfile

# Timestamp tetap agar zip reproducible (hash sama untuk isi yang sama).
FIXED_DATE = (2026, 1, 1, 0, 0, 0)


def main() -> int:
    if len(sys.argv) != 4:
        print("pemakaian: _zip_build.py <staging_dir> <output_zip> <root_name>",
              file=sys.stderr)
        return 2

    staging, output, root_name = sys.argv[1], sys.argv[2], sys.argv[3]
    source = os.path.join(staging, root_name)
    if not os.path.isdir(source):
        print(f"folder staging tidak ditemukan: {source}", file=sys.stderr)
        return 1

    os.makedirs(os.path.dirname(output), exist_ok=True)

    count = 0
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as zf:
        for dirpath, _dirnames, filenames in os.walk(source):
            for filename in sorted(filenames):
                full = os.path.join(dirpath, filename)
                rel = os.path.relpath(full, staging)
                # os.sep -> "/" : wajib, agar sesuai spesifikasi ZIP
                arcname = rel.replace(os.sep, "/")
                info = zipfile.ZipInfo(arcname, date_time=FIXED_DATE)
                info.compress_type = zipfile.ZIP_DEFLATED
                info.external_attr = 0o644 << 16
                with open(full, "rb") as fh:
                    zf.writestr(info, fh.read())
                count += 1

    print(f"  {count} file ditulis ke zip")
    return 0


if __name__ == "__main__":
    sys.exit(main())
