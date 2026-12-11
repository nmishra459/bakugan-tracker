# Creates a disposable certificate only on the CI runner. Never exports the private key.
param([ValidateSet('standard','offline')][string]$Edition = 'offline', [switch]$Persistent, [switch]$ReleaseBuild)
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true') { throw 'This script is for the disposable GitHub Actions preview runner.' }
Set-Location (Join-Path $PSScriptRoot '..')
$out = Join-Path (Get-Location) 'signed-preview'
New-Item -ItemType Directory -Path $out -Force | Out-Null
$cer = Join-Path $out 'Bakugan-Tracker-Preview.cer'
$config = Join-Path $env:RUNNER_TEMP 'bakugan-signing.json'
$pfx = Join-Path $env:RUNNER_TEMP ('signing-' + [guid]::NewGuid().ToString('N') + '.pfx')
$cert = $null
try {
    if ($Persistent) {
        if (-not $env:BAKUGAN_SIGNING_PFX -or -not $env:BAKUGAN_SIGNING_PASSWORD -or -not $env:BAKUGAN_SIGNING_THUMBPRINT) {
            throw 'Persistent signing requested but protected certificate settings are missing.'
        }
        [IO.File]::WriteAllBytes($pfx,[Convert]::FromBase64String($env:BAKUGAN_SIGNING_PFX))
        $password = ConvertTo-SecureString $env:BAKUGAN_SIGNING_PASSWORD -AsPlainText -Force
        $imported = @(Import-PfxCertificate -FilePath $pfx -CertStoreLocation 'Cert:\CurrentUser\My' -Password $password)
        $cert = $imported | Where-Object { $_.HasPrivateKey -and $_.Thumbprint -eq $env:BAKUGAN_SIGNING_THUMBPRINT } | Select-Object -First 1
        if (-not $cert -or $cert.Subject -ne $cert.Issuer -or $cert.NotAfter -le (Get-Date)) { throw 'Expected valid self-signed private signing identity not found.' }
        if (-not ($cert.EnhancedKeyUsageList | Where-Object { $_.ObjectId -eq '1.3.6.1.5.5.7.3.3' })) { throw 'Certificate is not authorized for code signing.' }
        Remove-Item -LiteralPath $pfx -Force
        Remove-Item Env:\BAKUGAN_SIGNING_PFX,Env:\BAKUGAN_SIGNING_PASSWORD,Env:\BAKUGAN_SIGNING_THUMBPRINT -ErrorAction SilentlyContinue
    } else {
        Write-Host 'Creating ephemeral software-backed code-signing certificate'
        $cert = New-SelfSignedCertificate -Type CodeSigningCert -Subject 'CN=Bakugan Tracker Preview' -CertStoreLocation 'Cert:\CurrentUser\My' -Provider 'Microsoft Software Key Storage Provider' -KeyAlgorithm RSA -KeyLength 3072 -HashAlgorithm SHA256 -KeyExportPolicy NonExportable -NotAfter (Get-Date).AddYears(2)
    }
    Write-Host "Certificate created: $($cert.Thumbprint)"
    Export-Certificate -Cert $cert -FilePath $cer | Out-Null
    # Trust only on this disposable runner, so signature validation can check the complete chain.
    Write-Host 'Trusting the preview certificate in the disposable machine stores (noninteractive)'
    Import-Certificate -FilePath $cer -CertStoreLocation 'Cert:\LocalMachine\Root' | Out-Null
    Import-Certificate -FilePath $cer -CertStoreLocation 'Cert:\LocalMachine\TrustedPublisher' | Out-Null
    Write-Host 'Certificate trust installed; starting Tauri build'
    $webviewMode = if ($Edition -eq 'standard') { 'downloadBootstrapper' } else { 'offlineInstaller' }
    Write-Host "Building $Edition installer ($webviewMode)"
    @{bundle=@{windows=@{certificateThumbprint=$cert.Thumbprint;digestAlgorithm='sha256';webviewInstallMode=@{type=$webviewMode;silent=$true}}}} |
        ConvertTo-Json -Depth 5 | Set-Content -Path $config -Encoding utf8
    if ($ReleaseBuild) {
        if (-not $Persistent) { throw 'Release builds require persistent Authenticode signing.' }
        if (-not $env:TAURI_SIGNING_PRIVATE_KEY -or -not $env:BK_UPDATER_PUBLIC_KEY -or -not $env:BK_RELEASE_VERSION) {
            throw 'Release updater signing configuration is missing.'
        }
        if ($env:BK_RELEASE_VERSION -notmatch '^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)) { throw 'Invalid release version.' }
        if ($env:BK_RELEASE_VERSION -ne (Get-Content package.json -Raw | ConvertFrom-Json).version) { throw 'Release version differs from package.json.' }
        $releaseConfig = Get-Content -LiteralPath $config -Raw | ConvertFrom-Json
        $releaseConfig | Add-Member -NotePropertyName version -NotePropertyValue $env:BK_RELEASE_VERSION
        $releaseConfig.bundle | Add-Member -NotePropertyName createUpdaterArtifacts -NotePropertyValue $true
        $releaseConfig | Add-Member -NotePropertyName plugins -NotePropertyValue @{updater=@{
            pubkey=$env:BK_UPDATER_PUBLIC_KEY
            endpoints=@('https://github.com/nmishra459/bakugan-tracker/releases/latest/download/latest.json')
            windows=@{installMode='quiet'}
        }}
        $releaseConfig | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $config -Encoding utf8
        $env:BK_UPDATER_ENABLED = '1'
    }
    & npm.cmd run desktop:build -- --config $config
    if ($LASTEXITCODE -ne 0) { throw 'Signed build failed.' }
    Copy-Item -LiteralPath 'desktop-dist/native-notices.txt' -Destination (Join-Path $out 'native-notices.txt')
    $release = Join-Path (Get-Location) 'src-tauri/target/release'
    $apps = @(Get-ChildItem $release -File -Filter '*.exe' | Where-Object { $_.BaseName -in @('bakugan-collection','Bakugan Collection','Bakugan Tracker','BakuganTracker') })
    $installers = @(Get-ChildItem (Join-Path $release 'bundle/nsis') -File -Filter '*.exe')
    if ($apps.Count -ne 1 -or $installers.Count -lt 1) { throw 'Expected app executable and installer not found.' }
    # Tauri may restore the original build-directory executable after bundling.
    # Verify the distributed installer, then install silently into an isolated runner folder
    # and verify the exact executable that users will receive.
    function Assert-SignedFile($file) {
        $sig = Get-AuthenticodeSignature -LiteralPath $file.FullName
        Write-Host "$($file.FullName): $($sig.Status) $($sig.StatusMessage)"
        if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Thumbprint -ne $cert.Thumbprint) {
            throw "Unexpected signature on $($file.Name): $($sig.Status)"
        }
        "$($file.Name) SHA256 $((Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash)"
    }
    $rawSig = Get-AuthenticodeSignature -LiteralPath $apps[0].FullName
    Write-Host "Unbundled build-directory executable: $($rawSig.Status) (diagnostic only)"
    $report = foreach ($installer in $installers) {
        $verified = Assert-SignedFile $installer
        $verified -replace [regex]::Escape($installer.Name), "Bakugan-Tracker-$Edition-x64-setup.exe"
        $installDir = Join-Path $env:RUNNER_TEMP ('bakugan-install-' + [guid]::NewGuid().ToString('N'))
        Write-Host "Installing verified package silently into $installDir"
        # NSIS requires /D= to be last, with no surrounding quotes.
        $process = Start-Process -FilePath $installer.FullName -ArgumentList "/S /D=$installDir" -PassThru
        if (-not $process.WaitForExit(240000)) {
            $process.Kill()
            throw 'Silent installation timed out.'
        }
        if ($process.ExitCode -ne 0) { throw "Silent installer exited $($process.ExitCode)." }
        $installed = Get-Item -LiteralPath (Join-Path $installDir 'bakugan-collection.exe')
        Assert-SignedFile $installed
        Write-Host "Installed product: $($installed.VersionInfo.ProductName)"
        Write-Host "Installed version: $($installed.VersionInfo.ProductVersion)"
        # Reinstall in place with a sentinel in the existing WebView profile.
        # This checks installer behavior, not the contents of IndexedDB.
        $identity = 'com.nmishra.bakugan.collection'
        $profile = Join-Path $env:LOCALAPPDATA $identity
        New-Item -ItemType Directory -Path $profile -Force | Out-Null
        $sentinel = Join-Path $profile ('upgrade-check-' + [guid]::NewGuid().ToString('N') + '.txt')
        $token = [guid]::NewGuid().ToString()
        Set-Content -LiteralPath $sentinel -Value $token
        try {
            $upgrade = Start-Process -FilePath $installer.FullName -ArgumentList "/S /D=$installDir" -PassThru
            if (-not $upgrade.WaitForExit(240000)) { $upgrade.Kill(); throw 'In-place reinstall timed out.' }
            if ($upgrade.ExitCode -ne 0) { throw "In-place reinstall exited $($upgrade.ExitCode)." }
            if (-not (Test-Path -LiteralPath $sentinel) -or (Get-Content -LiteralPath $sentinel -Raw).Trim() -ne $token) {
                throw 'Reinstall removed existing application profile data.'
            }
            $installed = Get-Item -LiteralPath (Join-Path $installDir 'bakugan-collection.exe')
            $null = Assert-SignedFile $installed
            Write-Host 'In-place reinstall preserved application profile sentinel and executable signature.'
        } finally {
            Remove-Item -LiteralPath $sentinel -ErrorAction SilentlyContinue
        }
        # Launch only the verified executable, and confirm it stays alive.
        $stdout = Join-Path $env:RUNNER_TEMP 'bakugan-startup.stdout'
        $stderr = Join-Path $env:RUNNER_TEMP 'bakugan-startup.stderr'
        $app = Start-Process -FilePath $installed.FullName -PassThru -RedirectStandardOutput $stdout -RedirectStandardError $stderr
        try {
            Start-Sleep -Seconds 8
            $app.Refresh()
            if ($app.HasExited) {
                Get-Content -LiteralPath $stderr -ErrorAction SilentlyContinue | Write-Host
                throw "Installed app exited during startup: $($app.ExitCode)"
            }
            Write-Host 'Installed app survived startup smoke check.'
        } finally {
            if (-not $app.HasExited) { Stop-Process -Id $app.Id -Force }
        }
    }
    foreach ($installer in $installers) {
        Copy-Item -LiteralPath $installer.FullName -Destination (Join-Path $out ("Bakugan-Tracker-$Edition-x64-setup.exe"))
    }
    if ($ReleaseBuild) {
        $signature = Get-Item -LiteralPath ($installers[0].FullName + '.sig')
        Copy-Item -LiteralPath $signature.FullName -Destination (Join-Path $out "Bakugan-Tracker-$Edition-x64-setup.exe.sig")
    }
    $builtCommit = (& git rev-parse HEAD).Trim()
    if ($LASTEXITCODE -ne 0 -or $builtCommit -notmatch '^[0-9a-f]{40}$') { throw 'Cannot identify built commit.' }
    @("Commit: $builtCommit","Certificate thumbprint: $($cert.Thumbprint)","Certificate SHA256: $((Get-FileHash -LiteralPath $cer -Algorithm SHA256).Hash)","Expires: $($cert.NotAfter.ToString('o'))",$report) | Set-Content (Join-Path $out 'SIGNATURES.txt')
    Get-Content (Join-Path $out 'SIGNATURES.txt')
} finally {
    Remove-Item $config,$pfx -ErrorAction SilentlyContinue
    Remove-Item Env:\TAURI_SIGNING_PRIVATE_KEY,Env:\TAURI_SIGNING_PRIVATE_KEY_PASSWORD,Env:\BK_UPDATER_ENABLED -ErrorAction SilentlyContinue
    if ($cert) {
        Remove-Item "Cert:\CurrentUser\My\$($cert.Thumbprint)" -ErrorAction SilentlyContinue
        foreach ($store in @('Root','TrustedPublisher')) {
            Remove-Item "Cert:\LocalMachine\$store\$($cert.Thumbprint)" -ErrorAction SilentlyContinue
        }
    }
}
) { throw 'Invalid release version.' }
        $releaseConfig = Get-Content -LiteralPath $config -Raw | ConvertFrom-Json
        $releaseConfig | Add-Member -NotePropertyName version -NotePropertyValue $env:BK_RELEASE_VERSION
        $releaseConfig.bundle | Add-Member -NotePropertyName createUpdaterArtifacts -NotePropertyValue $true
        $releaseConfig | Add-Member -NotePropertyName plugins -NotePropertyValue @{updater=@{
            pubkey=$env:BK_UPDATER_PUBLIC_KEY
            endpoints=@('https://github.com/nmishra459/bakugan-tracker/releases/latest/download/latest.json')
            windows=@{installMode='quiet'}
        }}
        $releaseConfig | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $config -Encoding utf8
        $env:BK_UPDATER_ENABLED = '1'
    }
    & npm.cmd run desktop:build -- --config $config
    if ($LASTEXITCODE -ne 0) { throw 'Signed build failed.' }
    Copy-Item -LiteralPath 'desktop-dist/native-notices.txt' -Destination (Join-Path $out 'native-notices.txt')
    $release = Join-Path (Get-Location) 'src-tauri/target/release'
    $apps = @(Get-ChildItem $release -File -Filter '*.exe' | Where-Object { $_.BaseName -in @('bakugan-collection','Bakugan Collection','Bakugan Tracker','BakuganTracker') })
    $installers = @(Get-ChildItem (Join-Path $release 'bundle/nsis') -File -Filter '*.exe')
    if ($apps.Count -ne 1 -or $installers.Count -lt 1) { throw 'Expected app executable and installer not found.' }
    # Tauri may restore the original build-directory executable after bundling.
    # Verify the distributed installer, then install silently into an isolated runner folder
    # and verify the exact executable that users will receive.
    function Assert-SignedFile($file) {
        $sig = Get-AuthenticodeSignature -LiteralPath $file.FullName
        Write-Host "$($file.FullName): $($sig.Status) $($sig.StatusMessage)"
        if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Thumbprint -ne $cert.Thumbprint) {
            throw "Unexpected signature on $($file.Name): $($sig.Status)"
        }
        "$($file.Name) SHA256 $((Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash)"
    }
    $rawSig = Get-AuthenticodeSignature -LiteralPath $apps[0].FullName
    Write-Host "Unbundled build-directory executable: $($rawSig.Status) (diagnostic only)"
    $report = foreach ($installer in $installers) {
        $verified = Assert-SignedFile $installer
        $verified -replace [regex]::Escape($installer.Name), "Bakugan-Tracker-$Edition-x64-setup.exe"
        $installDir = Join-Path $env:RUNNER_TEMP ('bakugan-install-' + [guid]::NewGuid().ToString('N'))
        Write-Host "Installing verified package silently into $installDir"
        # NSIS requires /D= to be last, with no surrounding quotes.
        $process = Start-Process -FilePath $installer.FullName -ArgumentList "/S /D=$installDir" -PassThru
        if (-not $process.WaitForExit(240000)) {
            $process.Kill()
            throw 'Silent installation timed out.'
        }
        if ($process.ExitCode -ne 0) { throw "Silent installer exited $($process.ExitCode)." }
        $installed = Get-Item -LiteralPath (Join-Path $installDir 'bakugan-collection.exe')
        Assert-SignedFile $installed
        Write-Host "Installed product: $($installed.VersionInfo.ProductName)"
        Write-Host "Installed version: $($installed.VersionInfo.ProductVersion)"
        # Reinstall in place with a sentinel in the existing WebView profile.
        # This checks installer behavior, not the contents of IndexedDB.
        $identity = 'com.nmishra.bakugan.collection'
        $profile = Join-Path $env:LOCALAPPDATA $identity
        New-Item -ItemType Directory -Path $profile -Force | Out-Null
        $sentinel = Join-Path $profile ('upgrade-check-' + [guid]::NewGuid().ToString('N') + '.txt')
        $token = [guid]::NewGuid().ToString()
        Set-Content -LiteralPath $sentinel -Value $token
        try {
            $upgrade = Start-Process -FilePath $installer.FullName -ArgumentList "/S /D=$installDir" -PassThru
            if (-not $upgrade.WaitForExit(240000)) { $upgrade.Kill(); throw 'In-place reinstall timed out.' }
            if ($upgrade.ExitCode -ne 0) { throw "In-place reinstall exited $($upgrade.ExitCode)." }
            if (-not (Test-Path -LiteralPath $sentinel) -or (Get-Content -LiteralPath $sentinel -Raw).Trim() -ne $token) {
                throw 'Reinstall removed existing application profile data.'
            }
            $installed = Get-Item -LiteralPath (Join-Path $installDir 'bakugan-collection.exe')
            $null = Assert-SignedFile $installed
            Write-Host 'In-place reinstall preserved application profile sentinel and executable signature.'
        } finally {
            Remove-Item -LiteralPath $sentinel -ErrorAction SilentlyContinue
        }
        # Launch only the verified executable, and confirm it stays alive.
        $stdout = Join-Path $env:RUNNER_TEMP 'bakugan-startup.stdout'
        $stderr = Join-Path $env:RUNNER_TEMP 'bakugan-startup.stderr'
        $app = Start-Process -FilePath $installed.FullName -PassThru -RedirectStandardOutput $stdout -RedirectStandardError $stderr
        try {
            Start-Sleep -Seconds 8
            $app.Refresh()
            if ($app.HasExited) {
                Get-Content -LiteralPath $stderr -ErrorAction SilentlyContinue | Write-Host
                throw "Installed app exited during startup: $($app.ExitCode)"
            }
            Write-Host 'Installed app survived startup smoke check.'
        } finally {
            if (-not $app.HasExited) { Stop-Process -Id $app.Id -Force }
        }
    }
    foreach ($installer in $installers) {
        Copy-Item -LiteralPath $installer.FullName -Destination (Join-Path $out ("Bakugan-Tracker-$Edition-x64-setup.exe"))
    }
    if ($ReleaseBuild) {
        $signature = Get-Item -LiteralPath ($installers[0].FullName + '.sig')
        Copy-Item -LiteralPath $signature.FullName -Destination (Join-Path $out "Bakugan-Tracker-$Edition-x64-setup.exe.sig")
    }
    $builtCommit = (& git rev-parse HEAD).Trim()
    if ($LASTEXITCODE -ne 0 -or $builtCommit -notmatch '^[0-9a-f]{40}$') { throw 'Cannot identify built commit.' }
    @("Commit: $builtCommit","Certificate thumbprint: $($cert.Thumbprint)","Certificate SHA256: $((Get-FileHash -LiteralPath $cer -Algorithm SHA256).Hash)","Expires: $($cert.NotAfter.ToString('o'))",$report) | Set-Content (Join-Path $out 'SIGNATURES.txt')
    Get-Content (Join-Path $out 'SIGNATURES.txt')
} finally {
    Remove-Item $config,$pfx -ErrorAction SilentlyContinue
    Remove-Item Env:\TAURI_SIGNING_PRIVATE_KEY,Env:\TAURI_SIGNING_PRIVATE_KEY_PASSWORD,Env:\BK_UPDATER_ENABLED -ErrorAction SilentlyContinue
    if ($cert) {
        Remove-Item "Cert:\CurrentUser\My\$($cert.Thumbprint)" -ErrorAction SilentlyContinue
        foreach ($store in @('Root','TrustedPublisher')) {
            Remove-Item "Cert:\LocalMachine\$store\$($cert.Thumbprint)" -ErrorAction SilentlyContinue
        }
    }
}
