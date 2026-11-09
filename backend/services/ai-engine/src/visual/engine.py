"""Lazy, strict local-only visual model. Never downloads or fabricates embeddings."""
import hashlib,json,os,threading
from pathlib import Path
import numpy as np

class VisualEngine:
    def __init__(self):
        self.lock=threading.Lock();self.model=None;self.processor=None;self.metadata=None;self.error='Chưa cài checkpoint ảnh'
    def load(self):
        if self.model is not None:return
        with self.lock:
            if self.model is not None:return
            folder=Path(os.getenv('VISUAL_MODEL_DIR','/app/weights/visual'))
            try:
                meta=json.loads((folder/'metadata.json').read_text())
                required=['model_version','index_version','architecture','embedding_dim','dataset_sha256','split_sha256','weights_sha256','calibration','encoder_format']
                if any(k not in meta for k in required) or meta['embedding_dim']!=768 or meta['architecture']!='google/siglip2-base-patch16-224':raise ValueError('Metadata checkpoint không tương thích')
                if meta['encoder_format']!='SIGLIP_VISION_ONLY_V1':raise ValueError('Sai định dạng encoder ảnh')
                if meta['calibration']!='VALIDATION_ONLY':raise ValueError('Checkpoint chưa có ngưỡng validation')
                if not (0<=float(meta.get('threshold',-1))<=1 and 0<=float(meta.get('margin',-1))<=2):raise ValueError('Ngưỡng không hợp lệ')
                import torch
                from transformers import AutoConfig,SiglipVisionModel,SiglipImageProcessor
                weights=folder/'best_visual_model.pt'
                if hashlib.sha256(weights.read_bytes()).hexdigest()!=meta['weights_sha256']:raise ValueError('Checksum checkpoint không khớp')
                config=AutoConfig.from_pretrained(folder,local_files_only=True)
                if config.hidden_size!=768:raise ValueError('Kích thước encoder không khớp metadata')
                model=SiglipVisionModel(config)
                state=torch.load(weights,map_location='cpu',weights_only=True)
                model.load_state_dict(state,strict=True);model.eval()
                self.processor=SiglipImageProcessor.from_pretrained(folder,local_files_only=True)
                self.model=model;self.metadata=meta;self.error=''
            except Exception as exc:
                self.error=str(exc);raise RuntimeError(self.error) from exc
    def info(self):
        # Explicit first use loads once; missing files never disturb KT readiness.
        try:self.load()
        except RuntimeError:pass
        return {'ready':self.model is not None,'error':self.error,'metadata':self.metadata}
    def encode(self,image):
        self.load()
        import torch
        with self.lock,torch.inference_mode():
            inputs=self.processor(images=image.convert('RGB'),return_tensors='pt')
            features=self.model(pixel_values=inputs['pixel_values']).pooler_output
            if not isinstance(features,torch.Tensor):features=features.pooler_output
            features=torch.nn.functional.normalize(features.float(),dim=-1)
            result=features[0].cpu().numpy()
        if result.shape!=(768,) or not np.isfinite(result).all() or abs(float(np.linalg.norm(result))-1)>0.02:raise RuntimeError('Embedding không hợp lệ')
        return result.tolist()
visual_engine=VisualEngine()
