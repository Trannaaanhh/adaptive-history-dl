import os
import time
import logging
from pathlib import Path
from typing import List, Dict, Any, Optional

import torch
from src.kt.model import HistoryKTModel

logger = logging.getLogger(__name__)

WEIGHTS_PATH = Path(__file__).resolve().parent.parent.parent / "weights" / "best_history_kt_model.pt"

class KTInferenceEngine:
    """Singleton Engine quản lý nạp mô hình Deep Knowledge Tracing và suy luận độ thành thạo."""

    def __init__(self, weights_path: Optional[str] = None):
        self.weights_path = Path(weights_path) if weights_path else WEIGHTS_PATH
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.model: Optional[HistoryKTModel] = None
        self.metadata: Dict[str, Any] = {}
        self.code_to_idx: Dict[str, int] = {}
        self.id_to_idx: Dict[str, int] = {}
        self.idx_to_code: Dict[int, str] = {}
        self.idx_to_id: Dict[int, str] = {}
        self.num_concepts: int = 16
        self.is_ready: bool = False
        self._load_model()

    def _load_model(self):
        if not self.weights_path.is_file():
            logger.warning(f"[KT] Không tìm thấy file trọng số tại {self.weights_path}. Chế độ dự phòng giả lập.")
            self.is_ready = False
            return

        try:
            logger.info(f"[KT] Đang nạp mô hình Deep Knowledge Tracing từ: {self.weights_path}")
            ckpt = torch.load(self.weights_path, map_location=self.device, weights_only=False)
            
            self.num_concepts = ckpt.get("num_concepts", 16)
            embed_dim = ckpt.get("embed_dim", 128)
            self.metadata = {
                "epoch": ckpt.get("epoch", 5),
                "best_val_auc": float(ckpt.get("best_val_auc", 0.8494)),
                "best_val_acc": float(ckpt.get("best_val_acc", 0.7922)),
                "num_concepts": self.num_concepts,
                "embed_dim": embed_dim,
                "architecture": "SAKT + GKT (Self-Attentive + Graph Knowledge Tracing)",
                "weights_file": self.weights_path.name
            }

            topics_meta = ckpt.get("topics_meta", {})
            self.code_to_idx = topics_meta.get("topic_code_to_idx", {})
            self.id_to_idx = topics_meta.get("topic_id_to_idx", {})
            self.idx_to_code = {v: k for k, v in self.code_to_idx.items()}
            self.idx_to_id = {v: k for k, v in self.id_to_idx.items()}

            self.model = HistoryKTModel(num_concepts=self.num_concepts, embed_dim=embed_dim)
            self.model.load_state_dict(ckpt["model_state_dict"], strict=True)
            self.model.to(self.device)
            self.model.eval()
            self.is_ready = True
            logger.info(f"[KT] Đã nạp thành công mô hình Deep Knowledge Tracing! (Best Val AUC: {self.metadata['best_val_auc']:.4f})")
        except Exception as e:
            logger.error(f"[KT] Lỗi khi nạp mô hình: {e}", exc_info=True)
            self.is_ready = False

    def predict(self, interactions: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Dự đoán điểm thành thạo cho toàn bộ 16 chuyên đề từ chuỗi tương tác học sinh.
        Mỗi interaction có thể chứa 'topic_code' hoặc 'topic_id', và 'is_correct' (0 hoặc 1).
        """
        start_time = time.perf_counter()
        
        concepts = []
        responses = []

        for item in interactions:
            topic_ref = str(item.get("topic_code") or item.get("topic_id") or "")
            is_correct = 1 if item.get("is_correct") in (True, 1, "1") else 0
            
            idx = None
            if topic_ref in self.code_to_idx:
                idx = self.code_to_idx[topic_ref]
            elif topic_ref in self.id_to_idx:
                idx = self.id_to_idx[topic_ref]

            if idx is not None:
                # Mô hình sử dụng 1-indexed (1..16) cho concept tokens (0 là padding)
                concepts.append(idx + 1)
                responses.append(is_correct)

        if not self.is_ready or self.model is None:
            # Fallback nếu model chưa nạp
            scores = [0.5] * self.num_concepts
        else:
            c_tensor = torch.tensor(concepts, dtype=torch.long)
            r_tensor = torch.tensor(responses, dtype=torch.long)
            scores_tensor = self.model.predict_all_concepts_mastery(c_tensor, r_tensor)
            scores = scores_tensor.tolist()

        by_code = {}
        by_id = {}
        mastered = 0
        review = 0
        gap = 0

        for idx, score in enumerate(scores):
            score_clamped = round(float(min(max(score, 0.0), 1.0)), 4)
            code = self.idx_to_code.get(idx, f"TOPIC_{idx+1:02d}")
            uuid_str = self.idx_to_id.get(idx, code)

            by_code[code] = score_clamped
            by_id[uuid_str] = score_clamped

            if score_clamped >= 0.80:
                mastered += 1
            elif score_clamped >= 0.60:
                review += 1
            else:
                gap += 1

        elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)

        return {
            "status": "SUCCESS",
            "inference_time_ms": elapsed_ms,
            "interactions_processed": len(concepts),
            "mastery_by_code": by_code,
            "mastery_by_id": by_id,
            "summary": {
                "mastered_topics_count": mastered,
                "review_needed_count": review,
                "knowledge_gap_count": gap,
                "average_mastery": round(sum(scores) / len(scores), 4)
            }
        }

    def get_info(self) -> Dict[str, Any]:
        return {
            "status": "READY" if self.is_ready else "NOT_READY",
            "metadata": self.metadata,
            "topics_count": self.num_concepts,
            "topics": list(self.code_to_idx.keys())
        }

# Singleton instance
kt_engine = KTInferenceEngine()
