"""Train the corrected history KT model on Kaggle with a student-level holdout.

Input NPZ must have concept_seqs, response_seqs, mask_seqs and student_ids.
No holdout is accepted without student IDs because overlapping learners leak labels.
"""
import argparse
import hashlib
import json
import math
import random
import sys
from pathlib import Path

import numpy as np
import torch
from sklearn.metrics import accuracy_score, f1_score, log_loss, roc_auc_score
from sklearn.model_selection import GroupShuffleSplit
from torch import nn
from torch.utils.data import DataLoader, Dataset

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from src.kt.model import HistoryKTModel


def sha256(path):
    digest = hashlib.sha256()
    with open(path, 'rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def read_dataset(path):
    with np.load(path, allow_pickle=False) as archive:
        needed = {'concept_seqs', 'response_seqs', 'mask_seqs', 'student_ids'}
        if not needed.issubset(archive.files):
            raise ValueError('Input NPZ requires student_ids and three sequence arrays')
        concepts, responses, masks, students = (archive[key].copy() for key in
            ('concept_seqs', 'response_seqs', 'mask_seqs', 'student_ids'))
    if concepts.ndim != 2 or concepts.shape != responses.shape or concepts.shape != masks.shape:
        raise ValueError('Sequence arrays must have the same two-dimensional shape')
    if len(students) != len(concepts) or concepts.shape[1] > 50:
        raise ValueError('Student count mismatch or sequence length exceeds model limit 50')
    if not np.isin(masks, (0, 1)).all() or not np.isin(responses, (0, 1)).all():
        raise ValueError('Masks and responses must be binary')
    if not ((concepts[masks.astype(bool)] >= 1) & (concepts[masks.astype(bool)] <= 16)).all():
        raise ValueError('Valid concepts must be 1..16')
    if not (masks[:, 1:] <= masks[:, :-1]).all():
        raise ValueError('Masks must be contiguous prefixes')
    keep = masks.sum(axis=1) >= 2
    return concepts[keep], responses[keep], masks[keep], students[keep]


def grouped_split(students, seed):
    rows = np.arange(len(students))
    first = GroupShuffleSplit(n_splits=1, test_size=.20, random_state=seed)
    train_val, test = next(first.split(rows, groups=students))
    second = GroupShuffleSplit(n_splits=1, test_size=.25, random_state=seed + 1)
    train_rel, val_rel = next(second.split(train_val, groups=students[train_val]))
    train, val = train_val[train_rel], train_val[val_rel]
    groups = [set(students[idx].tolist()) for idx in (train, val, test)]
    if any(groups[i] & groups[j] for i, j in ((0, 1), (0, 2), (1, 2))):
        raise AssertionError('Student leakage across splits')
    return train, val, test


def encode_for_baseline(concepts, masks):
    """Recover the 0..15 IDs used by the original Kaggle checkpoint."""
    encoded = concepts.copy()
    encoded[masks.astype(bool)] -= 1
    return encoded


class KTSequences(Dataset):
    def __init__(self, concepts, responses, masks, rows, augment=False):
        self.samples = []
        for row in rows:
            valid = int(masks[row].sum())
            cuts = [valid]
            if augment:
                cuts.extend(cut for cut in (int(valid * .5), int(valid * .75)) if cut >= 4)
            for cut in cuts:
                c = concepts[row].copy()
                r = responses[row].copy()
                m = masks[row].copy()
                c[cut:] = 0
                r[cut:] = 0
                m[cut:] = 0
                self.samples.append((c, r, m))

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, index):
        c, r, m = self.samples[index]
        return torch.from_numpy(c).long(), torch.from_numpy(r).long(), torch.from_numpy(m).bool()


def run_epoch(model, loader, device, optimizer=None):
    model.train(optimizer is not None)
    all_prob, all_label = [], []
    loss_sum = 0.0
    criterion = nn.BCEWithLogitsLoss()
    for concepts, responses, masks in loader:
        concepts, responses, masks = (item.to(device) for item in (concepts, responses, masks))
        valid = masks[:, 1:]
        if not valid.any():
            continue
        with torch.set_grad_enabled(optimizer is not None):
            logits = model(concepts[:, :-1], responses[:, :-1], masks[:, :-1], concepts[:, 1:])
            labels = responses[:, 1:].float()[valid]
            loss = criterion(logits[valid], labels)
            if optimizer is not None:
                optimizer.zero_grad()
                loss.backward()
                nn.utils.clip_grad_norm_(model.parameters(), 1.0)
                optimizer.step()
        loss_sum += float(loss.detach()) * len(labels)
        all_prob.extend(torch.sigmoid(logits[valid]).detach().cpu().tolist())
        all_label.extend(labels.detach().cpu().int().tolist())
    if not all_label or len(set(all_label)) < 2:
        raise ValueError('Split has no evaluable examples of both response classes')
    prob = np.asarray(all_prob)
    label = np.asarray(all_label)
    return {'auc': float(roc_auc_score(label, prob)),
            'accuracy': float(accuracy_score(label, prob >= .5)),
            'f1': float(f1_score(label, prob >= .5)),
            'log_loss': float(log_loss(label, prob, labels=[0, 1])),
            'loss': loss_sum / len(label), 'n': len(label)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', type=Path, required=True)
    parser.add_argument('--topics', type=Path, required=True)
    parser.add_argument('--dag', type=Path, required=True)
    parser.add_argument('--dataset-card', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=Path('/kaggle/working/history_kt_v2.pt'))
    parser.add_argument('--pretrained-encoder', type=Path)
    parser.add_argument('--baseline-checkpoint', type=Path, default=Path(__file__).resolve().parents[1] / 'weights' / 'best_history_kt_model.pt')
    parser.add_argument('--seed', type=int, default=2026)
    parser.add_argument('--epochs', type=int, default=35)
    parser.add_argument('--patience', type=int, default=6)
    parser.add_argument('--batch-size', type=int, default=16)
    parser.add_argument('--learning-rate', type=float, default=8e-4)
    parser.add_argument('--dropout', type=float, default=.1)
    parser.add_argument('--git-commit', default='unknown')
    args = parser.parse_args()
    if args.epochs < 1 or args.patience < 1 or args.batch_size < 1 or not 0 < args.dropout < 1:
        parser.error('Invalid training configuration')
    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)
    torch.cuda.manual_seed_all(args.seed)
    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    dataset_card = json.loads(args.dataset_card.read_text(encoding='utf-8'))
    required_card = ('source_url', 'license', 'data_kind', 'preprocessing', 'student_id_provenance')
    if any(not dataset_card.get(key) for key in required_card):
        raise ValueError(f'Dataset card must document {", ".join(required_card)}')
    if dataset_card['data_kind'] not in ('real_history', 'public_nonhistory', 'simulated', 'unverified'):
        raise ValueError('data_kind must distinguish real history, other public, simulated or unverified data')
    concepts, responses, masks, students = read_dataset(args.dataset)
    train, val, test = grouped_split(students, args.seed)
    split_manifest = {name: sorted(set(students[idx].astype(str).tolist())) for name, idx in
                      [('train', train), ('validation', val), ('test', test)]}
    split_sha = hashlib.sha256(json.dumps(split_manifest, sort_keys=True).encode()).hexdigest()
    topics = json.loads(args.topics.read_text(encoding='utf-8'))
    if topics.get('num_topics') != 16 or set(topics.get('topic_code_to_idx', {}).values()) != set(range(16)):
        raise ValueError('Topic mapping must cover indices 0..15 exactly')
    adjacency = np.load(args.dag, allow_pickle=False)
    if adjacency.shape != (16, 16) or not np.isfinite(adjacency).all():
        raise ValueError('DAG adjacency must be a finite 16x16 matrix')
    loaders = {name: DataLoader(KTSequences(concepts, responses, masks, rows, augment=name == 'train'),
                               batch_size=args.batch_size, shuffle=name == 'train') for name, rows in
               [('train', train), ('validation', val), ('test', test)]}
    model = HistoryKTModel(16, 128, max_len=50, dropout=args.dropout,
                           architecture_version=2).to(device)
    graph = torch.from_numpy(adjacency).float().to(device)
    model.gkt_layer1.adj.copy_(graph)
    model.gkt_layer2.adj.copy_(graph)
    if args.pretrained_encoder:
        source = torch.load(args.pretrained_encoder, map_location='cpu', weights_only=False)
        encoder = source.get('encoder_state_dict', {})
        copied = 0
        for name, param in model.named_parameters():
            if name in encoder and tuple(encoder[name].shape) == tuple(param.shape):
                param.data.copy_(encoder[name].to(device))
                copied += 1
        print(f'Copied {copied} pretrained encoder tensors')
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.learning_rate, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=args.epochs, eta_min=1e-6)
    best_auc, best_state, best_epoch, best_val, wait = -math.inf, None, 0, None, 0
    for epoch in range(1, args.epochs + 1):
        train_metrics = run_epoch(model, loaders['train'], device, optimizer)
        val_metrics = run_epoch(model, loaders['validation'], device)
        scheduler.step()
        print(json.dumps({'epoch': epoch, 'train': train_metrics, 'validation': val_metrics}))
        if val_metrics['auc'] > best_auc:
            best_auc, best_epoch, best_val, wait = val_metrics['auc'], epoch, val_metrics, 0
            best_state = {key: value.detach().cpu().clone() for key, value in model.state_dict().items()}
        else:
            wait += 1
            if wait >= args.patience:
                break
    model.load_state_dict(best_state, strict=True)
    test_metrics = run_epoch(model, loaders['test'], device)
    if not args.baseline_checkpoint.is_file():
        raise FileNotFoundError(f'Baseline checkpoint required for same-split comparison: {args.baseline_checkpoint}')
    numpy_core = np._core if hasattr(np, '_core') else np.core
    with torch.serialization.safe_globals([numpy_core.multiarray.scalar, np.dtype, type(np.dtype('float64'))]):
        baseline_checkpoint = torch.load(args.baseline_checkpoint, map_location='cpu', weights_only=True)
    baseline_topics = baseline_checkpoint.get('topics_meta', {})
    if baseline_topics.get('topic_id_to_idx') != topics.get('topic_id_to_idx'):
        raise ValueError('Baseline and v2 topic UUID mappings differ; same-split AUC comparison would be invalid')
    # The original Kaggle checkpoint was trained with valid concept IDs 0..15.
    # Version 2 reserves 0 for padding and uses 1..16. Evaluate each model with
    # its own encoding of the *same* held-out student interactions.
    baseline_concepts = encode_for_baseline(concepts, masks)
    baseline_loader = DataLoader(
        KTSequences(baseline_concepts, responses, masks, test),
        batch_size=args.batch_size,
        shuffle=False,
    )
    baseline = HistoryKTModel(16, 128, max_len=50, architecture_version=1).to(device)
    baseline.load_state_dict(baseline_checkpoint['model_state_dict'], strict=True)
    baseline_test_metrics = run_epoch(baseline, baseline_loader, device)
    # The supplied historical checkpoint was selected using the legacy 800/200
    # split of this same 1,000-student dataset. All students were exposed to its
    # training or validation process. This number is diagnostic, not an
    # independent baseline test score for the new split.
    baseline_test_independent = False
    model_version = f'history-kt-v2-{split_sha[:12]}'
    checkpoint = {'architecture_version': 2, 'model_version': model_version,
                  'model_state_dict': best_state, 'num_concepts': 16, 'embed_dim': 128,
                  'epoch': best_epoch, 'best_val_auc': best_val['auc'],
                  'best_val_acc': best_val['accuracy'], 'test_metrics': test_metrics,
                  'topics_meta': topics, 'dataset_sha256': sha256(args.dataset),
                  'split_sha256': split_sha, 'git_commit': args.git_commit, 'seed': args.seed,
                  'baseline_checkpoint_sha256': sha256(args.baseline_checkpoint),
                  'baseline_test_metrics': baseline_test_metrics,
                  'baseline_test_independent': baseline_test_independent,
                  'dataset_card': dataset_card, 'dataset_card_sha256': sha256(args.dataset_card)}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    torch.save(checkpoint, args.output)
    args.output.with_suffix('.split.json').write_text(json.dumps(split_manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({'model_version': model_version, 'data_kind': dataset_card['data_kind'],
                      'validation': best_val,
                      'test': test_metrics, 'baseline_reused_data': baseline_test_metrics,
                      'baseline_test_independent': baseline_test_independent,
                      'meets_auc_0_75': test_metrics['auc'] >= .75,
                      'beats_baseline_same_test': test_metrics['auc'] > baseline_test_metrics['auc'],
                      'eligible_for_week6_acceptance': dataset_card['data_kind'] == 'real_history'
                        and baseline_test_independent
                        and test_metrics['auc'] >= .75
                        and test_metrics['auc'] > baseline_test_metrics['auc']}, indent=2))


if __name__ == '__main__':
    main()
