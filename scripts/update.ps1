<#
.SYNOPSIS
  Memperbarui extension Chapter2PDF ke versi terbaru dari GitHub Releases.

.DESCRIPTION
  Chrome tidak mengizinkan auto-update untuk extension yang dipasang manual
  (unpacked) di Windows - hanya lewat toko resmi atau Linux. Script ini
  menutup sebagian besar celah itu:

    1. memeriksa rilis terbaru di GitHub
    2. mengunduh zip-nya
    3. memvalidasi isi zip (manifest ada & versinya masuk akal)
    4. menimpa folder extension yang sedang dipakai
    5. meminta kamu klik "reload" di chrome://extensions

  Langkah terakhir tetap manual karena Chrome hanya memuat ulang extension
  saat tombol reload diklik atau browser dijalankan ulang.

.PARAMETER Target
  Folder extension yang akan diperbarui. Kalau tidak diisi, script menebak
  dari folder tempat script ini berada (folder induk yang berisi manifest).

.PARAMETER Force
  Tetap pasang walau versi di GitHub sama atau lebih lama.

.PARAMETER CheckOnly
  Hanya memeriksa dan melaporkan; tidak mengunduh atau mengubah apa pun.

.EXAMPLE
  .\update.ps1
  .\update.ps1 -Target "C:\Users\Me\Extensions\chapter2pdf"
  .\update.ps1 -CheckOnly
#>

[CmdletBinding()]
param(
  [string]$Target,
  [switch]$Force,
  [switch]$CheckOnly
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # Invoke-WebRequest jauh lebih cepat begini

$Repo       = 'jauhariel/chapter2pdf'
$ApiLatest  = "https://api.github.com/repos/$Repo/releases/latest"
$ZipNameWin = 'chapter2pdf'

function Write-Step($msg) { Write-Host "  $msg" }
function Write-Ok($msg)   { Write-Host "  [OK] $msg" -ForegroundColor Green }
function Write-Warn2($msg){ Write-Host "  [!] $msg" -ForegroundColor Yellow }
function Write-Err2($msg) { Write-Host "  [X] $msg" -ForegroundColor Red }

function Get-ManifestVersion([string]$dir) {
  $mf = Join-Path $dir 'manifest.json'
  if (-not (Test-Path -LiteralPath $mf)) { return $null }
  try {
    return (Get-Content -LiteralPath $mf -Raw -Encoding UTF8 | ConvertFrom-Json).version
  } catch {
    return $null
  }
}

# Bandingkan dua versi semver sederhana -> 1 kalau $a > $b, -1 kalau $a < $b, 0 sama
function Compare-Version([string]$a, [string]$b) {
  $pa = ($a -replace '^v', '') -split '\.'
  $pb = ($b -replace '^v', '') -split '\.'
  for ($i = 0; $i -lt 3; $i++) {
    $x = if ($i -lt $pa.Count) { [int]($pa[$i] -replace '\D.*$', '') } else { 0 }
    $y = if ($i -lt $pb.Count) { [int]($pb[$i] -replace '\D.*$', '') } else { 0 }
    if ($x -ne $y) { return [math]::Sign($x - $y) }
  }
  return 0
}

Write-Host ""
Write-Host "Chapter2PDF - updater" -ForegroundColor Cyan
Write-Host ""

# ---------- 1. Tentukan folder tujuan ----------
if (-not $Target) {
  # Script ini biasanya berada di root repo; folder extension ada di sebelahnya.
  # $PSScriptRoot selalu berisi folder script ini berada. Lebih andal daripada
  # $MyInvocation.MyCommand.Path yang bisa kosong saat dipanggil dengan -File.
  $here = if ($PSScriptRoot) { $PSScriptRoot } else { (Get-Location).Path }
  # Cari folder extension: script ada di <repo>/scripts, extension di <repo>/chapter2pdf
  $candidates = @(
    (Join-Path (Split-Path -Parent $here) 'chapter2pdf'),
    (Join-Path $here 'chapter2pdf'),
    $here
  )
  foreach ($p in $candidates) {
    if (Test-Path -LiteralPath (Join-Path $p 'manifest.json')) { $Target = $p; break }
  }
}

if (-not $Target) {
  Write-Err2 "Folder extension tidak ditemukan."
  Write-Step "Jalankan dengan -Target, misalnya:"
  Write-Step '  .\update.ps1 -Target "C:\Users\Me\Extensions\chapter2pdf"'
  exit 1
}

if (-not (Test-Path -LiteralPath $Target -PathType Container)) {
  Write-Err2 "Folder tidak ditemukan: $Target"
  Write-Step "Pastikan path-nya benar, atau jalankan tanpa -Target dari dalam repo."
  exit 1
}

$Target = (Resolve-Path -LiteralPath $Target).Path
$localVersion = Get-ManifestVersion $Target
if (-not $localVersion) {
  Write-Err2 "Tidak ada manifest.json yang valid di: $Target"
  Write-Step "Folder ini bukan folder extension Chapter2PDF."
  exit 1
}
Write-Step "Folder    : $Target"
Write-Step "Terpasang : v$localVersion"

# ---------- 2. Ambil info rilis terbaru ----------
Write-Step "Memeriksa rilis terbaru..."
try {
  $release = Invoke-RestMethod -Uri $ApiLatest -Headers @{
    'Accept'     = 'application/vnd.github+json'
    'User-Agent' = 'chapter2pdf-updater'
  } -TimeoutSec 30
} catch {
  Write-Err2 "Gagal menghubungi GitHub: $($_.Exception.Message)"
  Write-Step "Periksa koneksi internet, lalu coba lagi."
  exit 1
}

$remoteVersion = $release.tag_name -replace '^v', ''
$asset = $release.assets | Where-Object { $_.name -like '*.zip' } | Select-Object -First 1

if (-not $asset) {
  Write-Err2 "Rilis $($release.tag_name) tidak punya file zip."
  exit 1
}

Write-Step "Terbaru   : v$remoteVersion ($($asset.name))"

$cmp = Compare-Version $remoteVersion $localVersion
if ($cmp -le 0 -and -not $Force) {
  if ($cmp -eq 0) { Write-Ok "Sudah versi terbaru." }
  else            { Write-Warn2 "Versi terpasang (v$localVersion) lebih baru dari rilis." }
  if (-not $CheckOnly) { exit 0 }
}

if ($CheckOnly) {
  if ($cmp -gt 0) { Write-Host ""; Write-Ok "Update tersedia: v$localVersion -> v$remoteVersion" }
  exit 0
}

# ---------- 3. Unduh ----------
$tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("chapter2pdf-upd-" + [guid]::NewGuid().ToString('N').Substring(0,8))
New-Item -ItemType Directory -Path $tmp -Force | Out-Null
$zipPath = Join-Path $tmp 'update.zip'

try {
  Write-Step "Mengunduh $($asset.name)..."
  Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $zipPath -TimeoutSec 180

  $size = [math]::Round((Get-Item -LiteralPath $zipPath).Length / 1KB)
  Write-Ok "Terunduh ($size KB)"

  # ---------- 4. Ekstrak & validasi SEBELUM menyentuh folder asli ----------
  Write-Step "Mengekstrak ke folder sementara..."
  $stage = Join-Path $tmp 'stage'
  Expand-Archive -LiteralPath $zipPath -DestinationPath $stage -Force

  # Cari manifest.json di kedalaman mana pun (zip berisi chapter2pdf/manifest.json)
  $found = Get-ChildItem -LiteralPath $stage -Recurse -Filter 'manifest.json' |
           Where-Object { $_.DirectoryName -notmatch 'node_modules' } |
           Select-Object -First 1
  if (-not $found) {
    Write-Err2 "Zip tidak berisi manifest.json - unduhan rusak?"
    exit 1
  }
  $newRoot = $found.DirectoryName
  $newVersion = (Get-Content -LiteralPath $found.FullName -Raw -Encoding UTF8 | ConvertFrom-Json).version

  if (-not $newVersion) {
    Write-Err2 "manifest.json di zip tidak punya field version."
    exit 1
  }
  Write-Ok "Zip berisi v$newVersion"

  # Pastikan ini benar-benar paket Chapter2PDF, bukan zip lain.
  # Catatan: manifest memakai i18n (name = "__MSG_extName__"), jadi nama tidak
  # bisa dicocokkan langsung. Yang dicek: placeholder i18n itu, atau struktur
  # folder yang khas (content/adapters + popup).
  $newManifest = Get-Content -LiteralPath $found.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
  $newName = [string]$newManifest.name
  $looksRight =
    $newName -match 'Chapter2PDF' -or
    $newName -match '^__MSG_' -or
    (Test-Path -LiteralPath (Join-Path $newRoot 'content/adapters')) -or
    (Test-Path -LiteralPath (Join-Path $newRoot 'popup/popup.html'))

  if (-not $looksRight) {
    Write-Err2 "Zip ini bukan paket Chapter2PDF (name: $newName). Dibatalkan."
    exit 1
  }

  # ---------- 5. Backup, lalu timpa ----------
  $backup = Join-Path $tmp 'backup'
  Write-Step "Mencadangkan folder lama..."
  Copy-Item -LiteralPath $Target -Destination $backup -Recurse -Force

  Write-Step "Memasang v$newVersion..."
  # Salin isi newRoot ke Target, menimpa file yang ada
  Get-ChildItem -LiteralPath $newRoot -Force | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $Target -Recurse -Force
  }

  # Bersihkan file lama HANYA di dalam direktori milik extension. File pribadi
  # (catatan, config, .git) di luar direktori itu tidak pernah disentuh.
  #
  # Kenapa perlu dibatasi: backup diambil dari folder lama, jadi ia juga memuat
  # file pribadi pengguna. Tanpa batasan ini, file pribadi akan dianggap
  # "file lama" lalu terhapus.
  $ownedDirs = @('background', 'content', 'popup', 'offscreen', 'shared', '_locales', 'lib', 'icons')
  $keep = @('.git')

  function Get-RelativePaths([string]$root) {
    if (-not (Test-Path -LiteralPath $root)) { return @() }
    $rootFull = (Resolve-Path -LiteralPath $root).Path.TrimEnd('\', '/')
    Get-ChildItem -LiteralPath $root -Recurse -Force -File -ErrorAction SilentlyContinue |
      ForEach-Object {
        $rel = $_.FullName.Substring($rootFull.Length).TrimStart('\', '/')
        $rel -replace '\\', '/'
      }
  }

  # Hanya file di root extension yang namanya DIKENAL yang boleh dianggap
  # bagian dari extension. File lain di root (catatan pribadi, dsb.) tidak
  # pernah dihapus.
  $rootOwned = @(
    'manifest.json',
    'README.md', 'README.en.md',
    'LICENSE', 'LICENSE.md',
    '.gitignore', '.gitattributes'
  )
  function Test-Owned([string]$rel) {
    $parts = $rel -split '/'
    if ($parts.Count -eq 1) { return $rootOwned -contains $parts[0] }
    return $ownedDirs -contains $parts[0]
  }

  $oldFiles = Get-RelativePaths $backup
  $newFiles = Get-RelativePaths $newRoot

  $stale = $oldFiles | Where-Object {
    $rel = $_
    (Test-Owned $rel) -and
    ($keep -notcontains (($rel -split '/')[0])) -and
    ($newFiles -notcontains $rel)
  }

  if ($stale) {
    Write-Step "Membersihkan $($stale.Count) file extension lama yang sudah tidak dipakai..."
    foreach ($rel in $stale) {
      $full = Join-Path $Target ($rel -replace '/', '\')
      if (Test-Path -LiteralPath $full) {
        Remove-Item -LiteralPath $full -Force -ErrorAction SilentlyContinue
      }
    }
    # Bersihkan folder milik extension yang jadi kosong
    foreach ($dir in $ownedDirs) {
      $p = Join-Path $Target $dir
      if (Test-Path -LiteralPath $p) {
        Get-ChildItem -LiteralPath $p -Recurse -Force -Directory -ErrorAction SilentlyContinue |
          Sort-Object { $_.FullName.Length } -Descending |
          ForEach-Object {
            if (-not (Get-ChildItem -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue)) {
              Remove-Item -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue
            }
          }
      }
    }
  }

  # Laporkan file yang tampak bukan bagian dari extension, supaya pengguna tahu
  # file itu sengaja dipertahankan.
  $foreign = Get-ChildItem -LiteralPath $Target -Force | Where-Object {
    $_.Name -notin $ownedDirs -and $_.Name -notin $keep -and
    $_.Name -notmatch '^(manifest\.json|README.*\.md|LICENSE.*|\.gitignore|\.gitattributes)$'
  }
  if ($foreign) {
    Write-Warn2 "File/folder berikut bukan bagian extension dan dibiarkan apa adanya:"
    foreach ($f in $foreign) { Write-Step "  - $($f.Name)" }
  }

  # ---------- 6. Verifikasi hasil ----------
  $after = Get-ManifestVersion $Target
  if ($after -ne $newVersion) {
    Write-Err2 "Verifikasi gagal: manifest sekarang v$after, seharusnya v$newVersion"
    Write-Step "Memulihkan dari cadangan..."
    Remove-Item -LiteralPath $Target -Recurse -Force -ErrorAction SilentlyContinue
    Copy-Item -LiteralPath $backup -Destination $Target -Recurse -Force
    Write-Ok "Folder lama dipulihkan."
    exit 1
  }

  Write-Host ""
  Write-Ok "Berhasil: v$localVersion -> v$after"
  Write-Host ""
  Write-Host "  Langkah terakhir:" -ForegroundColor Cyan
  Write-Host "    1. Buka chrome://extensions"
  Write-Host "    2. Klik tombol reload ((reload)) pada kartu Chapter2PDF"
  Write-Host "    3. Tutup-buka popup extension"
  Write-Host ""
}
catch {
  Write-Err2 "Gagal: $($_.Exception.Message)"
  exit 1
}
finally {
  Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
