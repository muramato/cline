# One-click Cline Desktop dev launch (Windows).
#
# Puts the real bun.exe ahead of the npm cmd shim on PATH: bun's $ shell
# refuses to forward --define args containing quotes to a batch file, which
# build-desktop-runtime.ts hits when `bun` resolves to the shim.
#
# Usage:  pwsh -NoProfile -File start-cline-desktop.ps1
# Stops with Ctrl+C. First run compiles the CLI runtime and the full Tauri
# Rust crate graph (several minutes); later runs are cached.
$bunBin = Join-Path $env:APPDATA 'npm\node_modules\bun\bin'
if (Test-Path (Join-Path $bunBin 'bun.exe')) {
	$env:PATH = "$bunBin;$env:PATH"
}
$appDir = $PSScriptRoot
if (-not (Test-Path (Join-Path $appDir 'package.json'))) {
	$appDir = 'd:\git\cline\apps\examples\desktop-app'
}
Set-Location $appDir
bun run dev