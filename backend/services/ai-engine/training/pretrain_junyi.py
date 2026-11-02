"""Pretrain a transferable SAKT encoder on Junyi exercise attempts.

This is a non-history experiment. Only positional encoding, layer norm and
Transformer weights are transferable to HistoryKTModel; concept/interaction
embeddings and prediction heads are intentionally excluded.
"""
import argparse
from collections import defaultdict
import hashlib
import json
import math
from pathlib import Path
import random
import time

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import torch
from sklearn.metrics import accuracy_score, roc_auc_score
from torch import nn
from torch.utils.data import DataLoader, Dataset


def sha256(path):
    digest = hashlib.sha256()
    with open(path, 'rb') as stream:
        for chunk in iter(lambda: stream.read(4 * 1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def bucket(value):
    return int.from_bytes(hashlib.blake2b(value.encode(), digest_size=8).digest(), 'big') % 1000


def prepare(csv_path, fraction, max_len):
    events = defaultdict(list)
    seen_exercises = set()
    keep_cache = {}
    kept_rows = 0
    columns = ['timestamp_TW', 'uuid', 'ucid', 'is_correct']
    for chunk in pd.read_csv(csv_path, usecols=columns, chunksize=200_000):
        chunk = chunk.dropna(subset=columns)
        labels = chunk['is_correct'].astype(str).str.lower().map(
            {'true': 1, 'false': 0, '1': 1, '0': 0})
        chunk = chunk.loc[labels.notna()].copy()
        chunk['label'] = labels.loc[chunk.index].astype('int8')
        sample = chunk['uuid'].astype(str).map(
            lambda user: keep_cache.setdefault(user, bucket(user) < fraction * 1000))
        chunk = chunk.loc[sample]
        for row in chunk.itertuples(index=True):
            student = str(row.uuid)
            exercise = str(row.ucid)
            events[student].append((str(row.timestamp_TW), int(row.Index),
                                    exercise, int(row.label)))
            seen_exercises.add(exercise)
            kept_rows += 1
    mapping = {name: i + 1 for i, name in enumerate(sorted(seen_exercises))}
    sequences = []
    students = []
    for student, history in events.items():
        if len(history) < 2:
            continue
        history.sort(key=lambda event: (event[0], event[1]))
        # A fixed, recent window keeps memory and training time bounded.
        history = history[-max_len:]
        concept = np.zeros(max_len, dtype=np.int32)
        response = np.zeros(max_len, dtype=np.int8)
        mask = np.zeros(max_len, dtype=np.bool_)
        for j, (_, _, exercise, label) in enumerate(history):
            concept[j] = mapping[exercise]
            response[j] = label
            mask[j] = True
        sequences.append((concept, response, mask))
        students.append(student)
    if len(sequences) < 100:
        raise ValueError('Too few students with at least two valid interactions')
    return sequences, students, mapping, kept_rows


class Sequences(Dataset):
    def __init__(self, sequences, indices):
        self.sequences = sequences
        self.indices = indices

    def __len__(self):
        return len(self.indices)

    def __getitem__(self, index):
        concept, response, mask = self.sequences[self.indices[index]]
        return (torch.from_numpy(concept.astype(np.int64)),
                torch.from_numpy(response.astype(np.int64)),
                torch.from_numpy(mask.copy()))


class JunyiSAKT(nn.Module):
    def __init__(self, num_concepts, max_len=50, dropout=.1):
        super().__init__()
        self.num_concepts = num_concepts
        self.concept_embed = nn.Embedding(num_concepts + 1, 128, padding_idx=0)
        self.interaction_embed = nn.Embedding(2 * num_concepts + 1, 128, padding_idx=0)
        self.pos_embed = nn.Embedding(max_len, 128)
        self.layer_norm = nn.LayerNorm(128)
        self.dropout_layer = nn.Dropout(dropout)
        layer = nn.TransformerEncoderLayer(d_model=128, nhead=4, dim_feedforward=512,
                                           dropout=dropout, activation='gelu',
                                           batch_first=True, norm_first=True)
        self.transformer_encoder = nn.TransformerEncoder(layer, num_layers=2)
        self.pred_head = nn.Sequential(nn.Linear(384, 128), nn.GELU(),
                                       nn.Dropout(dropout), nn.Linear(128, 1))

    def forward(self, concepts, responses, mask, targets):
        batch, length = concepts.shape
        positions = torch.arange(length, device=concepts.device).unsqueeze(0).expand(batch, -1)
        interaction = (concepts + self.num_concepts * responses) * mask.long()
        x = self.dropout_layer(self.layer_norm(
            self.interaction_embed(interaction) + self.pos_embed(positions)))
        causal = torch.triu(torch.ones(length, length, dtype=torch.bool,
                                       device=concepts.device), diagonal=1)
        hidden = self.transformer_encoder(x, mask=causal, src_key_padding_mask=~mask)
        query = self.concept_embed(targets)
        return self.pred_head(torch.cat((hidden, query, hidden * query), dim=-1)).squeeze(-1)


def epoch(model, loader, device, optimizer=None):
    model.train(optimizer is not None)
    labels_all, scores_all = [], []
    loss_sum = 0.
    criterion = nn.BCEWithLogitsLoss()
    for concepts, responses, mask in loader:
        concepts, responses, mask = (item.to(device) for item in (concepts, responses, mask))
        valid = mask[:, 1:]
        with torch.set_grad_enabled(optimizer is not None):
            logits = model(concepts[:, :-1], responses[:, :-1], mask[:, :-1],
                           concepts[:, 1:])
            labels = responses[:, 1:].float()[valid]
            loss = criterion(logits[valid], labels)
            if optimizer is not None:
                optimizer.zero_grad()
                loss.backward()
                nn.utils.clip_grad_norm_(model.parameters(), 1.)
                optimizer.step()
        count = labels.numel()
        loss_sum += float(loss.detach()) * count
        labels_all.extend(labels.detach().cpu().int().tolist())
        scores_all.extend(torch.sigmoid(logits[valid]).detach().cpu().tolist())
    if len(set(labels_all)) < 2:
        raise ValueError('A split has only one label class')
    return {'loss': loss_sum / len(labels_all),
            'auc': float(roc_auc_score(labels_all, scores_all)),
            'accuracy': float(accuracy_score(labels_all, np.asarray(scores_all) >= .5)),
            'n': len(labels_all)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--csv', type=Path, required=True)
    parser.add_argument('--output-dir', type=Path, default=Path('/kaggle/working/junyi_pretrain'))
    parser.add_argument('--sample-fraction', type=float, default=.25)
    parser.add_argument('--max-len', type=int, default=50)
    parser.add_argument('--epochs', type=int, default=12)
    parser.add_argument('--patience', type=int, default=3)
    parser.add_argument('--batch-size', type=int, default=128)
    parser.add_argument('--seed', type=int, default=2026)
    args = parser.parse_args()
    if not 0 < args.sample_fraction <= 1 or not 3 <= args.max_len <= 50:
        parser.error('sample-fraction must be (0,1], max-len must be 3..50')
    if not args.csv.is_file():
        parser.error(f'Missing CSV: {args.csv}')
    args.output_dir.mkdir(parents=True, exist_ok=True)
    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)
    torch.cuda.manual_seed_all(args.seed)
    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    print(json.dumps({'stage': 'preparing', 'device': str(device)}), flush=True)
    sequences, students, mapping, kept_rows = prepare(
        args.csv, args.sample_fraction, args.max_len)
    order = np.random.default_rng(args.seed).permutation(len(students))
    cut = int(len(order) * .8)
    train_idx, val_idx = order[:cut], order[cut:]
    assert not ({students[i] for i in train_idx} & {students[i] for i in val_idx})
    train_loader = DataLoader(Sequences(sequences, train_idx),
                              batch_size=args.batch_size, shuffle=True)
    val_loader = DataLoader(Sequences(sequences, val_idx),
                            batch_size=args.batch_size, shuffle=False)
    model = JunyiSAKT(len(mapping), args.max_len).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=3e-4, weight_decay=1e-4)
    best_auc = -math.inf
    wait = 0
    records = []
    checkpoint_path = args.output_dir / 'junyi_pretrained_sakt.pt'
    for number in range(1, args.epochs + 1):
        start = time.monotonic()
        train_metrics = epoch(model, train_loader, device, optimizer)
        val_metrics = epoch(model, val_loader, device)
        record = {'epoch': number, 'train': train_metrics, 'validation': val_metrics,
                  'seconds': time.monotonic() - start}
        records.append(record)
        print(json.dumps(record), flush=True)
        if val_metrics['auc'] > best_auc:
            best_auc, wait = val_metrics['auc'], 0
            transferable = ('pos_embed.', 'layer_norm.', 'transformer_encoder.')
            state = {key: value.detach().cpu().clone()
                     for key, value in model.state_dict().items()
                     if key.startswith(transferable)}
            torch.save({'architecture_version': 'junyi-sakt-pretrain-v1',
                        'encoder_state_dict': state,
                        'num_concepts': len(mapping), 'embed_dim': 128,
                        'best_epoch': number, 'best_val_auc': best_auc,
                        'dataset_sha256': sha256(args.csv),
                        'data_kind': 'public_nonhistory',
                        'source_url': 'https://www.kaggle.com/datasets/junyiacademy/learning-activity-public-dataset-by-junyi-academy',
                        'student_split_seed': args.seed}, checkpoint_path)
        else:
            wait += 1
            if wait >= args.patience:
                break
    (args.output_dir / 'training_log.json').write_text(
        json.dumps(records, ensure_ascii=False, indent=2), encoding='utf-8')
    manifest = {'source_url': 'https://www.kaggle.com/datasets/junyiacademy/learning-activity-public-dataset-by-junyi-academy',
                'csv_sha256': sha256(args.csv), 'sample_fraction': args.sample_fraction,
                'sampled_rows': kept_rows, 'students': len(students),
                'train_students': len(train_idx), 'validation_students': len(val_idx),
                'num_concepts': len(mapping), 'max_len': args.max_len,
                'note': 'Junyi is mathematics data. No history AUC is claimed.'}
    (args.output_dir / 'manifest.json').write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    for metric in ('loss', 'auc'):
        plt.figure(figsize=(8, 5))
        plt.plot([r['epoch'] for r in records], [r['train'][metric] for r in records],
                 marker='o', label='train')
        plt.plot([r['epoch'] for r in records], [r['validation'][metric] for r in records],
                 marker='o', label='validation')
        plt.xlabel('Epoch')
        plt.ylabel(metric.upper())
        plt.title(f'Junyi SAKT {metric.upper()}')
        plt.grid(alpha=.3)
        plt.legend()
        plt.tight_layout()
        plt.savefig(args.output_dir / f'{metric}_curve.png', dpi=180)
        plt.close()
    print(json.dumps({'best_validation_auc_junyi': best_auc,
                      'checkpoint': str(checkpoint_path), 'manifest': manifest},
                     ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
