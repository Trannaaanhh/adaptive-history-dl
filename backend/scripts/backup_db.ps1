# ==============================================================================
# SCRIPT SAO LƯU DỮ LIỆU CƠ SỞ DỮ LIỆU TỰ ĐỘNG (DOCKER POSTGRESQL + POSTGIS)
# ==============================================================================

$BACKUP_DIR = "data/backups"
if (!(Test-Path -Path $BACKUP_DIR)) {
    New-Item -ItemType Directory -Path $BACKUP_DIR | Out-Null
}

$TIMESTAMP = Get-Date -Format "yyyyMMdd_HHmmss"
$BACKUP_FILE = "$BACKUP_DIR/backup_$TIMESTAMP.sql"

Write-Host "Đang xuất bản sao lưu từ container adaptive_postgres..." -ForegroundColor Cyan

docker exec adaptive_postgres pg_dump -U adaptive_admin -d adaptive_history_db --clean --if-exists > $BACKUP_FILE

if ($LASTEXITCODE -eq 0) {
    Write-Host "SUCCESS: Đã sao lưu thành công tại: $BACKUP_FILE" -ForegroundColor Green
} else {
    Write-Host "ERROR: Có lỗi khi sao lưu cơ sở dữ liệu." -ForegroundColor Red
}
