$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot/..
Add-Type -AssemblyName System.Security
$path=Join-Path $PWD '.local/deployer.dpapi'
if (!(Test-Path $path)) {
  [System.IO.Directory]::CreateDirectory((Split-Path $path)) | Out-Null
  $bytes=[Security.Cryptography.RandomNumberGenerator]::GetBytes(32)
  $protected=[Security.Cryptography.ProtectedData]::Protect($bytes,$null,'CurrentUser')
  $stream=[IO.File]::Open($path,'CreateNew')
  try {$stream.Write($protected,0,$protected.Length)} finally {$stream.Dispose()}
}
$bytes=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path),$null,'CurrentUser')
[Convert]::ToHexString($bytes) | node -e "console.log(require('viem/accounts').privateKeyToAccount('0x'+require('fs').readFileSync(0,'utf8').trim()).address)"
