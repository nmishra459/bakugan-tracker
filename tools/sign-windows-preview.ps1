# Creates a disposable certificate only on the CI runner. Never exports the private key.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true') { throw 'This script is for the disposable GitHub Actions preview runner.' }
Set-Location (Join-Path $PSScriptRoot '..')
$out = Join-Path (Get-Location) 'signed-preview'
New-Item -ItemType Directory -Path $out -Force | Out-Null
Write-Host 'Creating ephemeral software-backed code-signing certificate'
$cert = New-SelfSignedCertificate -Type CodeSigningCert -Subject 'CN=Bakugan Tracker Preview' -CertStoreLocation 'Cert:\CurrentUser\My' -Provider 'Microsoft Software Key Storage Provider' -KeyAlgorithm RSA -KeyLength 3072 -HashAlgorithm SHA256 -KeyExportPolicy NonExportable -NotAfter (Get-Date).AddYears(2)
$cer = Join-Path $out 'Bakugan-Tracker-Preview.cer'
$config = Join-Path $env:RUNNER_TEMP 'bakugan-signing.json'
try {
    Write-Host "Certificate created: $($cert.Thumbprint)"
    Export-Certificate -Cert $cert -FilePath $cer | Out-Null
    # Trust only on this disposable runner, so signature validation can check the complete chain.
    Write-Host 'Trusting the preview certificate in the disposable machine stores (noninteractive)'
    Import-Certificate -FilePath $cer -CertStoreLocation 'Cert:\LocalMachine\Root' | Out-Null
    Import-Certificate -FilePath $cer -CertStoreLocation 'Cert:\LocalMachine\TrustedPublisher' | Out-Null
    Write-Host 'Certificate trust installed; starting Tauri build'
    @{bundle=@{windows=@{certificateThumbprint=$cert.Thumbprint;digestAlgorithm='sha256'}}} |
        ConvertTo-Json -Depth 5 | Set-Content -Path $config -Encoding utf8
    & npm.cmd run desktop:build -- --config $config
    if ($LASTEXITCODE -ne 0) { throw 'Signed build failed.' }
    $release = Join-Path (Get-Location) 'src-tauri/target/release'
    $apps = @(Get-ChildItem $release -File -Filter '*.exe' | Where-Object { $_.BaseName -in @('bakugan-collection','Bakugan Collection','Bakugan Tracker','BakuganTracker') })
    $installers = @(Get-ChildItem (Join-Path $release 'bundle/nsis') -File -Filter '*.exe')
    if ($apps.Count -ne 1 -or $installers.Count -lt 1) { throw 'Expected app executable and installer not found.' }
    Write-Host 'Build finished; validating app and installer signatures'
    $report = foreach ($file in @($apps + $installers)) {
        $sig = Get-AuthenticodeSignature -LiteralPath $file.FullName
        if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Thumbprint -ne $cert.Thumbprint) {
            throw "Unexpected signature on $($file.Name): $($sig.Status)"
        }
        "$($file.Name) SHA256 $((Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash)"
    }
    $installers | Copy-Item -Destination $out
    @("Commit: $env:GITHUB_SHA","Certificate thumbprint: $($cert.Thumbprint)","Certificate SHA256: $((Get-FileHash -LiteralPath $cer -Algorithm SHA256).Hash)","Expires: $($cert.NotAfter.ToString('o'))",$report) | Set-Content (Join-Path $out 'SIGNATURES.txt')
    Get-Content (Join-Path $out 'SIGNATURES.txt')
} finally {
    Remove-Item $config -ErrorAction SilentlyContinue
    Remove-Item "Cert:\CurrentUser\My\$($cert.Thumbprint)" -ErrorAction SilentlyContinue
    foreach ($store in @('Root','TrustedPublisher')) {
        Remove-Item "Cert:\LocalMachine\$store\$($cert.Thumbprint)" -ErrorAction SilentlyContinue
    }
}
