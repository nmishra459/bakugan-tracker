# Generate native NSIS bitmap artwork from the same Pyrus icon used by the app.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Join-Path $PSScriptRoot '..\src-tauri'
$dir = Join-Path $root 'installer-art'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$icon = [System.Drawing.Image]::FromFile((Join-Path $root 'icons\128x128.png'))
function Make-Art($name, $w, $h, $side) {
    $bmp = New-Object System.Drawing.Bitmap($w,$h,[System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $white = [System.Drawing.Brushes]::White
    $red = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(196,42,28))
    $muted = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(190,196,207))
    $bold = New-Object System.Drawing.Font('Segoe UI',17,[System.Drawing.FontStyle]::Bold,[System.Drawing.GraphicsUnit]::Pixel)
    $small = New-Object System.Drawing.Font('Segoe UI',11,[System.Drawing.FontStyle]::Regular,[System.Drawing.GraphicsUnit]::Pixel)
    try {
        if ($side) {
            $g.Clear([System.Drawing.Color]::FromArgb(22,26,33))
            $g.FillRectangle($red,0,0,5,$h)
            $g.DrawImage($icon,32,48,100,100)
            $g.DrawString('Bakugan',$bold,$white,16,176)
            $g.DrawString('Tracker',$bold,$white,16,198)
            $g.DrawString('Windows desktop',$small,$muted,16,274)
        } else {
            $g.Clear([System.Drawing.Color]::White)
            $g.DrawImage($icon,102,5,46,46)
            $g.FillRectangle($red,0,54,$w,3)
        }
        $bmp.Save((Join-Path $dir $name),[System.Drawing.Imaging.ImageFormat]::Bmp)
    } finally {
        $bold.Dispose(); $small.Dispose(); $red.Dispose(); $muted.Dispose(); $g.Dispose(); $bmp.Dispose()
    }
}
try { Make-Art 'sidebar.bmp' 164 314 $true; Make-Art 'header.bmp' 150 57 $false } finally { $icon.Dispose() }
