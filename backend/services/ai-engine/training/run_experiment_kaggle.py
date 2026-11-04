"""One-command Kaggle experiment for the supplied, unverified history dataset.

This intentionally labels provenance as unverified and writes an experimental
checkpoint. It cannot certify the Week 6 real-history-data acceptance gate.
"""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

import torch


DATA = Path('/kaggle/input/datasets/b22dcdt133/vietnamese-history-kt-dataset')
WORKING = Path('/kaggle/working')
TRAINING = Path(__file__).resolve().parent
ENGINE = TRAINING.parent


def run_logged(command, log_path=None):
    if log_path is None:
        subprocess.run(command, check=True)
        return
    with log_path.open('w', encoding='utf-8') as log:
        process = subprocess.Popen(command, stdout=subprocess.PIPE,
                                   stderr=subprocess.STDOUT, text=True, bufsize=1)
        for line in process.stdout:
            print(line, end='', flush=True)
            log.write(line)
        if process.wait():
            raise RuntimeError(f'Training failed; inspect {log_path}')


def main():
    if not torch.cuda.is_available():
        raise RuntimeError('Choose a Kaggle GPU accelerator before training')
    required = ['vn_history_student_responses.csv', 'vn_history_topics_map.json',
                'vn_history_dag_normalized.npy', 'vn_history_finetune_train.npz',
                'vn_history_finetune_val.npz']
    for filename in required:
        if not (DATA / filename).is_file():
            raise FileNotFoundError(DATA / filename)
    sequences = WORKING / 'history_sequences.npz'
    run_logged([sys.executable, str(TRAINING / 'prepare_history_csv.py'),
                '--csv', str(DATA / 'vn_history_student_responses.csv'),
                '--topics', str(DATA / 'vn_history_topics_map.json'),
                '--legacy-train', str(DATA / 'vn_history_finetune_train.npz'),
                '--legacy-val', str(DATA / 'vn_history_finetune_val.npz'),
                '--output', str(sequences)])
    card = {
        'source_url': 'https://www.kaggle.com/datasets/b22dcdt133/vietnamese-history-kt-dataset',
        'license': 'Unverified for generated history responses; internal experiment only',
        'data_kind': 'unverified',
        'preprocessing': 'CSV ordered by student_id and order_id; topic_idx 0..15 shifted to 1..16; exact sequence match against legacy NPZ',
        'student_id_provenance': 'student_id column in supplied CSV; generation method not supplied',
    }
    card_path = WORKING / 'dataset_card.experimental.json'
    card_path.write_text(json.dumps(card, indent=2), encoding='utf-8')
    source_files = [TRAINING / 'train_kaggle.py', TRAINING / 'prepare_history_csv.py',
                    ENGINE / 'src/kt/model.py']
    source_hash = hashlib.sha256(b''.join(path.read_bytes() for path in source_files)).hexdigest()
    output = WORKING / 'history_kt_experimental.pt'
    run_logged([sys.executable, str(TRAINING / 'train_kaggle.py'),
                '--dataset', str(sequences),
                '--topics', str(DATA / 'vn_history_topics_map.json'),
                '--dag', str(DATA / 'vn_history_dag_normalized.npy'),
                '--dataset-card', str(card_path),
                '--baseline-checkpoint', str(ENGINE / 'weights/best_history_kt_model.pt'),
                '--output', str(output),
                '--git-commit', 'source-sha256-' + source_hash],
               WORKING / 'train_experimental.log')
    print('Experimental files:', output, output.with_suffix('.split.json'),
          WORKING / 'train_experimental.log', card_path)


if __name__ == '__main__':
    main()
