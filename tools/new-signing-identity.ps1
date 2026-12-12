# Run locally on Windows. Never run this script in CI or commit its output.
param([string]$OutputDirectory = (Join-Path $env:USERPROFILE 'BakuganSigning'))
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -eq 'true') { throw 'Generate the persistent signing key on your own Windows PC.' }
New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
$pfx = Join-Path $OutputDirectory 'Bakugan-Tracker.pfx'
$cer = Join-Path $OutputDirectory 'Bakugan-Tracker.cer'
if ((Test-Path $pfx) -or (Test-Path $cer)) { throw 'Existing signing identity found. Do not overwrite it.' }
$password = Read-Host 'Choose a strong password for the private signing key' -AsSecureString
$cert = New-SelfSignedCertificate -Type CodeSigningCert -Subject 'CN=Bakugan Tracker' -CertStoreLocation 'Cert:\CurrentUser\My' -Provider 'Microsoft Software Key Storage Provider' -KeyAlgorithm RSA -KeyLength 3072 -HashAlgorithm SHA256 -KeyExportPolicy Exportable -NotAfter (Get-Date).AddYears(5)
Export-PfxCertificate -Cert $cert -FilePath $pfx -Password $password | Out-Null
Export-Certificate -Cert $cert -FilePath $cer | Out-Null
Write-Host "Public thumbprint: $($cert.Thumbprint)"
Write-Host "Private key: $pfx (keep encrypted and backed up; never commit)"
Write-Host "Public certificate: $cer"
Write-Host 'Follow docs/DESKTOP.md to configure the protected GitHub environment.'
