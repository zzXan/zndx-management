param([switch]$SmokeTest)
$ErrorActionPreference = 'Stop'
if (!$IsWindows -or [Runtime.InteropServices.RuntimeInformation]::OSArchitecture -ne 'X64') { throw 'Windows x64 is required.' }
$root = Split-Path $PSScriptRoot -Parent
Push-Location $root
try {
    $stage = node scripts/stage-windows.mjs
    if ($LASTEXITCODE -ne 0 -or !$stage) { throw 'Application staging failed.' }
    $temp = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString())
    $bundle = Join-Path $temp 'ZhongnanBuilding'
    $output = Join-Path $root 'release/zip/ZhongnanBuilding-win-x64'
    New-Item -ItemType Directory -Path $bundle,$output -Force | Out-Null
    try {
        Copy-Item -Path 'node_modules/electron/dist/*' -Destination $bundle -Recurse
        Rename-Item (Join-Path $bundle 'electron.exe') ZhongnanBuilding.exe
        $resources = Join-Path $bundle 'resources'
        Remove-Item (Join-Path $resources 'default_app.asar')
        $app = Join-Path $resources 'app'
        New-Item -ItemType Directory -Path $app -Force | Out-Null
        foreach ($file in @('dist', 'dist-electron', 'package.json')) {
            Copy-Item (Join-Path $stage $file) $app -Recurse
        }
        Copy-Item (Join-Path $stage 'resources/peoplecounter') $resources -Recurse
        Copy-Item 'README.md' $bundle
        Copy-Item 'docs' $bundle -Recurse
        $zip = Join-Path $output 'ZhongnanBuilding-win-x64.zip'
        Compress-Archive -Path $bundle -DestinationPath $zip -Force
        if ($SmokeTest) {
            $unpacked = Join-Path $temp 'smoke'
            Expand-Archive -Path $zip -DestinationPath $unpacked
            $exe = Join-Path $unpacked 'ZhongnanBuilding/ZhongnanBuilding.exe'
            $profile = Join-Path $temp 'profile'
            $process = Start-Process -FilePath $exe -ArgumentList "--user-data-dir=`"$profile`"" -PassThru
            try {
                $deadline = [DateTime]::UtcNow.AddSeconds(45)
                do {
                    Start-Sleep -Milliseconds 500
                    $process.Refresh()
                } until ($process.HasExited -or ($process.MainWindowHandle -ne 0 -and $process.MainWindowTitle -eq '中南大楼智能综合系统') -or [DateTime]::UtcNow -ge $deadline)
                if ($process.HasExited -or $process.MainWindowHandle -eq 0 -or $process.MainWindowTitle -ne '中南大楼智能综合系统') {
                    throw 'Extracted application did not show its dashboard window.'
                }
                Write-Host 'Windows smoke test passed: extracted application displayed its window.'
            } finally {
                if (!$process.HasExited) {
                    $null = $process.CloseMainWindow()
                    if (!$process.WaitForExit(5000)) { Stop-Process -Id $process.Id -Force; $process.WaitForExit() }
                }
                $process.Dispose()
            }
        }
        $hash = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant()
        "$hash  ZhongnanBuilding-win-x64.zip" | Set-Content (Join-Path $output 'SHA256SUMS.txt')
        Write-Host "ZIP: $zip"
    } finally {
        Remove-Item $temp -Recurse -Force -ErrorAction SilentlyContinue
        Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue
    }
} finally { Pop-Location }
