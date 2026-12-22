# Drives the dev window through UI Automation by automation id, with no mouse, keyboard or focus change.
# bun run verify:uia -- <step>...   where a step is
#   select:<id>  pick a navigation item, span or tab      invoke:<id>  press a button
#   toggle:<id>  flip a switch                             value:<id>   print the element's name (its text)
#   wait:<id>    wait until it exists                      scroll:<id>  scroll it into view
#   bounds:<id>  print where it is                         set:<id>=<text>  type into a box
#   <id>         alone is select:<id>
# Ids are the enums in src/ui/*/automation-ids.ts, and automationIdOf({ prefix, key }) for alike controls
# (`page-apps`, `span-week`, `limit-discord`). invoke, toggle and set change Avi's real settings and data
[CmdletBinding(PositionalBinding = $false)]
param([Parameter(Position = 0, ValueFromRemainingArguments)][string[]]$Steps, [int]$TimeoutSeconds = 15)
. "$PSScriptRoot/window.ps1"
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$automation = [System.Windows.Automation.AutomationElement]
$window = Get-WellbeingWindow
$root = $automation::RootElement.FindFirst('Children', [System.Windows.Automation.PropertyCondition]::new($automation::ProcessIdProperty, $window.Id))
if (-not $root) { throw "The window of process $($window.Id) is not in the UI Automation tree yet" }

function Find-Element([string]$Id) {
  $condition = [System.Windows.Automation.PropertyCondition]::new($automation::AutomationIdProperty, $Id)
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  do {
    $found = $root.FindFirst('Descendants', $condition)
    if ($found) { return $found }
    Start-Sleep -Milliseconds 100
  } until ((Get-Date) -gt $deadline)
  throw "No element with automation id '$Id' after $TimeoutSeconds s (see src/ui/*/automation-ids.ts)"
}

# `pwsh -File` may hand the steps over as one comma separated string
foreach ($step in ($Steps -split ',' | Where-Object { $_ })) {
  $verb, $id = $step -split ':', 2
  if ($null -eq $id) { $verb, $id = 'select', $step }
  $text = $null
  if ($verb -eq 'set') { $id, $text = $id -split '=', 2 }
  if ($verb -notin 'select', 'invoke', 'toggle', 'value', 'bounds', 'scroll', 'set', 'wait') {
    throw "Unknown step '$verb' (scripts/verify/uia.ps1 lists the steps)"
  }
  $element = Find-Element $id
  Invoke-InBackground {
  switch ($verb) {
    'select' { $element.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern).Select() }
    'invoke' { $element.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke() }
    'toggle' { $element.GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern).Toggle() }
    'value' { "$id = $($element.Current.Name)" }
    'bounds' { $box = $element.Current.BoundingRectangle; "$id x=$($box.X) y=$($box.Y) w=$($box.Width) h=$($box.Height)" }
    'scroll' { $element.GetCurrentPattern([System.Windows.Automation.ScrollItemPattern]::Pattern).ScrollIntoView() }
    'set' {
      # A composite box (AutoSuggestBox) keeps its text field one level down
      $field = $element
      if (-not $field.GetSupportedPatterns().Contains([System.Windows.Automation.ValuePattern]::Pattern)) {
        $field = $element.FindFirst('Descendants', [System.Windows.Automation.PropertyCondition]::new($automation::ControlTypeProperty, [System.Windows.Automation.ControlType]::Edit))
      }
      $field.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).SetValue($text)
    }
  }
  }
}
