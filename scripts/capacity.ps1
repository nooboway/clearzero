throw 'Deprecated Phase I operation. Use GuardedClearing.'
param([ValidateSet('inputs','rounds','audit')][string]$Mode='inputs')
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot/..
Add-Type -AssemblyName System.Security
try {
 foreach($id in 'deployer','B','C','D','E','F','G','H','I','J'){
 $path=Join-Path $PWD ".local/$id.dpapi"
 if(!(Test-Path $path)){
 if($id -eq 'deployer'){throw 'Missing signer'}
 $bytes=[Security.Cryptography.RandomNumberGenerator]::GetBytes(32)
 [IO.File]::WriteAllBytes($path,[Security.Cryptography.ProtectedData]::Protect($bytes,$null,'CurrentUser'))
 }
 $bytes=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path),$null,'CurrentUser')
 $name=if($id -eq 'deployer'){'CLEARZERO_TEST_SIGNER'}else{"CZ_$id"}
 [Environment]::SetEnvironmentVariable($name,'0x'+[Convert]::ToHexString($bytes),'Process')
 }
 node scripts/capacity.mjs
 if($LASTEXITCODE){throw 'Scenario script stopped'}
} finally {
 foreach($name in 'CLEARZERO_TEST_SIGNER','CZ_B','CZ_C','CZ_D','CZ_E','CZ_F','CZ_G','CZ_H','CZ_I','CZ_J'){[Environment]::SetEnvironmentVariable($name,$null,'Process')}
}
