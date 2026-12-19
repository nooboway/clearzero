throw 'Deprecated Phase I launcher. Use the guarded Phase II workflow.'
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot/..
Add-Type -AssemblyName System.Security
$bytes=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes("$PWD/.local/deployer.dpapi"),$null,'CurrentUser')
try {
  $env:CLEARZERO_TEST_SIGNER='0x'+[Convert]::ToHexString($bytes)
  node scripts/custody.mjs
  if ($LASTEXITCODE) {throw 'Counter probe failed'}
} finally {Remove-Item Env:CLEARZERO_TEST_SIGNER -ErrorAction SilentlyContinue}
