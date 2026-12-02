# Run all migrations against the database
# Usage: .\scripts\migrate.ps1 "postgresql://user:pass@host/db?sslmode=require"

param(
    [Parameter(Mandatory=$true)]
    [string]$DatabaseUrl
)

$migrationsPath = "$PSScriptRoot\..\backend\internal\db\migrations"
$files = Get-ChildItem "$migrationsPath\*.up.sql" | Sort-Object Name

Write-Host "Running $($files.Count) migrations..." -ForegroundColor Cyan

foreach ($file in $files) {
    Write-Host "  -> $($file.Name)" -ForegroundColor Yellow
    psql $DatabaseUrl -f $file.FullName -q
    if ($LASTEXITCODE -ne 0) {
        Write-Host "FAILED on $($file.Name)" -ForegroundColor Red
        exit 1
    }
}

Write-Host "All migrations completed successfully!" -ForegroundColor Green
