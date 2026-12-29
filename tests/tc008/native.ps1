param([switch]$LockTest,[switch]$LibraryTest)
# UI Automation targets only test processes. Never type on the global desktop.
$ev=(Resolve-Path evidence/20261225-win10-t006/TC-006).Path
$ErrorActionPreference='Stop'
$isolation=Join-Path (Resolve-Path '.tools').Path ('t006/native-'+[guid]::NewGuid())
$prefs=Join-Path $isolation 'prefs'
$profile=Join-Path $isolation 'profile'
$config=Join-Path $prefs 'DevBox/config.json'
New-Item -ItemType Directory -Path $prefs,$profile | Out-Null
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes,System.Drawing.Common
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class DevBoxWin {
 delegate bool Visitor(IntPtr h, IntPtr data);
 [DllImport("user32.dll")] static extern bool EnumWindows(Visitor callback, IntPtr data);
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint id);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd, System.Text.StringBuilder title,int n);
 public static IntPtr OwnWindow(int pid) {
   IntPtr found=IntPtr.Zero;
   EnumWindows((h,d)=>{
     uint id; GetWindowThreadProcessId(h,out id);
     if(id!=pid)return true;
     var name=new System.Text.StringBuilder(100);
     GetWindowText(h,name,100);
     if(name.ToString()!="DevBox")return true;
     found=h;
     return false;
   },IntPtr.Zero);
   return found;
 }
 [StructLayout(LayoutKind.Sequential)] public struct RECT {public int left,top,right,bottom;}
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hwnd, out RECT rect);
 [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr hwnd, out RECT rect);
 [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hwnd,IntPtr after,int x,int y,int w,int h,uint flags);
 [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hwnd,int command);
 [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hwnd,IntPtr hdc,uint flags);
 [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr hwnd);
 [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr value);
 [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr hwnd,uint msg,IntPtr wp,IntPtr lp);
 [DllImport("user32.dll")] public static extern IntPtr FindWindowEx(IntPtr hwnd,IntPtr childAfter,string className,string title);
}
'@
$null=[DevBoxWin]::SetThreadDpiAwarenessContext(-4)
$ae=[System.Windows.Automation.AutomationElement]
$tree=[System.Windows.Automation.TreeScope]::Descendants
$all=[System.Windows.Automation.Condition]::TrueCondition
function Set-DevWindowSize([int]$w,[int]$h) {
 if(![DevBoxWin]::SetWindowPos($hwnd,0,0,0,$w,$h,0x16)){throw 'resize failed'}
 Start-Sleep -Milliseconds 450
}
function Get-DevSize {
 $rect=New-Object DevBoxWin+RECT
 $client=New-Object DevBoxWin+RECT
 if(![DevBoxWin]::GetWindowRect($hwnd,[ref]$rect) -or ![DevBoxWin]::GetClientRect($hwnd,[ref]$client)){throw 'GetRect failed'}
 [pscustomobject]@{outerW=$rect.right-$rect.left;outerH=$rect.bottom-$rect.top;clientW=$client.right;clientH=$client.bottom;dpi=[DevBoxWin]::GetDpiForWindow($hwnd)}
}
function Save-DevWindow([string]$file) {
 $size=Get-DevSize
 $bitmap = [Drawing.Bitmap]::new($size.outerW,$size.outerH)
 try{
  $g=[Drawing.Graphics]::FromImage($bitmap)
  try {
   $dc=$g.GetHdc()
   try{if(![DevBoxWin]::PrintWindow($hwnd,$dc,2)){throw 'PrintWindow failed'}} finally {$g.ReleaseHdc($dc)}
  }finally{$g.Dispose()}
  $bitmap.Save([IO.Path]::GetFullPath($file),[Drawing.Imaging.ImageFormat]::Png)
 }finally{$bitmap.Dispose()}
}
function Start-DevWindow {
 $script:proc = Start-Process -FilePath (Resolve-Path build/bin/DevBox.exe).Path -WindowStyle Hidden -PassThru -Environment @{ APPDATA=$prefs; WEBVIEW2_USER_DATA_FOLDER=$profile; TEMP=$isolation; TMP=$isolation }
 for($i=0; $i -lt 40; $i++){
  Start-Sleep -Milliseconds 200
  $script:hwnd=[DevBoxWin]::OwnWindow($proc.Id)
  if($hwnd -ne 0){break}
 }
 if($hwnd -eq 0){throw 'Window not ready'}
 $null=[DevBoxWin]::ShowWindow($hwnd,4)
 Start-Sleep -Milliseconds 1400
 $null=[DevBoxWin]::ShowWindow($hwnd,4)
 Set-DevWindowSize 1280 800
 $proc.Refresh()
 $script:root=$ae::FromHandle($hwnd)
 Start-Sleep -Milliseconds 1300
}
function Close-DevWindow {
 if(!$proc.HasExited){$sent=[DevBoxWin]::PostMessage($hwnd,0x10,0,0); $closed=$proc.WaitForExit(5000); "close_sent=$sent exited=$closed code=$($proc.ExitCode)"}
 if(!$proc.HasExited){$proc.Kill(); Write-Warning "Test window did not close"; exit 2}
}

function Find-DevControl([string]$name) {
 $condition=[System.Windows.Automation.PropertyCondition]::new($ae::NameProperty,$name)
 return $root.FindFirst($tree,$condition)
}
function Invoke-DevControl([string]$name) {
 $control = $root.FindAll($tree,$all) | Where-Object { $_.Current.ControlType -eq [System.Windows.Automation.ControlType]::Button -and $_.Current.Name -eq $name } | Select-Object -First 1
 "Invoke button $name"
 if(!$control){throw "Missing button $name"}
 if ($name -in @('切换导航栏','折叠导航栏','展开导航栏')){
  $expander=$control.GetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern)
  if($name -eq '折叠导航栏'){$expander.Collapse()}else{$expander.Expand()}
 } elseif($name -match '^(收藏|取消收藏)') {
  $control.GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern).Toggle()
 } else {
  $invoker=$control.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
  $invoker.Invoke()
 }
 Start-Sleep -Milliseconds 430
}
function Get-DevButtons {
 $root.FindAll($tree,$all) | Where-Object { $_.Current.ControlType -eq [System.Windows.Automation.ControlType]::Button } | ForEach-Object { if($_.Current.HasKeyboardFocus){"*$($_.Current.Name)"}else{$_.Current.Name} }
}
function Test-DevHome {
 for($i=0; $i -lt 16; $i++){
  $controls=@(Get-DevButtons)
  if($controls.Count){break}
  Start-Sleep -Milliseconds 250
 }
 if (!$controls.Count){$root.FindAll($tree,$all) | Select-Object -First 12 | ForEach-Object { "$($_.Current.ClassName) $($_.Current.Name)" }}
 "Home buttons=$($controls -join ',')"
 if($controls.Count -ne 13 -or @($controls -eq '时间戳转换').Count -ne 2 -or @($controls -eq 'JSON 工具').Count -ne 2 -or $controls -notcontains '设置'){throw 'Home inventory'}
}
function Test-DevStatus([string]$label){
 $match=$root.FindAll($tree,$all) | Where-Object { $_.Current.Name -like "*$label*" }|Select-Object -First 1
 if(!$match){throw "Missing $label"}
 "Status $label"
}
if ($LibraryTest) {
 try {
  Start-DevWindow
  Test-DevHome
  Invoke-DevControl '我的收藏'
  Test-DevStatus '还没有收藏工具'
  Invoke-DevControl '最近使用'
  Test-DevStatus '本次会话还没有使用记录'
  Invoke-DevControl '首页'
  Invoke-DevControl '收藏JSON 工具'
  Invoke-DevControl 'JSON 工具'
  Test-DevStatus '取消收藏JSON 工具'
  Invoke-DevControl '最近使用'
  Test-DevStatus '清空记录'
  Close-DevWindow
  Start-DevWindow
  Invoke-DevControl '最近使用'
  Test-DevStatus '本次会话还没有使用记录'
  Invoke-DevControl '我的收藏'
  Test-DevStatus '取消收藏JSON 工具'
  Save-DevWindow "$ev/native-favorites.png"
  Invoke-DevControl '取消收藏JSON 工具'
  Test-DevStatus '还没有收藏工具'
  $data=Get-Content -Raw -LiteralPath $config | ConvertFrom-Json
  if($data.favoriteToolIds.Count -ne 0){throw 'Favorite removal failed'}
 } finally {if($proc){Close-DevWindow}}
 return
}
if ($LockTest) {
 $first=$null
 $proc=$null
 try {
  Start-DevWindow
  Invoke-DevControl '切换到深色主题'
  $previous=(Get-FileHash -LiteralPath $config).Hash
  $first=$proc
  $firstHandle=$hwnd
  $profile=Join-Path $isolation 'profile2'
  New-Item -ItemType Directory -Path $profile | Out-Null
  Start-DevWindow
  Test-DevStatus '无法读取偏好'
  Invoke-DevControl '切换到深色主题'
  Test-DevStatus '无法保存偏好'
  Invoke-DevControl '切换到浅色主题'
  Test-DevStatus '无法保存偏好'
  if((Get-FileHash -LiteralPath $config).Hash -ne $previous){throw 'Second instance overwrote file'}
  Invoke-DevControl 'JSON 工具'
  Invoke-DevControl '校验'
  Test-DevStatus '请输入 JSON'
  Save-DevWindow "$ev/native-lock.png"
  if(![DevBoxWin]::PostMessage($firstHandle,0x10,0,0) -or !$first.WaitForExit(5000)){throw 'Could not close first instance'}
  Invoke-DevControl '重试'
  if((Get-Content -LiteralPath $config -Raw | ConvertFrom-Json).theme -ne 'light'){throw 'Retry did not persist'}
  if(Find-DevControl '重试'){throw 'Warning not cleared'}
  "Two processes with independent WebView profiles and shared config: protected while locked, retry saved after release."
 } finally {
  if($first -and !$first.HasExited){
   $null=[DevBoxWin]::PostMessage($firstHandle,0x10,0,0)
   if(!$first.WaitForExit(5000)){$first.Kill()}
  }
  if($proc){ Close-DevWindow }
 }
 return
}
try {
 Start-DevWindow
 Get-DevSize
 Save-DevWindow "$ev/native-home.png"
 Test-DevHome
 Invoke-DevControl 'JSON 工具'
 "JSON buttons=$((Get-DevButtons) -join ',')"
 $field=Find-DevControl '输入'
 if(!$field){throw 'input not found'}
 $edit=$root.FindAll($tree,$all) |Where-Object {$_.Current.Name -eq '输入' -and $_.Current.ControlType -eq [System.Windows.Automation.ControlType]::Edit}|Select-Object -First 1
 if(!$edit){$root.FindAll($tree,$all) | Where-Object {$_.Current.Name -eq '输入'} | ForEach-Object {$_.Current.ControlType.ProgrammaticName}; throw 'Missing editable field'}
 $edit.SetFocus()
 Start-Sleep -Milliseconds 120
 $handle=$root.FindFirst($tree,[System.Windows.Automation.PropertyCondition]::new($ae::ClassNameProperty,'Chrome_WidgetWin_1')).Current.NativeWindowHandle
 if(!$handle){throw 'WebView2 handle'}
 foreach($char in '[1,2,3]'.ToCharArray()){
   if(![DevBoxWin]::PostMessage($handle,0x102,[int]$char,1)){throw 'WM_CHAR'}
 }
 Start-Sleep -Milliseconds 360
 Invoke-DevControl '格式化'
 Test-DevStatus '格式化完成'
 Save-DevWindow "$ev/native-format.png"
 Invoke-DevControl '压缩'
 Test-DevStatus '压缩完成'
 Invoke-DevControl '校验'
 Test-DevStatus '校验通过'
 Invoke-DevControl '清空'
 Invoke-DevControl '校验'
 Test-DevStatus '请输入 JSON'
 Set-DevWindowSize 900 680
 Save-DevWindow "$ev/native-stacked.png"
 Set-DevWindowSize 760 520
 Invoke-DevControl '切换导航栏'
 if(!(Find-DevControl '首页')){throw 'drawer open'}
 Invoke-DevControl '首页'
 if(((Get-DevButtons) -contains '首页') -or !(Find-DevControl '切换导航栏')){throw 'drawer close'}
 Set-DevWindowSize 1280 800
 Invoke-DevControl 'JSON 工具'
 Invoke-DevControl '校验'
 Test-DevStatus '请输入 JSON'
 Close-DevWindow
 Start-DevWindow
 Test-DevHome
 Invoke-DevControl 'JSON 工具'
 Invoke-DevControl '校验'
 Test-DevStatus '请输入 JSON'
 "Restarted with blank input"
 Invoke-DevControl '时间戳转换'
 $field=$root.FindAll($tree,$all) | Where-Object { $_.Current.ControlType -eq [System.Windows.Automation.ControlType]::Edit } | Select-Object -First 1
 if(!$field){throw 'Timestamp input missing'}
 $field.SetFocus()
 Start-Sleep -Milliseconds 150
 $handle=$root.FindFirst($tree,[System.Windows.Automation.PropertyCondition]::new($ae::ClassNameProperty,'Chrome_WidgetWin_1')).Current.NativeWindowHandle
 if(!$handle -or ![DevBoxWin]::PostMessage($handle,0x102,48,1)){throw 'Timestamp WM_CHAR'}
 Start-Sleep -Milliseconds 200
 Invoke-DevControl '转换 →'
 Test-DevStatus '1970-01-01 08:00:00'
 Save-DevWindow "$ev/native-timestamp.png"
 Invoke-DevControl '将结果用于反向转换'
 Invoke-DevControl '转换 →'
 Test-DevStatus '将结果用于反向转换'
 Invoke-DevControl '清空输入和结果'
 Invoke-DevControl '转换 →'
 Test-DevStatus '请检查日期'
 Invoke-DevControl '重置'
 Invoke-DevControl 'JSON 工具'
 Invoke-DevControl '时间戳转换'
 Invoke-DevControl '转换 →'
 Test-DevStatus '请输入十进制'
 "Timestamp reset and navigation passed"

 Invoke-DevControl '设置'
 Invoke-DevControl '切换到深色主题'
 Invoke-DevControl '折叠导航栏'
 $current=Get-Content -LiteralPath $config -Raw | ConvertFrom-Json
 if($current.theme -ne 'dark' -or !$current.settings.sidebarCollapsed){throw 'Unexpected saved preferences'}
 Close-DevWindow
 Start-DevWindow
 Test-DevHome
 Test-DevStatus '切换到浅色主题'
 Test-DevStatus '展开导航栏'
 Invoke-DevControl '设置'
 Save-DevWindow "$ev/native-restored.png"
 "Restart restored both preferences"
 Close-DevWindow
 $backup=Get-Content -LiteralPath "$config.bak" -Raw | ConvertFrom-Json
 if($backup.theme -ne 'dark' -or $backup.settings.sidebarCollapsed){throw 'Unexpected backup'}
 Set-Content -LiteralPath $config -Value '{' -NoNewline
 Start-DevWindow
 Test-DevStatus '已从备份恢复'
 Test-DevStatus '切换到浅色主题'
 Test-DevStatus '折叠导航栏'
 Save-DevWindow "$ev/native-backup.png"
 Close-DevWindow
 if((Get-Content -LiteralPath $config -Raw) -ne '{'){throw 'Invalid primary overwritten on read'}
 Set-Content -LiteralPath "$config.bak" -Value '{' -NoNewline
 Start-DevWindow
 Test-DevStatus '已使用默认偏好'
 Test-DevStatus '切换到深色主题'
 Test-DevStatus '折叠导航栏'
 Save-DevWindow "$ev/native-defaults.png"
 "Backup and default fallback passed"
} finally { if($proc){ Close-DevWindow } }
