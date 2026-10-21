"""Stateless 2PL/3PL CAT mathematics; D=1.7 on the existing item scale.

EAP consumes the full history with the ORIGINAL prior. posterior_sd is posterior
uncertainty, not the frequentist 1/sqrt(test information).
"""
import math
import random
from functools import lru_cache
from typing import Any

import numpy as np

D = 1.7


@lru_cache(maxsize=32)
def _grid(mean: float, std: float, count: int, lower: float, upper: float):
    nodes = np.linspace(lower, upper, count)
    log_weights = -0.5 * ((nodes - mean) / std) ** 2
    log_weights[[0, -1]] -= math.log(2)  # trapezoidal quadrature
    return nodes, log_weights


class IRTEngine3PL:
    """Historical name retained for compatibility; supports 2PL too."""

    @staticmethod
    def validate_parameters(a: float, b: float, c: float, model: str = "3PL"):
        if model not in ("2PL", "3PL"):
            raise ValueError("IRT model must be 2PL or 3PL")
        if not all(math.isfinite(x) for x in (a, b, c)) or a <= 0 or not 0 <= c < 1:
            raise ValueError("IRT parameters require finite a > 0, b, and 0 <= c < 1")
        return a, b, 0.0 if model == "2PL" else c

    @classmethod
    def _log_probabilities(cls, theta, a, b, c, model="3PL"):
        a, b, c = cls.validate_parameters(a, b, c, model)
        z = D * a * (np.asarray(theta) - b)
        log_s = -np.logaddexp(0, -z)
        log_q = math.log1p(-c) - np.logaddexp(0, z)
        log_p = np.logaddexp(math.log(c) if c else -np.inf, math.log1p(-c) + log_s)
        return log_p, log_q

    @classmethod
    def probability(cls, theta: float, a: float, b: float, c: float = 0.0, model="3PL") -> float:
        if not math.isfinite(theta):
            raise ValueError("theta must be finite")
        log_p, _ = cls._log_probabilities(theta, a, b, c, model)
        return float(np.exp(log_p))

    @classmethod
    def fisher_information(cls, theta: float, a: float, b: float, c: float = 0.0, model="3PL") -> float:
        if not math.isfinite(theta):
            raise ValueError("theta must be finite")
        a, b, c = cls.validate_parameters(a, b, c, model)
        z = D * a * (theta - b)
        log_p, log_q = cls._log_probabilities(theta, a, b, c)
        log_derivative = math.log(D * a) + math.log1p(-c) - np.logaddexp(0, -z) - np.logaddexp(0, z)
        return float(np.exp(2 * log_derivative - log_p - log_q))

    @classmethod
    def select_next_question(cls, current_theta: float, candidate_questions: list[dict[str, Any]],
                             model="3PL", answered_ids=None, rng=None) -> dict | None:
        if not math.isfinite(current_theta):
            raise ValueError("theta must be finite")
        if model not in ("2PL", "3PL"):
            raise ValueError("IRT model must be 2PL or 3PL")
        answered = {str(i) for i in (answered_ids or [])}
        scored, seen = [], set()
        for question in candidate_questions:
            question_id = str(question.get("id", ""))
            if not question_id or question_id in answered or question_id in seen or not question.get("is_active", True):
                continue
            seen.add(question_id)
            try:
                info = cls.fisher_information(current_theta, question["irt_a"], question["irt_b"], question["irt_c"], model)
            except (KeyError, TypeError, ValueError, OverflowError):
                continue
            if math.isfinite(info):
                scored.append((info, question))
        if not scored:
            return None
        maximum = max(info for info, _ in scored)
        ties = [q for info, q in scored if math.isclose(info, maximum, rel_tol=1e-10, abs_tol=0.0)]
        return (rng or random.SystemRandom()).choice(ties)

    @classmethod
    def update_ability_eap(cls, interaction_history, prior_mean=0.0, prior_std=1.0,
                           num_quadrature_points=321, model="3PL") -> tuple[float, float]:
        if not math.isfinite(prior_mean) or not math.isfinite(prior_std) or prior_std <= 0:
            raise ValueError("Prior requires finite mean and positive finite standard deviation")
        prior_variance = prior_std * prior_std
        if prior_variance == 0 or not math.isfinite(prior_variance):
            raise ValueError("Prior variance is outside the supported numerical range")
        if not isinstance(num_quadrature_points, int) or not 41 <= num_quadrature_points <= 4001:
            raise ValueError("Quadrature requires 41..4001 points")
        if model not in ("2PL", "3PL"):
            raise ValueError("IRT model must be 2PL or 3PL")
        if not interaction_history:
            return float(prior_mean), float(prior_std)
        # A steep/long test can have a posterior narrower than the initial grid.
        # Refine from an upper bound on 2PL item information (also bounds 3PL).
        information_bound = 1 / prior_variance
        difficulties = []
        for parameters, correct in interaction_history:
            if not isinstance(correct, (bool, np.bool_)):
                raise ValueError("Responses must be boolean")
            a, b, _ = cls.validate_parameters(parameters['a'], parameters['b'], parameters['c'], model)
            difficulties.append(b)
            information_bound += (D * a)**2 / 4
        # Cover possible likelihood modes as well as the prior. Increasing the
        # number of points alone cannot fix posterior mass truncated at +/-8.
        lower = min(prior_mean, min(difficulties)) - 8 * prior_std
        upper = max(prior_mean, max(difficulties)) + 8 * prior_std
        spacing = min(16 * prior_std / (num_quadrature_points - 1),
                      1 / (5 * math.sqrt(information_bound)))
        for _ in range(8):
            required = (upper - lower) / spacing
            if not math.isfinite(required) or required > 65535:
                raise ValueError("Posterior requires numerical resolution beyond the supported range")
            points = max(num_quadrature_points, math.ceil(required) + 1)
            if points % 2 == 0:
                points += 1
            nodes, weights = _grid(prior_mean, prior_std, points, lower, upper)
            log_posterior = weights.copy()
            for parameters, correct in interaction_history:
                log_p, log_q = cls._log_probabilities(nodes, parameters["a"], parameters["b"], parameters["c"], model)
                log_posterior += log_p if correct else log_q
            peak = float(np.max(log_posterior))
            left_open = log_posterior[0] > peak - 32
            right_open = log_posterior[-1] > peak - 32
            if not left_open and not right_open:
                break
            lower -= 8 * prior_std if left_open else 0
            upper += 8 * prior_std if right_open else 0
        else:
            raise ValueError("Posterior integration boundaries did not converge")
        posterior = np.exp(log_posterior - np.max(log_posterior))
        posterior /= posterior.sum()
        theta = float(np.dot(nodes, posterior))
        sd = float(np.sqrt(np.dot((nodes - theta) ** 2, posterior)))
        if not math.isfinite(theta) or not math.isfinite(sd) or sd <= 0:
            raise ValueError("Unable to estimate a finite posterior")
        return theta, sd

    @staticmethod
    def stopping_reason(answered: int, posterior_sd: float, remaining: int,
                        min_questions=5, max_questions=20, precision_threshold=0.35) -> str | None:
        if not 1 <= min_questions <= max_questions or not math.isfinite(precision_threshold) or precision_threshold <= 0:
            raise ValueError("Invalid stopping configuration")
        if answered < 0 or remaining < 0 or not math.isfinite(posterior_sd) or posterior_sd <= 0:
            raise ValueError("Invalid test state")
        if answered >= min_questions and posterior_sd <= precision_threshold:
            return "PRECISION_REACHED"
        if answered >= max_questions:
            return "MAX_QUESTIONS"
        if remaining == 0:
            return "BANK_EXHAUSTED"
        return None
