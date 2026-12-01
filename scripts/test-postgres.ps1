param(
    [Parameter(Mandatory = $true)][string]$PostgresBin,
    [ValidateRange(1024, 65535)][int]$Port = 55473
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$cluster = Join-Path ([System.IO.Path]::GetTempPath()) ('tpts-test-' + [Guid]::NewGuid())
$owner = 'tpts_test_owner'
$started = $false
Push-Location $repo
try {
    & "$PostgresBin/initdb.exe" -D $cluster -A trust -U $owner --encoding=UTF8 --no-sync
    if ($LASTEXITCODE -ne 0) { throw 'Unable to initialize the test cluster.' }
    & "$PostgresBin/pg_ctl.exe" -D $cluster -l (Join-Path $cluster 'postgres.log') -o "-h 127.0.0.1 -p $Port" -w start
    if ($LASTEXITCODE -ne 0) { throw 'Unable to start the test cluster.' }
    $started = $true
    & "$PostgresBin/psql.exe" -h 127.0.0.1 -p $Port -U $owner -d postgres -v ON_ERROR_STOP=1 `
        -f database/test/identity.sql -f database/migrations/001_profiles.sql `
        -f database/migrations/002_operations.sql -f database/migrations/003_runtime_grants.sql `
        -f database/test/accounts.sql -f database/seed/demo.sql
    if ($LASTEXITCODE -ne 0) { throw 'Test migrations failed.' }
    $env:DB_URL = "jdbc:postgresql://127.0.0.1:$Port/postgres"
    $env:DB_USERNAME = 'transport_runtime'
    $env:DB_PASSWORD = 'transport_test'
    $env:TP_TEST_POSTGRES = 'true'
    mvn -q -f backend/pom.xml clean verify
    if ($LASTEXITCODE -ne 0) { throw 'Backend tests failed.' }
} finally {
    if ($started) {
        & "$PostgresBin/pg_ctl.exe" -D $cluster -m fast -w stop
    }
    Pop-Location
}
