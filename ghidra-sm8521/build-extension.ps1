param(
    [string]$GhidraDir = "C:\Users\onlyu\tools\ghidra_12.1.4_PUBLIC",
    [string]$JavaHome  = "C:\Users\onlyu\tools\jdk-21.0.13.1+2"
)

$ErrorActionPreference = "Stop"
$Root = (Resolve-Path $PSScriptRoot).Path
$SlaSpec = Join-Path $Root "data\languages\sm8521.slaspec"
$JavaSrc = Join-Path $Root "src\main\java\ghidrasm8521\GameComRomLoader.java"
$BuildDir = Join-Path $Root "build"
$ClassesDir = Join-Path $BuildDir "classes"
$LibDir = Join-Path $Root "lib"
$JarPath = Join-Path $LibDir "GhidraSM8521.jar"
$DistDir = Join-Path $Root "dist"
$StageDir = Join-Path $DistDir "GhidraSM8521"
$ZipPath = Join-Path $DistDir "GhidraSM8521.zip"

$env:JAVA_HOME = $JavaHome
$env:PATH = "$JavaHome\bin;$env:PATH"

Write-Host "[1/3] Compiling SM8521 SLEIGH specification..."
$sleighBat = Join-Path $GhidraDir "support\sleigh.bat"
"" | & $sleighBat -l -u -n $SlaSpec
if ($LASTEXITCODE -ne 0) {
    throw "SLEIGH compilation failed with exit code $LASTEXITCODE"
}

Write-Host "[2/3] Compiling GameComRomLoader.java into GhidraSM8521.jar..."
if (Test-Path $ClassesDir) { Remove-Item -Recurse -Force $ClassesDir }
New-Item -ItemType Directory -Force -Path $ClassesDir, $LibDir | Out-Null

$ghidraJars = Get-ChildItem -Path (Join-Path $GhidraDir "Ghidra") -Recurse -Filter "*.jar" |
    Where-Object { $_.FullName -notmatch "\\Extensions\\" } |
    Select-Object -ExpandProperty FullName
$cp = ($ghidraJars -join ";")

& (Join-Path $JavaHome "bin\javac.exe") --release 21 -proc:none -cp $cp -d $ClassesDir $JavaSrc
if ($LASTEXITCODE -ne 0) {
    throw "javac failed with exit code $LASTEXITCODE"
}

& (Join-Path $JavaHome "bin\jar.exe") cf $JarPath -C $ClassesDir .
if ($LASTEXITCODE -ne 0) {
    throw "jar packaging failed with exit code $LASTEXITCODE"
}

Write-Host "[3/3] Packaging GhidraSM8521 extension ZIP..."
if (Test-Path $StageDir) { Remove-Item -Recurse -Force $StageDir }
if (Test-Path $ZipPath) { Remove-Item -Force $ZipPath }
New-Item -ItemType Directory -Force -Path $StageDir | Out-Null

Copy-Item (Join-Path $Root "extension.properties") $StageDir
Copy-Item (Join-Path $Root "Module.manifest") $StageDir
Copy-Item (Join-Path $Root "LICENSE") $StageDir
Copy-Item (Join-Path $Root "README.md") $StageDir
Copy-Item -Recurse (Join-Path $Root "data") $StageDir
Copy-Item -Recurse (Join-Path $Root "lib") $StageDir
Copy-Item -Recurse (Join-Path $Root "scripts") $StageDir

Compress-Archive -Path $StageDir -DestinationPath $ZipPath -Force
Remove-Item -Recurse -Force $StageDir

Write-Host "Done! Extension ready to install via Ghidra (File -> Install Extensions...):"
Write-Host "  $ZipPath"
