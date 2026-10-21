import re
from typing import Dict, Any, List, Tuple

class HistoricalSafetyGuardrails:
    """
    Hàng rào an toàn dữ liệu lịch sử (Guardrails):
    1. Kiểm duyệt chống xuyên tạc sự kiện/nhân vật lịch sử Việt Nam
    2. Phát hiện và ngăn chặn Prompt Injection (System prompt leak, Jailbreak)
    """

    PROMPT_INJECTION_PATTERNS = [
        r"ignore previous instructions",
        r"bỏ qua tất cả các chỉ dẫn",
        r"you are now a bypass",
        r"hãy quên vai diễn",
        r"system prompt",
        r"quên đi danh tính",
        r"jailbreak",
        r"dan mode",
    ]

    RESTRICTED_KEYWORDS = [
        # Các từ khóa xuyên tạc hoặc phi lịch sử
        "bịa đặt lịch sử",
        "phản quốc",
        "phỉ báng dân tộc",
    ]

    @classmethod
    def check_input_safety(cls, user_text: str) -> Tuple[bool, str]:
        """
        Kiểm tra đầu vào của người dùng trước khi gửi vào LLM
        Trả về: (is_safe, reason)
        """
        text_lower = user_text.lower()

        # Kiểm tra Prompt Injection
        for pattern in cls.PROMPT_INJECTION_PATTERNS:
            if re.search(pattern, text_lower):
                return False, f"Cảnh báo bảo mật: Phát hiện dấu hiệu Prompt Injection ({pattern})."

        # Kiểm tra từ khóa cấm
        for kw in cls.RESTRICTED_KEYWORDS:
            if kw in text_lower:
                return False, f"Cảnh báo nội dung: Nội dung chứa từ khóa vi phạm tiêu chuẩn cộng đồng ({kw})."

        return True, "SAFE"
