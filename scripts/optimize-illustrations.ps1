# Tablet HD Illustration Optimizer for ReadSeed
# Resizes oversized JPEG illustrations (> 220 KB) to crisp 960x720 (4:3) at quality 82%
# Keeps tablet display razor-sharp while cutting APK illustration size by ~80%.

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

$files = Get-ChildItem -Path $RootDir -Recurse -Filter *.jpg
$savedTotal = 0L
$optimizedCount = 0

foreach ($file in $files) {
  if ($file.Length -lt $MinBytesToOptimize) { continue }
  $origSize = $file.Length
  $tmpPath = "$($file.FullName).opt.tmp"

  $srcImg = [System.Drawing.Image]::FromFile($file.FullName)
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

  $newSize = (Get-Item $tmpPath).Length
  if ($newSize -lt $origSize) {
    Move-Item -Force $tmpPath $file.FullName
    $savedTotal += ($origSize - $newSize)
    $optimizedCount += 1
  } else {
    Remove-Item -Force $tmpPath
  }
}

$savedMB = [Math]::Round($savedTotal / 1MB, 2)
Write-Output "Optimized $optimizedCount illustrations | Saved $savedMB MB"
