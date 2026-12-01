param(
    [string]$EnvironmentFile,
    [switch]$VerifyHosted,
    [switch]$VerificationOnly
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($EnvironmentFile)) {
    $localFile = Join-Path $repo '.env.local'
    $EnvironmentFile = if (Test-Path -LiteralPath $localFile) { $localFile } else { Join-Path $repo '.env.example' }
}
$EnvironmentFile = (Resolve-Path -LiteralPath $EnvironmentFile).Path

$allowed = @(
    'DB_URL', 'DB_USERNAME', 'SUPABASE_ISSUER', 'SUPABASE_JWKS_URI',
    'SUPABASE_STORAGE_URL', 'APP_ALLOWED_ORIGINS', 'APP_API_DOCS_ENABLED', 'PORT'
)
$managed = $allowed + @('DB_PASSWORD', 'SUPABASE_STORAGE_KEY', 'TP_VERIFY_HOSTED')
$previous = @{}
foreach ($name in $managed) {
    $previous[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
}

function Set-ProcessValue([string]$Name, [string]$Value) {
    [Environment]::SetEnvironmentVariable($Name, $Value, 'Process')
}

function Read-SecretValue([string]$Name, [string]$Prompt) {
    $existing = [Environment]::GetEnvironmentVariable($Name, 'Process')
    if (-not [string]::IsNullOrWhiteSpace($existing)) { return }
    $secure = Read-Host $Prompt -AsSecureString
    $pointer = [IntPtr]::Zero
    try {
        $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
        $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
        if ([string]::IsNullOrWhiteSpace($plain)) { throw "$Name is required." }
        Set-ProcessValue $Name $plain
        $plain = $null
    } finally {
        if ($pointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
    }
}

Push-Location $repo
try {
    foreach ($line in Get-Content -LiteralPath $EnvironmentFile) {
        $trimmed = $line.Trim()
        if (-not $trimmed -or $trimmed.StartsWith('#')) { continue }
        $parts = $trimmed.Split('=', 2)
        if ($parts.Count -ne 2) { throw "Invalid environment entry in $EnvironmentFile." }
        $name = $parts[0].Trim()
        $value = $parts[1].Trim().Trim('"').Trim("'")
        if ($name -in @('DB_PASSWORD', 'SUPABASE_STORAGE_KEY') -and $value) {
            throw "Keep $name out of environment files; use the secure prompt instead."
        }
        if ($name -in $allowed -and $value) { Set-ProcessValue $name $value }
    }

    foreach ($required in @('DB_URL', 'DB_USERNAME', 'SUPABASE_ISSUER', 'SUPABASE_JWKS_URI', 'SUPABASE_STORAGE_URL')) {
        if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($required, 'Process'))) {
            throw "$required is missing from $EnvironmentFile."
        }
    }
    Read-SecretValue 'DB_PASSWORD' 'Runtime database password'
    Read-SecretValue 'SUPABASE_STORAGE_KEY' 'Backend Supabase Storage secret key'

    if ($VerifyHosted -or $VerificationOnly) {
        Set-ProcessValue 'TP_VERIFY_HOSTED' 'true'
        & mvn -q -f backend/pom.xml '-Dtest=HostedSupabaseVerificationTest' test
        if ($LASTEXITCODE -ne 0) { throw 'Hosted Supabase verification failed.' }
        Write-Host 'Hosted database, role permissions, Auth JWKS and private Storage checks passed.'
    }
    if (-not $VerificationOnly) {
        & mvn -f backend/pom.xml spring-boot:run
        if ($LASTEXITCODE -ne 0) { throw 'Backend process failed.' }
    }
} finally {
    foreach ($name in $managed) { Set-ProcessValue $name $previous[$name] }
    Pop-Location
}
