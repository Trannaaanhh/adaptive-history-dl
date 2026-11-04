import math
import torch
import torch.nn as nn
import torch.nn.functional as F

class GKTConv(nn.Module):
    """Lớp lan truyền đồ thị tri thức GKT (Graph Knowledge Tracing) qua ma trận kề DAG."""
    def __init__(self, in_features: int = 64, out_features: int = 64):
        super().__init__()
        self.register_buffer('adj', torch.zeros(16, 16))
        self.W_graph = nn.Linear(in_features, out_features)
        self.layer_norm = nn.LayerNorm(out_features)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        # x: (batch_size, num_concepts, in_features)
        # Kaggle stores an already normalized adjacency matrix in the checkpoint.
        support = self.W_graph(x)
        out = torch.matmul(self.adj, support)
        return self.layer_norm(F.relu(out) + x)


class HistoryKTModel(nn.Module):
    """
    Mô hình lai Deep Knowledge Tracing:
    - SAKT (Self-Attentive Knowledge Tracing) với Transformer Encoder 2 layers (dim=128)
    - GKT (Graph Knowledge Tracing) với đồ thị DAG 16 chuyên đề Lịch sử 12 (dim=64)
    """
    def __init__(self, num_concepts: int = 16, embed_dim: int = 128, max_len: int = 50, dropout: float = 0.1,
                 architecture_version: int = 1):
        super().__init__()
        self.num_concepts = num_concepts
        self.embed_dim = embed_dim
        self.max_len = max_len
        self.has_gkt = True
        self.architecture_version = architecture_version

        # Embedding khái niệm & tương tác
        self.concept_embed = nn.Embedding(num_concepts + 1, embed_dim, padding_idx=0)
        self.interaction_embed = nn.Embedding(2 * num_concepts + 1, embed_dim, padding_idx=0)
        self.pos_embed = nn.Embedding(max_len, embed_dim)
        self.layer_norm = nn.LayerNorm(embed_dim)
        self.dropout_layer = nn.Dropout(dropout)

        # Transformer Encoder
        encoder_layer = nn.TransformerEncoderLayer(
            d_model=embed_dim,
            nhead=4,
            dim_feedforward=512,
            dropout=dropout,
            activation="gelu",
            batch_first=True,
            norm_first=True,
        )
        self.transformer_encoder = nn.TransformerEncoder(encoder_layer, num_layers=2)

        # GKT Branch (Graph Embedding)
        self.gkt_concept_embed = nn.Embedding(num_concepts, 64)
        self.gkt_layer1 = GKTConv(64, 64)
        self.gkt_layer2 = GKTConv(64, 64)

        # Prediction Head: (hidden + query + cross_term + gkt_seq) = 128 + 128 + 128 + 64 = 448
        self.pred_head = nn.Sequential(
            nn.Linear(448, 128),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(128, 64),
            nn.GELU(),
            nn.Linear(64, 1),
        )

    def _create_causal_mask(self, seq_len: int, device: torch.device) -> torch.Tensor:
        return torch.triu(torch.ones((seq_len, seq_len), dtype=torch.bool, device=device), diagonal=1)

    def _gkt_indices(self, target_concepts: torch.Tensor) -> torch.Tensor:
        indices = target_concepts - 1 if self.architecture_version >= 2 else target_concepts
        return indices.clamp(0, self.num_concepts - 1)

    def forward(
        self,
        concepts: torch.Tensor,
        responses: torch.Tensor,
        mask: torch.Tensor,
        target_concepts: torch.Tensor
    ) -> torch.Tensor:
        """
        Forward pass cho chuỗi tương tác:
        concepts: (batch, seq_len) in [1..num_concepts]
        responses: (batch, seq_len) in [0, 1]
        mask: (batch, seq_len) boolean
        target_concepts: (batch, seq_len) in [1..num_concepts]
        """
        batch_size, seq_len = concepts.shape
        device = concepts.device
        positions = torch.arange(seq_len, device=device).unsqueeze(0).expand(batch_size, -1)

        # Interaction encoding: c + num_concepts * r
        interaction_ids = concepts + self.num_concepts * responses
        interaction_ids = interaction_ids * (mask > 0).long()

        x = self.interaction_embed(interaction_ids) + self.pos_embed(positions)
        x = self.dropout_layer(self.layer_norm(x))

        causal_mask = self._create_causal_mask(seq_len, device)
        padding_mask = (mask == 0)

        hidden = self.transformer_encoder(x, mask=causal_mask, src_key_padding_mask=padding_mask)

        # Target concept query
        query = self.concept_embed(target_concepts)
        cross_term = hidden * query

        # Graph branch
        all_concepts = torch.arange(self.num_concepts, device=device)
        concept_features = self.gkt_concept_embed(all_concepts).unsqueeze(0).expand(batch_size, -1, -1)
        gkt_out = self.gkt_layer2(self.gkt_layer1(concept_features))

        # Version 1 preserves the original Kaggle checkpoint. Version 2 maps
        # public 1-based topic IDs to the GKT branch's 0-based embedding rows.
        concept_indices = self._gkt_indices(target_concepts)
        idx = concept_indices.unsqueeze(-1).expand(-1, -1, gkt_out.shape[-1])
        gkt_seq = torch.gather(gkt_out, dim=1, index=idx)

        combined = torch.cat([hidden, query, cross_term, gkt_seq], dim=-1)
        logits = self.pred_head(combined).squeeze(-1)
        return logits

    @torch.no_grad()
    def predict_all_concepts_mastery(
        self,
        concepts: torch.Tensor,
        responses: torch.Tensor
    ) -> torch.Tensor:
        """
        Dự đoán xác suất thành thạo cho toàn bộ 16 chuyên đề tại bước hiện tại.
        concepts: (seq_len,) 1-indexed (1..16)
        responses: (seq_len,) binary (0 hoặc 1)
        Trả về: (16,) vector mastery trong khoảng [0.0, 1.0]
        """
        self.eval()
        seq_len = len(concepts)
        if seq_len == 0:
            raise ValueError("At least one interaction is required for mastery inference")

        # Cắt tối đa max_len
        if seq_len > self.max_len:
            concepts = concepts[-self.max_len:]
            responses = responses[-self.max_len:]
            seq_len = self.max_len

        device = next(self.parameters()).device
        c_tensor = concepts.unsqueeze(0).to(device) # (1, seq_len)
        r_tensor = responses.unsqueeze(0).to(device)
        mask = torch.ones((1, seq_len), dtype=torch.bool, device=device)

        positions = torch.arange(seq_len, device=device).unsqueeze(0)
        interaction_ids = c_tensor + self.num_concepts * r_tensor

        x = self.interaction_embed(interaction_ids) + self.pos_embed(positions)
        x = self.layer_norm(x)

        causal_mask = self._create_causal_mask(seq_len, device)
        hidden = self.transformer_encoder(x, mask=causal_mask) # (1, seq_len, embed_dim)

        # Lấy hidden state tại bước tương tác cuối cùng
        last_hidden = hidden[:, -1:, :] # (1, 1, embed_dim)

        # GKT representation cho toàn bộ 16 topics
        all_concepts = torch.arange(self.num_concepts, device=device)
        concept_features = self.gkt_concept_embed(all_concepts).unsqueeze(0) # (1, 16, 64)
        gkt_out = self.gkt_layer2(self.gkt_layer1(concept_features)) # (1, 16, 64)

        # Query đồng thời 16 concepts (1..16)
        target_tokens = torch.arange(1, self.num_concepts + 1, device=device).unsqueeze(0) # (1, 16)
        query = self.concept_embed(target_tokens) # (1, 16, embed_dim)

        hidden_expanded = last_hidden.expand(-1, self.num_concepts, -1) # (1, 16, embed_dim)
        cross_term = hidden_expanded * query # (1, 16, embed_dim)

        if self.architecture_version == 1:
            legacy_indices = self._gkt_indices(target_tokens)
            graph_features = torch.gather(gkt_out, 1,
                legacy_indices.unsqueeze(-1).expand(-1, -1, gkt_out.shape[-1]))
        else:
            graph_features = gkt_out
        combined = torch.cat([hidden_expanded, query, cross_term, graph_features], dim=-1) # (1, 16, 448)
        probs = self.pred_head(combined).squeeze(0).squeeze(-1) # (16,)
        probs = torch.sigmoid(probs)
        return probs.cpu()
