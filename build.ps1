$ErrorActionPreference = "Stop"

$Root = $PSScriptRoot
Set-Location $Root

$sdk = "$env:LOCALAPPDATA\Android\Sdk"
$bt = "$sdk\build-tools\35.0.0"
$api = "$sdk\platforms\android-35\android.jar"
$java = "$env:JAVA_HOME\bin"

$keystore = $env:PAWDIARY_KEYSTORE
$passwordFile = $env:PAWDIARY_PASSWORD_FILE

if ([string]::IsNullOrWhiteSpace($keystore) -or
    [string]::IsNullOrWhiteSpace($passwordFile)) {
    throw "Set PAWDIARY_KEYSTORE and PAWDIARY_PASSWORD_FILE."
}

# Validate prerequisites
$required = @(
    "$bt\aapt2.exe",
    "$bt\d8.bat",
    "$bt\zipalign.exe",
    "$bt\apksigner.bat",
    "$bt\core-lambda-stubs.jar",
    $api,
    "$java\javac.exe",
    "$java\jar.exe",
    $keystore,
    $passwordFile
)

foreach ($item in $required) {
    if (!(Test-Path $item)) {
        throw "Required file missing: $item"
    }
}

# Integrity check without modifying source files
py integrity.py --check
if ($LASTEXITCODE -ne 0) {
    throw "Integrity check failed."
}

# Prepare temporary build directory
$out = Join-Path $Root ("build.windows." + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $out | Out-Null
New-Item -ItemType Directory -Path "$out\java" | Out-Null
New-Item -ItemType Directory -Path "$out\classes" | Out-Null

try {
    # Compile Android resources
    & "$bt\aapt2.exe" compile --dir res -o "$out\res.zip"
    if ($LASTEXITCODE -ne 0) { throw "AAPT2 compile failed." }

    # Link resources and generate R.java
    & "$bt\aapt2.exe" link -I $api --manifest AndroidManifest.xml -A assets --java "$out\java" -o "$out\base.apk" "$out\res.zip"
    if ($LASTEXITCODE -ne 0) { throw "AAPT2 link failed." }

    # Compile Java source files
    $sources = @("$out\java\app\pawdiary\mobile\R.java") +
        @(Get-ChildItem .\src -Filter *.java -Recurse | ForEach-Object { $_.FullName })

    & "$java\javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath "$api;$bt\core-lambda-stubs.jar" -d "$out\classes" $sources
    if ($LASTEXITCODE -ne 0) { throw "Java compilation failed." }

    # Convert Java classes to DEX
    $classes = @(Get-ChildItem "$out\classes" -Filter *.class -Recurse | ForEach-Object { $_.FullName })

    if ($classes.Count -eq 0) { throw "No compiled class files found." }

    & "$bt\d8.bat" --min-api 26 --lib $api --output $out $classes
    if ($LASTEXITCODE -ne 0) { throw "D8 conversion failed." }

    # Add classes.dex to APK
    if (!(Test-Path "$out\classes.dex")) { throw "classes.dex was not generated." }

    & "$java\jar.exe" uf "$out\base.apk" -C $out classes.dex
    if ($LASTEXITCODE -ne 0) { throw "DEX packaging failed." }

    # Align APK
    & "$bt\zipalign.exe" -f -p 4 "$out\base.apk" "$out\aligned.apk"
    if ($LASTEXITCODE -ne 0) { throw "Zipalign failed." }

    # Load password locally through Windows DPAPI
    $raw = [System.IO.File]::ReadAllText($passwordFile).Trim()
    $secure = ConvertTo-SecureString -String $raw
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)

    try {
        $env:PAWDIARY_STOREPASS = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)

        # Sign using the original release keystore
        & "$bt\apksigner.bat" sign --ks $keystore --ks-key-alias beta --ks-pass env:PAWDIARY_STOREPASS --out "$out\PawDiary.apk" "$out\aligned.apk"
        if ($LASTEXITCODE -ne 0) { throw "APK signing failed." }

        # Verify signature
        & "$bt\apksigner.bat" verify --verbose --print-certs "$out\PawDiary.apk"
        if ($LASTEXITCODE -ne 0) { throw "APK signature verification failed." }

        Write-Host "Build and signature verification completed."
        Write-Host "Output: $out\PawDiary.apk"
    }
    finally {
        Remove-Item Env:\PAWDIARY_STOREPASS -ErrorAction SilentlyContinue
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
        $secure.Dispose()
    }
}
catch {
    Write-Host "BUILD FAILED: $($_.Exception.Message)" -ForegroundColor Red
    throw
}
