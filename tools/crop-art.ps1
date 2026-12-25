Add-Type -AssemblyName System.Drawing
$root = 'c:\Users\tadfe\Downloads\DontPeak'
$out = Join-Path $root 'src\assets'
New-Item -ItemType Directory -Force -Path $out | Out-Null

$jobs = @(
  @{ src = '952373817_1932080668055305_3513323272539793191_n.jpg'; dst = 'flashlight.jpg'; x = 31; y = 697; w = 840; h = 510 },
  @{ src = '954402462_2334160377364691_6662161452940147656_n.jpg'; dst = 'window.jpg';     x = 16; y = 711; w = 862; h = 481 },
  @{ src = '958204807_1691245839209058_1582775921618791892_n.jpg'; dst = 'boot.jpg';       x = 87; y = 261; w = 770; h = 1290 },
  @{ src = '958204857_1814388649667173_4495193749343964678_n.jpg'; dst = 'axe.jpg';        x = 0;  y = 697; w = 871; h = 510 },
  @{ src = '958282244_1995803465160715_7014368276945008145_n.jpg'; dst = 'keys.jpg';       x = 87; y = 261; w = 770; h = 1290 }
)

$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$params = New-Object System.Drawing.Imaging.EncoderParameters(1)
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]90)

foreach ($j in $jobs) {
  $img = [System.Drawing.Image]::FromFile((Join-Path $root $j.src))
  $bmp = New-Object System.Drawing.Bitmap($j.w, $j.h)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $dest = New-Object System.Drawing.Rectangle(0, 0, $j.w, $j.h)
  $g.DrawImage($img, $dest, $j.x, $j.y, $j.w, $j.h, [System.Drawing.GraphicsUnit]::Pixel)
  $bmp.Save((Join-Path $out $j.dst), $codec, $params)
  $g.Dispose(); $bmp.Dispose(); $img.Dispose()
  Write-Output "saved $($j.dst)"
}
