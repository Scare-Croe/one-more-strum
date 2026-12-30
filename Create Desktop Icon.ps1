# Puts a One More Strum shortcut on your Desktop. Run it once.
$dir = $PSScriptRoot

# ---- the shortcut ----
$desk = [Environment]::GetFolderPath('Desktop')
$sh = New-Object -ComObject WScript.Shell
$lnk = $sh.CreateShortcut((Join-Path $desk 'One More Strum.lnk'))
$lnk.TargetPath = "$env:SystemRoot\System32\wscript.exe"
$lnk.Arguments = '"' + (Join-Path $dir 'PlayAlong.vbs') + '"'
$lnk.WorkingDirectory = $dir
$lnk.IconLocation = (Join-Path $dir 'one-more-strum.ico')
$lnk.Description = 'One More Strum: learn guitar'
$lnk.Save()
Write-Host "Done. The One More Strum icon is on your Desktop."
