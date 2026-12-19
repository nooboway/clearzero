$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot/..
Add-Type -AssemblyName System.Security
try {
 foreach($id in 'deployer','B'){
 $path=Join-Path $PWD ".local/$id.dpapi"
 $bytes=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path),$null,'CurrentUser')
 $name=if($id -eq 'deployer'){'CLEARZERO_TEST_SIGNER'}else{"CZ_$id"}
 [Environment]::SetEnvironmentVariable($name,'0x'+[Convert]::ToHexString($bytes),'Process')
 }
 node phase3/browser-fund.mjs @args
 if($LASTEXITCODE){throw 'Scenario script stopped'}
} finally {
 foreach($name in 'CLEARZERO_TEST_SIGNER','CZ_B','CZ_C','CZ_D','CZ_E'){[Environment]::SetEnvironmentVariable($name,$null,'Process')}
}
