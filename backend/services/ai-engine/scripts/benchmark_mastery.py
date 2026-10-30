"""Benchmark warm HTTP mastery inference against a running AI Engine.

Example: python scripts/benchmark_mastery.py --requests 1000
"""
import argparse
import json
import os
import platform
import statistics
import time
from pathlib import Path
from urllib.request import Request, urlopen


def get_json(url, payload=None):
    body = None if payload is None else json.dumps(payload).encode('utf-8')
    request = Request(url, data=body, headers={'Content-Type': 'application/json'})
    with urlopen(request, timeout=10) as response:
        return json.load(response)


def percentile(values, fraction):
    ordered = sorted(values)
    position = (len(ordered) - 1) * fraction
    low = int(position)
    high = min(low + 1, len(ordered) - 1)
    return ordered[low] + (ordered[high] - ordered[low]) * (position - low)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base-url', default='http://127.0.0.1:8001')
    parser.add_argument('--requests', type=int, default=1000)
    parser.add_argument('--warmup', type=int, default=20)
    parser.add_argument('--output', type=Path, default=Path('benchmark_mastery.json'))
    args = parser.parse_args()
    if args.requests < 1 or args.warmup < 0:
        parser.error('requests must be positive and warmup nonnegative')
    base = args.base_url.rstrip('/')
    ready = get_json(base + '/ready')
    if ready.get('status') != 'READY':
        raise RuntimeError('/ready did not report READY')
    info = get_json(base + '/kt/model-info')
    codes = list(dict.fromkeys(info.get('topics', [])))
    if len(codes) < 16:
        raise RuntimeError('Model info contains fewer than 16 topic codes')
    payload = {'interactions': [
        {'topic_code': codes[index % 16], 'is_correct': index % 2}
        for index in range(50)
    ]}
    for _ in range(args.warmup):
        get_json(base + '/predict-mastery', payload)
    latencies = []
    model_versions = set()
    for _ in range(args.requests):
        start = time.perf_counter()
        response = get_json(base + '/predict-mastery', payload)
        latencies.append((time.perf_counter() - start) * 1000)
        scores = response.get('mastery_by_id', {})
        if len(scores) != 16 or any(not 0 <= score <= 1 for score in scores.values()):
            raise RuntimeError('Inference did not return 16 valid mastery scores')
        model_versions.add(response.get('model_version'))
    if len(model_versions) != 1:
        raise RuntimeError('Model version changed during benchmark')
    report = {
        'base_url': base,
        'checkpoint_sha256': info.get('metadata', {}).get('weights_sha256'),
        'model_version': next(iter(model_versions)),
        'requests': args.requests,
        'warmup': args.warmup,
        'sequence_length': 50,
        'client_host': platform.platform(),
        'client_cpu_count': os.cpu_count(),
        'latency_ms': {
            'mean': statistics.fmean(latencies),
            'p50': percentile(latencies, .50),
            'p95': percentile(latencies, .95),
            'p99': percentile(latencies, .99),
            'max': max(latencies),
            'over_200_count': sum(value >= 200 for value in latencies),
        },
    }
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if report['latency_ms']['over_200_count']:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
