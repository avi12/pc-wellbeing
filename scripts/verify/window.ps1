# Finds the window `bun run dev` keeps open, so the other scripts here can drive and shoot it
# without bringing it to the front. Dot-source it: `. $PSScriptRoot/window.ps1`

$repository = (Resolve-Path "$PSScriptRoot/../..").Path

# The dev run's window process: node running src/window/window-dev.ts of this checkout
function Get-WellbeingWindow {
  $pattern = [regex]::Escape((Join-Path $repository 'src\window\window-dev.ts'))
  $process = Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
    Where-Object { $_.CommandLine -match $pattern } |
    ForEach-Object { Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue } |
    Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } |
    Select-Object -First 1
  if (-not $process) {
    throw "No PC Wellbeing window from 'bun run dev' is open (scripts/verify/window.ps1 looks for src/window/window-dev.ts). Never start or restart the dev run: ask Avi to open the window from the tray"
  }
  $process
}
