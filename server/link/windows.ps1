# Oddman OS Hub link, for Windows.
# It tells your own Oddman OS how this computer is doing, and can do only the few things listed in Invoke-Act below.
# It never runs commands sent to it, never reads your files, and opens nothing on your network.
# To remove it: powershell -ExecutionPolicy Bypass -File "$env:LOCALAPPDATA\OddmanHub\link.ps1" remove
param([string]$Mode = 'run')
$HostUrl = '@HOST@'; $Id = '@ID@'; $Key = '@KEY@'; $ProgressPreference = 'SilentlyContinue'; $ErrorActionPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072
$Dir = Join-Path $env:LOCALAPPDATA 'OddmanHub'; $Start = Join-Path ([Environment]::GetFolderPath('Startup')) 'OddmanHub.vbs'
function Line($k, $v) { $s = ("$v" -replace '[\r\n]+', ' ').Trim(); if ($s.Length -gt 200) { $s = $s.Substring(0, 200) }; "$k=$s" }
function Remove-Link { Remove-Item $Start -Force; Remove-Item $Dir -Recurse -Force; 'The Hub link is gone from this computer.'; exit }
function Get-About {
  $c = Get-CimInstance Win32_ComputerSystem; $o = Get-CimInstance Win32_OperatingSystem; $e = Get-CimInstance Win32_SystemEnclosure; $g = Get-CimInstance Win32_VideoController | Select-Object -First 1
  Line 'os' 'Windows'; Line 'host' $env:COMPUTERNAME; Line 'name' $env:COMPUTERNAME; Line 'model' ((@("$($c.Manufacturer) $($c.Model)".Trim(), $g.Name) | Where-Object { $_ }) -join ' · '); Line 'ver' $o.Caption; Line 'chassis' ($e.ChassisTypes | Select-Object -First 1); Line 'can' 'notify say open rest sleep'
}
function Get-Stats {
  $o = Get-CimInstance Win32_OperatingSystem; $d = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'"; $b = Get-CimInstance Win32_Battery | Select-Object -First 1; $n = Get-NetAdapterStatistics
  Line 'cpu' ((Get-CimInstance Win32_Processor | Measure-Object LoadPercentage -Average).Average)
  $q = Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Where-Object { $_.Name -notmatch '^(_Total|Idle|System|powershell)' }; $c = [Environment]::ProcessorCount
  if ($q) { Line 'top' (($q | Group-Object { $_.Name -replace '#\d+$', '' } | ForEach-Object { [pscustomobject]@{ N = $_.Name -replace '[|=]', ' '; P = [math]::Round((($_.Group | Measure-Object PercentProcessorTime -Sum).Sum) / $c) } } | Where-Object { $_.P -ge 1 } | Sort-Object P -Descending | Select-Object -First 5 | ForEach-Object { "$($_.N) $($_.P)" }) -join '|') }
  if ($o) { Line 'memt' ([int64]$o.TotalVisibleMemorySize * 1024); Line 'mem' (([int64]$o.TotalVisibleMemorySize - [int64]$o.FreePhysicalMemory) * 1024); Line 'up' ([int64]((Get-Date) - $o.LastBootUpTime).TotalSeconds) }
  if ($d) { Line 'diskt' $d.Size; Line 'disk' ($d.Size - $d.FreeSpace) }
  if ($b) { Line 'batt' $b.EstimatedChargeRemaining; Line 'plug' ([int]($b.BatteryStatus -ne 1)) }
  if ($n) { Line 'rx' (($n | Measure-Object ReceivedBytes -Sum).Sum); Line 'tx' (($n | Measure-Object SentBytes -Sum).Sum) }
}
function Get-Near {
  Get-Printer | Where-Object { $_.Name -notmatch 'PDF|XPS|OneNote|Fax' } | ForEach-Object { "near=printer|$($_.Name -replace '\|', ' ')|$(if ("$($_.PrinterStatus)" -eq 'Offline') { 'off' } else { 'idle' })" }
  $t = Get-Command tailscale; if ($t) { & $t.Source status | ForEach-Object { $p = $_ -split '\s+'; if ($p[0] -like '100.*') { "near=tailscale|$($p[1])|$(if ($_ -match 'offline') { 'off' } else { 'on' })|$($p[3])" } } }
}
function Show-Note($v) { Add-Type -AssemblyName System.Windows.Forms, System.Drawing; $n = New-Object System.Windows.Forms.NotifyIcon; $n.Icon = [System.Drawing.SystemIcons]::Information; $n.Visible = $true; $n.ShowBalloonTip(8000, 'Oddman OS', $v, 'None'); Start-Sleep 5; $n.Dispose() }
function Invoke-Words($v) { Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).Speak($v) }
function Invoke-Sleep { Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false) }
function Invoke-Act($a, $b) { # the whole list of things it can do. Anything else is refused.
  $v = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String("$b"))
  switch ($a) {
    'notify' { Show-Note $v; return $true }
    'say' { Invoke-Words $v; return $true }
    'open' { if ($v -cnotmatch '^https://[^\s"]+$') { return $false }; Start-Process $v; return $true }
    'rest' { & rundll32.exe user32.dll,LockWorkStation; return $true }
    'sleep' { Invoke-Sleep; return $true }
  }
  return $false
}
if ($Mode -eq 'remove') { Remove-Link }
if ($Mode -eq 'install') {
  New-Item -ItemType Directory -Force $Dir | Out-Null; $f = Join-Path $Dir 'link.ps1'
  Set-Content $Start "CreateObject(`"WScript.Shell`").Run `"powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"`"$f`"`" run`", 0" -Encoding Unicode
  & wscript.exe $Start; 'Linked. This computer will appear in your Hub in a few seconds.'; exit
}
$n = 0; $did = @(); $near = @(); $last = [datetime]::MinValue
while ($true) {
  if (((Get-Date) - $last).TotalSeconds -ge 900) { $last = Get-Date; $near = @(Get-Near) }
  $out = @(); if ($n % 60 -eq 0) { $out += Get-About }; $out += Get-Stats; if ($n % 6 -le 1 -and $near.Count) { $out += $near; $out += 'nearset=1' }; $out += $did
  $r = $null; try { $r = Invoke-WebRequest "$HostUrl/hub/link" -Method Post -UseBasicParsing -TimeoutSec 50 -Headers @{ Authorization = "Bearer $Id.$Key" } -ContentType 'text/plain; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes(($out -join "`n"))) -ErrorAction Stop } catch { $n = 0; Start-Sleep 20; continue }
  $n++; $did = @(); $text = if ($r.Content -is [byte[]]) { [Text.Encoding]::UTF8.GetString($r.Content) } else { "$($r.Content)" }
  foreach ($l in ($text -split "`n")) { if ($l -eq 'bye') { Remove-Link } elseif ($l -eq 'about') { $n = 0 } elseif ($l -like 'do *') { $p = $l -split ' '; $ok = $false; try { $ok = Invoke-Act $p[2] $p[3] } catch { $ok = $false }; $did += "done=$($p[1]) $(if ($ok) { 'ok' } else { 'no' })" } }
}
