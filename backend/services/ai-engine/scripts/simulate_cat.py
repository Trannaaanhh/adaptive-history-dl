"""Reproducible CAT simulation using real engine math, never student/test data.

The repository seed bank has ASSUMED item parameters. A synthetic wide bank
separates bank coverage from estimator behavior. This is not item calibration.
"""
import argparse
from collections import Counter
import json
import math
from pathlib import Path
import random
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from src.irt.cat_engine import IRTEngine3PL as IRT


def simulate(bank, model, true_theta, replications, rng):
    errors, lengths, deviations, stops = [], [], [], Counter()
    for _ in range(replications):
        history, done = [], set()
        estimate, sd = 0.0, 1.0
        while True:
            reason = IRT.stopping_reason(len(history), sd, len(bank)-len(done))
            if reason:
                break
            question = IRT.select_next_question(estimate, bank, model=model, answered_ids=done, rng=rng)
            assert question is not None and question['id'] not in done
            params = {'a': question['irt_a'], 'b': question['irt_b'], 'c': question['irt_c']}
            correct = rng.random() < IRT.probability(true_theta, **params, model=model)
            history.append((params, correct))
            done.add(question['id'])
            estimate, sd = IRT.update_ability_eap(history, model=model)
        errors.append(estimate-true_theta)
        lengths.append(len(history))
        deviations.append(sd)
        stops[reason] += 1
    return {'true_theta': true_theta, 'sessions': replications,
            'bias': sum(errors)/replications, 'rmse': math.sqrt(sum(e*e for e in errors)/replications),
            'mean_questions': sum(lengths)/replications, 'mean_posterior_sd': sum(deviations)/replications,
            'precision_reached_rate': stops['PRECISION_REACHED']/replications,
            'stop_reasons': {reason: stops[reason] for reason in ('PRECISION_REACHED','MAX_QUESTIONS','BANK_EXHAUSTED')}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--replications', type=int, default=100)
    parser.add_argument('--seed', type=int, default=20261021)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    if args.replications < 1:
        parser.error('replications must be positive')
    seed_path = ROOT.parents[1] / 'data/seed/05_questions_and_options.json'
    seed_bank = json.loads(seed_path.read_text(encoding='utf-8-sig'))
    seed_bank = [{key: question[key] for key in ('id','irt_a','irt_b','irt_c')} for question in seed_bank]
    wide_bank = [{'id': str(i), 'irt_a': .8+(i%5)*.25, 'irt_b': -3+(i%31)*.2, 'irt_c': .25}
                 for i in range(155)]
    rng = random.Random(args.seed)
    report = {'seed': args.seed, 'prior': {'mean': 0, 'std': 1},
              'config': {'min_questions': 5, 'max_questions': 20, 'precision_threshold': .35, 'uncertainty': 'posterior_sd'},
              'note': 'Simulation only. Seed parameters are assumed; synthetic bank is generated solely for simulation.',
              'scenarios': []}
    for label, bank in [('repository_seed_assumed', seed_bank), ('synthetic_wide_bank', wide_bank),
                        ('repository_seed_limited_8_items', seed_bank[:8])]:
        for model in ('2PL','3PL'):
            rows = [simulate(bank, model, theta, args.replications, rng) for theta in (-2,-1,0,1,2)]
            report['scenarios'].append({'bank': label, 'bank_size': len(bank), 'model': model, 'metrics': rows})
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    for scenario in report['scenarios']:
        for row in scenario['metrics']:
            print(f"{scenario['bank']} {scenario['model']} theta={row['true_theta']:+} bias={row['bias']:.3f} RMSE={row['rmse']:.3f} n={row['mean_questions']:.2f} precision={row['precision_reached_rate']:.1%} stops={row['stop_reasons']}", flush=True)


if __name__ == '__main__':
    main()
