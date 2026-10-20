#!/bin/bash
# ==============================================================================
# SCRIPT BACKUP CSDL TRÊN LINUX / PRODUCTION CLOUD VPS
# ==============================================================================

BACKUP_DIR="data/backups"
mkdir -p "$BACKUP_DIR"

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="$BACKUP_DIR/backup_$TIMESTAMP.sql.gz"

echo "Đang sao lưu CSDL production..."
docker exec adaptive_postgres pg_dump -U adaptive_admin -d adaptive_history_db --clean --if-exists | gzip > "$BACKUP_FILE"

if [ $? -eq 0 ]; then
    echo "SUCCESS: Đã sao lưu nén thành công tại: $BACKUP_FILE"
else
    echo "ERROR: Có lỗi xảy ra khi sao lưu CSDL."
fi
