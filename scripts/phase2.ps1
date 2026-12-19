param([ValidateSet('restore','inputs','rounds','audit','vault','wrap','custody')][string]$Mode='inputs')
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot/..
Add-Type -AssemblyName System.Security
try {
 foreach($id in 'deployer','B','C','D','E'){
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
 if($Mode -eq "vault"){ node scripts/phase2/vault.mjs operator }else{ node "scripts/phase2/$Mode.mjs" }
 if($LASTEXITCODE){throw 'Scenario script stopped'}
} finally {
 foreach($name in 'CLEARZERO_TEST_SIGNER','CZ_B','CZ_C','CZ_D','CZ_E'){[Environment]::SetEnvironmentVariable($name,$null,'Process')}
}



