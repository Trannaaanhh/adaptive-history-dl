"""Build student-identified KT sequences from the Kaggle history response CSV.

The CSV's topic_idx is 0..15. This program writes 1..16 for version 2, with
0 reserved for padding. Optional legacy NPZ files are checked interaction by
interaction so a different preprocessing order is caught before training.
"""
import argparse
import csv
import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np


def sha256(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def build_sequences(csv_path, topic_mapping, max_len=50):
    groups = defaultdict(list)
    required = {'student_id', 'order_id', 'topic_code', 'topic_idx', 'is_correct'}
    with csv_path.open(encoding='utf-8-sig', newline='') as stream:
        reader = csv.DictReader(stream)
        if not required.issubset(reader.fieldnames or []):
            raise ValueError(f'CSV requires columns: {sorted(required)}')
        for line_number, row in enumerate(reader, start=2):
            student = row['student_id'].strip()
            code = row['topic_code'].strip()
            if not student or code not in topic_mapping:
                raise ValueError(f'Missing student ID or unknown topic code at CSV line {line_number}')
            try:
                order = int(row['order_id'])
                topic_idx = int(row['topic_idx'])
                correct = int(row['is_correct'])
            except (TypeError, ValueError) as exc:
                raise ValueError(f'Invalid integer at CSV line {line_number}') from exc
            if topic_idx != topic_mapping[code] or not 0 <= topic_idx < 16 or correct not in (0, 1):
                raise ValueError(f'Invalid topic mapping or response at CSV line {line_number}')
            groups[student].append((order, topic_idx + 1, correct))
    if len(groups) < 3:
        raise ValueError('At least three students are required for grouped train/validation/test')
    students = sorted(groups)
    concepts = np.zeros((len(students), max_len), dtype=np.int64)
    responses = np.zeros_like(concepts)
    masks = np.zeros((len(students), max_len), dtype=np.float32)
    total = 0
    lengths = []
    for row_index, student in enumerate(students):
        events = sorted(groups[student], key=lambda event: event[0])
        orders = [event[0] for event in events]
        if len(orders) != len(set(orders)) or not 2 <= len(events) <= max_len:
            raise ValueError(f'Student {student!r} has duplicate order or sequence length outside 2..{max_len}')
        size = len(events)
        concepts[row_index, :size] = [event[1] for event in events]
        responses[row_index, :size] = [event[2] for event in events]
        masks[row_index, :size] = 1
        total += size
        lengths.append(size)
    return concepts, responses, masks, np.asarray(students), {
        'students': len(students), 'interactions': total,
        'min_sequence_length': min(lengths), 'max_sequence_length': max(lengths),
    }


def sequence_counts(concepts, responses, masks, one_indexed):
    counts = Counter()
    for c, r, m in zip(concepts, responses, masks):
        valid = m.astype(bool)
        ids = c[valid] - int(one_indexed)
        counts[tuple(zip(ids.tolist(), r[valid].tolist()))] += 1
    return counts


def compare_legacy(concepts, responses, masks, paths):
    old_sequences = Counter()
    for path in paths:
        with np.load(path, allow_pickle=False) as archive:
            old_sequences.update(sequence_counts(
                archive['concept_seqs'], archive['response_seqs'], archive['mask_seqs'], False))
    new_sequences = sequence_counts(concepts, responses, masks, True)
    if old_sequences != new_sequences:
        raise ValueError('CSV sequences differ from legacy train/validation NPZ; inspect preprocessing before training')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--csv', type=Path, required=True)
    parser.add_argument('--topics', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--legacy-train', type=Path)
    parser.add_argument('--legacy-val', type=Path)
    args = parser.parse_args()
    if bool(args.legacy_train) != bool(args.legacy_val):
        parser.error('Supply both --legacy-train and --legacy-val, or neither')
    mapping = json.loads(args.topics.read_text(encoding='utf-8'))['topic_code_to_idx']
    if set(mapping.values()) != set(range(16)):
        raise ValueError('Topic mapping must cover 0..15 exactly')
    concepts, responses, masks, students, summary = build_sequences(args.csv, mapping)
    if args.legacy_train:
        compare_legacy(concepts, responses, masks, (args.legacy_train, args.legacy_val))
        summary['matches_legacy_npz'] = True
    args.output.parent.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(args.output, concept_seqs=concepts, response_seqs=responses,
                        mask_seqs=masks, student_ids=students)
    summary.update({'source_csv_sha256': sha256(args.csv), 'output_sha256': sha256(args.output),
                    'concept_ids': '1..16; 0 is padding'})
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
