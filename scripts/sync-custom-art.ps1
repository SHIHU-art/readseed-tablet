# Convert user-dropped PNG/JPEG/WEBP illustrations to crisp 960x720 tablet JPEG
# and compress oversized JPEGs (> 220 KB) across public/illustrations/

param(
  [string]$RootDir = "public\illustrations",
  [int]$MaxWidth = 960,
  [int]$MaxHeight = 720,
  [int]$Quality = 82,
  [int]$MinBytesToOptimize = 225280
)

Add-Type -AssemblyName System.Drawing

$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$encoderParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encoderParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]$Quality)

function Save-ResizedJpeg([string]$srcPath, [string]$dstPath) {
  $tmpPath = "$dstPath.opt.tmp"
  $srcImg = [System.Drawing.Image]::FromFile($srcPath)
  try {
    $ratioX = $MaxWidth / $srcImg.Width
    $ratioY = $MaxHeight / $srcImg.Height
    $ratio = [Math]::Min(1.0, [Math]::Min($ratioX, $ratioY))
    $newW = [int][Math]::Round($srcImg.Width * $ratio)
    $newH = [int][Math]::Round($srcImg.Height * $ratio)

    $bmp = New-Object System.Drawing.Bitmap($newW, $newH)
    try {
      $gfx = [System.Drawing.Graphics]::FromImage($bmp)
      try {
        $gfx.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
        $gfx.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $gfx.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $gfx.Clear([System.Drawing.Color]::White)
        $gfx.DrawImage($srcImg, 0, 0, $newW, $newH)
      } finally {
        $gfx.Dispose()
      }
      $bmp.Save($tmpPath, $jpegCodec, $encoderParams)
    } finally {
      $bmp.Dispose()
    }
  } finally {
    $srcImg.Dispose()
  }
  Move-Item -Force $tmpPath $dstPath
}

$converted = 0
$optimized = 0
$savedBytes = 0L

# 1. Convert any .png / .jpeg / .bmp scene files into sceneN.jpg
$nonJpg = Get-ChildItem -Path $RootDir -Recurse -File | Where-Object { $_.Extension -match '^\.(png|jpeg|bmp)$' }
foreach ($file in $nonJpg) {
  $targetJpg = [System.IO.Path]::ChangeExtension($file.FullName, '.jpg')
  Save-ResizedJpeg $file.FullName $targetJpg
  Remove-Item -Force $file.FullName
  $converted += 1
}

# 2. Compress oversized .jpg files
$jpgFiles = Get-ChildItem -Path $RootDir -Recurse -Filter *.jpg
foreach ($file in $jpgFiles) {
  if ($file.Length -lt $MinBytesToOptimize) { continue }
  $origSize = $file.Length
  $tmpOut = "$($file.FullName).res.jpg"
  Save-ResizedJpeg $file.FullName $tmpOut
  $newSize = (Get-Item $tmpOut).Length
  if ($newSize -lt $origSize) {
    Move-Item -Force $tmpOut $file.FullName
    $savedBytes += ($origSize - $newSize)
    $optimized += 1
  } else {
    Remove-Item -Force $tmpOut
  }
}

$savedMB = [Math]::Round($savedBytes / 1MB, 2)
Write-Output "Converted $converted PNG/JPEG -> JPG | Optimized $optimized oversized JPGs | Saved $savedMB MB"
