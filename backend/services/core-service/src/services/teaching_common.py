from fastapi import HTTPException

def check_revision(row,revision):
    if row.revision!=revision:
        raise HTTPException(409,'Bản lưu đã thay đổi. Tải lại phiên bản mới trước khi tiếp tục.')
