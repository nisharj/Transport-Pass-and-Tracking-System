param(
  [string]$EnvFile = "$PSScriptRoot\.env",
  [string]$Profile = "dev"
)

$ErrorActionPreference = "Stop"

if (Test-Path $EnvFile) {
  Write-Host "Loading environment variables from $EnvFile..."
  Get-Content $EnvFile | ForEach-Object {
    $line = $_.Trim()
    if ($line -and -not $line.StartsWith("#")) {
      $idx = $line.IndexOf("=")
      if ($idx -gt 0) {
        $key = $line.Substring(0, $idx).Trim()
        $val = $line.Substring($idx + 1).Trim()
        [System.Environment]::SetEnvironmentVariable($key, $val, "Process")
      }
    }
  }
} else {
  Write-Warning "No $EnvFile found. Copy backend\.env.example to backend\.env and configure PostgreSQL credentials before starting."
}

if (-not $env:SPRING_PROFILES_ACTIVE) {
  $env:SPRING_PROFILES_ACTIVE = $Profile
}

Set-Location $PSScriptRoot
.\mvnw.cmd spring-boot:run
