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

# WinUI focuses a control that UI Automation selects or invokes, and focusing activates its window.
# Steps run through Invoke-InBackground, which hands the foreground back to whatever had it before.
# Never call Select or Invoke without it: the window then takes the keyboard from whoever is typing.
Add-Type -Namespace Verify -Name Foreground -MemberDefinition @'
[DllImport("user32.dll")] public static extern System.IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern bool SetForegroundWindow(System.IntPtr window);
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr window, System.IntPtr processId);
[DllImport("user32.dll")] public static extern bool AttachThreadInput(uint fromThread, uint toThread, bool isAttached);
[DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
'@

# Runs $Step, then gives the foreground back if the step moved it, joining the input of the window that
# took it so Windows allows the hand-back
function Invoke-InBackground([scriptblock]$Step) {
  $previous = [Verify.Foreground]::GetForegroundWindow()
  & $Step
  # Activation follows the focus change a moment later
  $deadline = (Get-Date).AddMilliseconds(600)
  do {
    Start-Sleep -Milliseconds 50
    $current = [Verify.Foreground]::GetForegroundWindow()
  } until ($current -ne $previous -or (Get-Date) -gt $deadline)
  $hasMoved = $current -ne $previous -and $previous -ne [IntPtr]::Zero
  if (-not $hasMoved) { return }
  $ownThread = [Verify.Foreground]::GetCurrentThreadId()
  $takerThread = [Verify.Foreground]::GetWindowThreadProcessId($current, [IntPtr]::Zero)
  [void][Verify.Foreground]::AttachThreadInput($ownThread, $takerThread, $true)
  [void][Verify.Foreground]::SetForegroundWindow($previous)
  [void][Verify.Foreground]::AttachThreadInput($ownThread, $takerThread, $false)
}
