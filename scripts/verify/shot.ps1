# Screenshots the dev window with PrintWindow, so it never comes to the front, once two shots in a row match
# (no page caught mid-slide). Steps given first run through uia.ps1, such as the page or span to show:
#   bun run verify:shot -- page-apps
#   bun run verify:shot -- span-week -Out .verify/week.png
[CmdletBinding(PositionalBinding = $false)]
param([Parameter(Position = 0, ValueFromRemainingArguments)][string[]]$Steps, [string]$Out = '.verify/shot.png', [int]$Tries = 20)
. "$PSScriptRoot/window.ps1"
if ($Steps) { & "$PSScriptRoot/uia.ps1" @Steps }

Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class WindowShot {
  [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr window, out Rect rect);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr window, IntPtr context, uint flags);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
'@
[void][WindowShot]::SetProcessDPIAware()
# Asks the window to draw its composed content too (WinUI renders through DirectComposition)
$RENDER_FULL_CONTENT = 2

function Get-Shot([IntPtr]$Handle) {
  $rect = New-Object WindowShot+Rect
  [void][WindowShot]::GetWindowRect($Handle, [ref]$rect)
  $bitmap = New-Object System.Drawing.Bitmap(($rect.Right - $rect.Left), ($rect.Bottom - $rect.Top))
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $context = $graphics.GetHdc()
  [void][WindowShot]::PrintWindow($Handle, $context, $RENDER_FULL_CONTENT)
  $graphics.ReleaseHdc($context)
  $graphics.Dispose()
  $bitmap
}

$window = Get-WellbeingWindow
$path = [System.IO.Path]::GetFullPath((Join-Path $repository $Out))
[void](New-Item -ItemType Directory -Force (Split-Path $path))
$last = ''
foreach ($try in 1..$Tries) {
  $bitmap = Get-Shot $window.MainWindowHandle
  $bitmap.Save($path)
  $bitmap.Dispose()
  $hash = (Get-FileHash $path).Hash
  if ($hash -eq $last) { "shot=$path (settled after $try)"; return }
  $last = $hash
  Start-Sleep -Milliseconds 150
}
"shot=$path (never settled in $Tries tries: something is still moving)"
