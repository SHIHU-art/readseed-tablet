# Generate pixel-exact ReadSeed Android launcher icons (adaptive foreground + legacy + round)
# and warm paper splash screens matching public/icon-512.svg (#2F6F4E + open book + sprouting leaves + golden seed)

param(
  [string]$ResDir = "D:\work\AI_PRO\Reading_Book\android\app\src\main\res"
)

Add-Type -AssemblyName System.Drawing

function Draw-ReadSeedMark([System.Drawing.Graphics]$g, [float]$cx, [float]$cy, [float]$size) {
  # Coordinate transform from SVG 512x512 space to target ($cx, $cy, $size)
  $s = $size / 512.0
  $ox = $cx - $size / 2.0
  $oy = $cy - $size / 2.0

  $pt = {
    param([float]$x, [float]$y)
    return (New-Object System.Drawing.PointF(($ox + $x * $s), ($oy + $y * $s)))
  }

  # 1. Open Cream-White Book (#FAF6EE)
  # SVG: M96 154 c56-24 112-24 160 8 c48-32 104-32 160-8 v214 c-56-24-112-24-160 8 c-48-32-104-32-160-8 V154 z
  $bookPath = New-Object System.Drawing.Drawing2D.GraphicsPath
  $bookPath.AddBezier((& $pt 96 154), (& $pt 152 130), (& $pt 208 130), (& $pt 256 162))
  $bookPath.AddBezier((& $pt 256 162), (& $pt 304 130), (& $pt 360 130), (& $pt 416 154))
  $bookPath.AddLine((& $pt 416 154), (& $pt 416 368))
  $bookPath.AddBezier((& $pt 416 368), (& $pt 360 344), (& $pt 304 344), (& $pt 256 376))
  $bookPath.AddBezier((& $pt 256 376), (& $pt 208 344), (& $pt 152 344), (& $pt 96 368))
  $bookPath.CloseFigure()
  $bookBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(250, 246, 238))
  $g.FillPath($bookBrush, $bookPath)

  # 2. Book Center Spine Line (#D9CEBC)
  $spinePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(217, 206, 188), [Math]::Max(1.2, 10.0 * $s))
  $spinePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $spinePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $g.DrawLine($spinePen, (& $pt 256 162), (& $pt 256 376))

  # 3. Right Sprouting Leaf (#7BC47F): M256 228 c0-74 58-112 118-112 c0 64-44 112-118 112 z
  $rLeaf = New-Object System.Drawing.Drawing2D.GraphicsPath
  $rLeaf.AddBezier((& $pt 256 228), (& $pt 256 154), (& $pt 314 116), (& $pt 374 116))
  $rLeaf.AddBezier((& $pt 374 116), (& $pt 374 180), (& $pt 330 228), (& $pt 256 228))
  $rLeaf.CloseFigure()
  $rLeafBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(123, 196, 127))
  $g.FillPath($rLeafBrush, $rLeaf)

  # 4. Left Sprouting Leaf (#52A466): M256 250 c0-58-48-90-96-90 c0 56 32 90 96 90 z
  $lLeaf = New-Object System.Drawing.Drawing2D.GraphicsPath
  $lLeaf.AddBezier((& $pt 256 250), (& $pt 256 192), (& $pt 208 160), (& $pt 160 160))
  $lLeaf.AddBezier((& $pt 160 160), (& $pt 160 216), (& $pt 192 250), (& $pt 256 250))
  $lLeaf.CloseFigure()
  $lLeafBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(82, 164, 102))
  $g.FillPath($lLeafBrush, $lLeaf)

  # 5. Golden Seed / Sun Circle (#F4B942): cx=256, cy=96, r=30
  $r = 30.0 * $s
  $seedBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(244, 185, 66))
  $g.FillEllipse($seedBrush, ($ox + 256.0 * $s - $r), ($oy + 96.0 * $s - $r), ($r * 2.0), ($r * 2.0))

  $bookPath.Dispose(); $bookBrush.Dispose(); $spinePen.Dispose()
  $rLeaf.Dispose(); $rLeafBrush.Dispose(); $lLeaf.Dispose(); $lLeafBrush.Dispose(); $seedBrush.Dispose()
}

function Add-RoundedRect([System.Drawing.Drawing2D.GraphicsPath]$path, [float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
}

function Save-Icon([string]$outPath, [int]$px, [string]$mode) {
  $bmp = New-Object System.Drawing.Bitmap($px, $px, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)

  $brandBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(47, 111, 78)) # #2F6F4E

  if ($mode -eq 'rounded') {
    $pad = [float]($px * 0.04)
    $side = [float]($px - $pad * 2)
    $bgPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    Add-RoundedRect $bgPath $pad $pad $side $side ($side * 0.22)
    $g.FillPath($brandBrush, $bgPath)
    $bgPath.Dispose()
    Draw-ReadSeedMark $g ($px / 2.0) ($px / 2.0) ($side * 0.96)
  } elseif ($mode -eq 'circle') {
    $pad = [float]($px * 0.04)
    $side = [float]($px - $pad * 2)
    $g.FillEllipse($brandBrush, $pad, $pad, $side, $side)
    Draw-ReadSeedMark $g ($px / 2.0) ($px / 2.0) ($side * 0.88)
  } elseif ($mode -eq 'foreground') {
    # Android Adaptive Icon safe zone: center 66% of 108dp canvas
    Draw-ReadSeedMark $g ($px / 2.0) ($px / 2.0) ($px * 0.68)
  }

  $brandBrush.Dispose()
  $g.Dispose()
  $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

function Save-Splash([string]$outPath, [int]$w, [int]$h) {
  $bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear([System.Drawing.Color]::FromArgb(250, 246, 238)) # #FAF6EE warm paper

  $minSide = [Math]::Min($w, $h)
  $badgeSide = [float]($minSide * 0.34)
  $bx = ($w - $badgeSide) / 2.0
  $by = ($h - $badgeSide) / 2.0

  $bgPath = New-Object System.Drawing.Drawing2D.GraphicsPath
  Add-RoundedRect $bgPath $bx $by $badgeSide $badgeSide ($badgeSide * 0.22)
  $brandBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(47, 111, 78))
  $g.FillPath($brandBrush, $bgPath)
  $bgPath.Dispose(); $brandBrush.Dispose()

  Draw-ReadSeedMark $g ($w / 2.0) ($h / 2.0) ($badgeSide * 0.96)

  $g.Dispose()
  $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

$densities = @(
  @{ name = 'mdpi';    legacy = 48;  fg = 108 },
  @{ name = 'hdpi';    legacy = 72;  fg = 162 },
  @{ name = 'xhdpi';   legacy = 96;  fg = 216 },
  @{ name = 'xxhdpi';  legacy = 144; fg = 324 },
  @{ name = 'xxxhdpi'; legacy = 192; fg = 432 }
)

foreach ($d in $densities) {
  $dir = Join-Path $ResDir "mipmap-$($d.name)"
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  Save-Icon (Join-Path $dir 'ic_launcher.png')            $d.legacy 'rounded'
  Save-Icon (Join-Path $dir 'ic_launcher_round.png')      $d.legacy 'circle'
  Save-Icon (Join-Path $dir 'ic_launcher_foreground.png') $d.fg     'foreground'
}

# Replace all splash screens with warm ReadSeed splash
$splashFiles = Get-ChildItem -Path $ResDir -Recurse -Filter 'splash.png'
foreach ($sf in $splashFiles) {
  $orig = [System.Drawing.Image]::FromFile($sf.FullName)
  $w = $orig.Width; $h = $orig.Height
  $orig.Dispose()
  Save-Splash $sf.FullName $w $h
}

Write-Output "Generated ReadSeed Android icons across 5 densities + $($splashFiles.Count) splash screens!"
