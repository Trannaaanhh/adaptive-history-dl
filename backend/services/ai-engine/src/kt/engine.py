import os
import time
import logging
import hashlib
import math
import re
from datetime import datetime, timezone
import numpy as np
from pathlib import Path
from typing import List, Dict, Any, Optional

import torch
from src.kt.model import HistoryKTModel

logger = logging.getLogger(__name__)

WEIGHTS_PATH = Path(os.getenv(
    "KT_WEIGHTS_PATH",
    str(Path(__file__).resolve().parent.parent.parent / "weights" / "best_model.pt"),
))

# Migration 0002 kept UUIDs but renamed these public topic codes. The baseline
# checkpoint still stores the original codes, so accept both during inference.
LEGACY_TOPIC_CODES = {
    "TOPIC_FR_01": "TOPIC_CM_THANG_TAM_1945",
    "TOPIC_FR_02": "TOPIC_TOAN_QUOC_KHANG_CHIEN_1946",
    "TOPIC_FR_03": "TOPIC_VIET_BAC_1947",
    "TOPIC_FR_04": "TOPIC_BIEN_GIOI_1950",
    "TOPIC_FR_05": "TOPIC_KE_HOACH_NAVA_1953",
    "TOPIC_FR_06": "TOPIC_DONG_XUAN_1953_1954",
    "TOPIC_FR_07": "TOPIC_DIEN_BIEN_PHU_1954",
    "TOPIC_FR_08": "TOPIC_GIONEVO_1954",
    "TOPIC_US_01": "TOPIC_DONG_KHOI_1959_1960",
    "TOPIC_US_02": "TOPIC_CHIEN_TRANH_DAC_BIET_1961_1965",
    "TOPIC_US_03": "TOPIC_AP_BAC_1963",
    "TOPIC_US_04": "TOPIC_CHIEN_TRANH_CUC_BO_1965_1968",
    "TOPIC_US_05": "TOPIC_MAU_THAN_1968",
    "TOPIC_US_06": "TOPIC_VIET_NAM_HOA_1969_1973",
    "TOPIC_US_07": "TOPIC_PARI_1973",
    "TOPIC_US_08": "TOPIC_MUA_XUAN_1975",
}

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
        self.load_error: Optional[str] = None
        self._load_model()

    def _load_model(self):
        if not self.weights_path.is_file():
            self.load_error = "Checkpoint file is missing"
            logger.warning("[KT] Không tìm thấy file trọng số tại %s", self.weights_path)
            self.is_ready = False
            return

        try:
            logger.info(f"[KT] Đang nạp mô hình Deep Knowledge Tracing từ: {self.weights_path}")
            # The Kaggle baseline stores NumPy scalar metrics. Allow only that
            # scalar representation while keeping pickle globals restricted.
            with torch.serialization.safe_globals([np._core.multiarray.scalar, np.dtype,
                                                   type(np.dtype('float64'))]):
                ckpt = torch.load(self.weights_path, map_location=self.device, weights_only=True)
            required = {"model_state_dict", "num_concepts", "embed_dim", "topics_meta", "best_val_auc", "best_val_acc", "epoch"}
            missing = required.difference(ckpt)
            if missing:
                raise ValueError(f"Missing checkpoint fields: {', '.join(sorted(missing))}")
            self.num_concepts = int(ckpt["num_concepts"])
            embed_dim = int(ckpt["embed_dim"])
            architecture_version = int(ckpt.get("architecture_version", 1))
            if self.num_concepts != 16 or architecture_version not in (1, 2):
                raise ValueError("Unsupported concept count or architecture version")
            if architecture_version >= 2:
                required_v2 = {"dataset_sha256", "split_sha256", "git_commit", "seed", "test_metrics", "model_version",
                               "baseline_checkpoint_sha256", "baseline_test_metrics", "dataset_card", "dataset_card_sha256"}
                missing_v2 = required_v2.difference(ckpt)
                if missing_v2:
                    raise ValueError(f"Missing version 2 checkpoint fields: {', '.join(sorted(missing_v2))}")
                for field in ("dataset_sha256", "split_sha256", "baseline_checkpoint_sha256", "dataset_card_sha256"):
                    if not isinstance(ckpt[field], str) or not re.fullmatch(r"[0-9a-f]{64}", ckpt[field]):
                        raise ValueError(f"Invalid {field} in version 2 checkpoint")
                if not ckpt["model_version"] or not ckpt["git_commit"] or not ckpt["dataset_card"]:
                    raise ValueError("Incomplete version 2 provenance")
                for field in ("test_metrics", "baseline_test_metrics"):
                    auc = ckpt[field].get("auc") if isinstance(ckpt[field], dict) else None
                    if not isinstance(auc, (int, float)) or not math.isfinite(auc) or not 0 <= auc <= 1:
                        raise ValueError(f"Invalid {field}.auc")
            checksum = hashlib.sha256(self.weights_path.read_bytes()).hexdigest()
            self.metadata = {
                "epoch": ckpt["epoch"],
                "best_val_auc": float(ckpt["best_val_auc"]),
                "best_val_acc": float(ckpt["best_val_acc"]),
                "num_concepts": self.num_concepts,
                "embed_dim": embed_dim,
                "architecture": "SAKT + GKT (Self-Attentive + Graph Knowledge Tracing)",
                "architecture_version": architecture_version,
                "model_version": ckpt.get("model_version", "baseline-" + checksum[:12]),
                "dataset_sha256": ckpt.get("dataset_sha256"),
                "split_sha256": ckpt.get("split_sha256"),
                "git_commit": ckpt.get("git_commit"),
                "seed": ckpt.get("seed"),
                "test_metrics": ckpt.get("test_metrics"),
                "baseline_test_metrics": ckpt.get("baseline_test_metrics"),
                "baseline_checkpoint_sha256": ckpt.get("baseline_checkpoint_sha256"),
                "dataset_card": ckpt.get("dataset_card"),
                "dataset_card_sha256": ckpt.get("dataset_card_sha256"),
                "weights_sha256": checksum,
                "weights_file": self.weights_path.name,
            }

            topics_meta = ckpt.get("topics_meta", {})
            self.code_to_idx = dict(topics_meta.get("topic_code_to_idx", {}))
            self.id_to_idx = topics_meta.get("topic_id_to_idx", {})
            self.idx_to_code = {v: k for k, v in self.code_to_idx.items()}
            self.idx_to_id = {v: k for k, v in self.id_to_idx.items()}
            expected_indices = set(range(self.num_concepts))
            if set(self.idx_to_code) != expected_indices or set(self.idx_to_id) != expected_indices:
                raise ValueError("Checkpoint topic mapping must contain exactly 16 unique indices")
            for old_code, current_code in LEGACY_TOPIC_CODES.items():
                if old_code in self.code_to_idx:
                    idx = self.code_to_idx[old_code]
                    self.code_to_idx[current_code] = idx
                    self.idx_to_code[idx] = current_code

            self.model = HistoryKTModel(num_concepts=self.num_concepts, embed_dim=embed_dim,
                                        architecture_version=architecture_version)
            self.model.load_state_dict(ckpt["model_state_dict"], strict=True)
            self.model.to(self.device)
            self.model.eval()
            self.is_ready = True
            self.load_error = None
            logger.info(f"[KT] Đã nạp thành công mô hình Deep Knowledge Tracing! (Best Val AUC: {self.metadata['best_val_auc']:.4f})")
        except Exception as e:
            logger.error(f"[KT] Lỗi khi nạp mô hình: {e}", exc_info=True)
            self.is_ready = False
            self.model = None
            self.load_error = str(e)

    def predict(self, interactions: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Dự đoán điểm thành thạo cho toàn bộ 16 chuyên đề từ chuỗi tương tác học sinh.
        Mỗi interaction có thể chứa 'topic_code' hoặc 'topic_id', và 'is_correct' (0 hoặc 1).
        """
        if not self.is_ready or self.model is None:
            raise RuntimeError(self.load_error or "KT model is not ready")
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
            else:
                raise ValueError('Interaction contains a topic unsupported by this checkpoint')

        if not concepts:
            raise ValueError("At least one recognized historical topic interaction is required")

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
            "model_version": self.metadata["model_version"],
            "predicted_at": datetime.now(timezone.utc).isoformat(),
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
            "topics": list(self.code_to_idx.keys()),
            "supported_topic_ids":list(self.id_to_idx.keys())
        }

# Singleton instance
kt_engine = KTInferenceEngine()
