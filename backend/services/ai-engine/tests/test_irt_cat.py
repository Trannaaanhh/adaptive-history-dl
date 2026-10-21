import math
import random

import numpy as np
import pytest

from src.irt.cat_engine import IRTEngine3PL as IRT, D


@pytest.mark.parametrize('c,model,expected', [(0, '2PL', .5), (.25, '3PL', .625), (.25, '2PL', .5)])
def test_midpoint_probability(c, model, expected):
    assert IRT.probability(0.3, 1.4, .3, c, model) == pytest.approx(expected)


@pytest.mark.parametrize('a,b,c', [(0, 0, .25), (-1, 0, .25), (1, math.nan, .2), (1, 0, 1), (1, 0, -.1), (math.inf, 0, 0)])
def test_invalid_parameters(a, b, c):
    with pytest.raises(ValueError):
        IRT.probability(0, a, b, c)


@pytest.mark.parametrize('theta', [-10000, -3, 0, 3, 10000])
def test_numerical_extremes(theta):
    assert 0 <= IRT.probability(theta, 2, 0, .25) <= 1
    assert math.isfinite(IRT.fisher_information(theta, 2, 0, .25))
    assert IRT.fisher_information(theta, 2, 0, .25) >= 0


def test_fisher_2pl_midpoint():
    assert IRT.fisher_information(.5, 1.2, .5, 0) == pytest.approx((D * 1.2) ** 2 / 4)


@pytest.mark.parametrize('theta,c', [(-2, 0), (0, .25), (1.5, .18)])
def test_fisher_matches_numerical_derivative(theta, c):
    h = 1e-5
    p = IRT.probability(theta, 1.3, .7, c)
    derivative = (IRT.probability(theta + h, 1.3, .7, c) - IRT.probability(theta - h, 1.3, .7, c)) / (2*h)
    assert IRT.fisher_information(theta, 1.3, .7, c) == pytest.approx(derivative**2/(p*(1-p)), rel=1e-8)


def test_prior_and_symmetric_posterior():
    assert IRT.update_ability_eap([]) == (0, 1)
    params = {'a': 1, 'b': 0, 'c': 0}
    theta, sd = IRT.update_ability_eap([(params, True), (params, False)])
    assert theta == pytest.approx(0, abs=1e-12)
    assert 0 < sd < 1


@pytest.mark.parametrize('correct', [True, False])
@pytest.mark.parametrize('model', ['2PL', '3PL'])
def test_all_same_answers_remain_finite(correct, model):
    history = [({'a': 1.4, 'b': 0, 'c': .25}, correct)] * 300
    theta, sd = IRT.update_ability_eap(history, model=model)
    assert math.isfinite(theta) and math.isfinite(sd) and sd > 0
    assert theta > 0 if correct else theta < 0
    assert abs(theta) > 1  # no underflow fallback to the prior


def test_eap_matches_independent_dense_integration():
    history = [({'a': 1.3, 'b': -.8, 'c': .2}, True), ({'a': .9, 'b': .5, 'c': .25}, False)]
    theta = np.linspace(-8, 8, 20001)
    posterior = np.exp(-theta**2/2)
    for params, correct in history:
        probability = params['c'] + (1-params['c'])/(1+np.exp(-D*params['a']*(theta-params['b'])))
        posterior *= probability if correct else 1-probability
    posterior /= posterior.sum()
    expected_mean = np.dot(theta, posterior)
    expected_sd = np.sqrt(np.dot((theta-expected_mean)**2, posterior))
    assert IRT.update_ability_eap(history) == pytest.approx((expected_mean, expected_sd), abs=1e-8)


def test_steep_long_test_refines_quadrature():
    history = [({'a': 10, 'b': .13, 'c': .25}, index % 2 == 0) for index in range(100)]
    assert IRT.update_ability_eap(history) == pytest.approx(IRT.update_ability_eap(history, num_quadrature_points=4001), abs=1e-9)


@pytest.mark.parametrize('model,n,a,b,correct', [
    ('2PL', 5, 1.4, 8., True), ('2PL', 5, 1.4, -8., False),
    ('2PL', 5, 10., 8., True), ('3PL', 100, 10., 8., True),
    ('3PL', 100, 10., -8., False),
])
def test_eap_covers_likelihood_outside_prior_grid(model, n, a, b, correct):
    params = {'a': a, 'b': b, 'c': .25}
    nodes = np.linspace(-16, 16, 160001)
    c = 0 if model == '2PL' else .25
    z = D*a*(nodes-b)
    log_probability = np.logaddexp(np.log(c) if c else -np.inf, np.log1p(-c)-np.logaddexp(0, -z))
    log_incorrect = np.log1p(-c)-np.logaddexp(0, z)
    log_posterior = -nodes**2/2+n*(log_probability if correct else log_incorrect)
    weights = np.exp(log_posterior-log_posterior.max())
    weights /= weights.sum()
    expected = weights@nodes
    expected_sd = np.sqrt(weights@((nodes-expected)**2))
    actual = IRT.update_ability_eap([(params, correct)]*n, model=model)
    assert actual == pytest.approx((expected, expected_sd), abs=1e-7)
    if model == '2PL' and a == 1.4:
        assert actual[1] > .35
        assert IRT.stopping_reason(n, actual[1], 10) is None


def test_tiny_information_is_not_tied_with_an_inferior_item():
    bank = [{'id': 'less', 'irt_a': 1., 'irt_b': 0., 'irt_c': 0.},
            {'id': 'most', 'irt_a': 1., 'irt_b': 1., 'irt_c': 0.}]
    assert IRT.select_next_question(30., bank, rng=random.Random(1))['id'] == 'most'


@pytest.mark.parametrize('mean,std', [(0, 0), (0, -1), (math.nan, 1), (0, math.inf), (0, 1e-300)])
def test_invalid_prior(mean, std):
    with pytest.raises(ValueError):
        IRT.update_ability_eap([], mean, std)


def test_selection_fisher_excludes_answered_invalid_and_inactive():
    bank = [
        {'id': 'near', 'irt_a': .4, 'irt_b': 0, 'irt_c': .25},
        {'id': 'informative', 'irt_a': 2, 'irt_b': .3, 'irt_c': .25},
        {'id': 'done', 'irt_a': 3, 'irt_b': 0, 'irt_c': .25},
        {'id': 'bad', 'irt_a': -5, 'irt_b': 0, 'irt_c': 0},
        {'id': 'inactive', 'irt_a': 5, 'irt_b': 0, 'irt_c': 0, 'is_active': False},
    ]
    assert IRT.select_next_question(0, bank, answered_ids=['done'])['id'] == 'informative'
    assert IRT.select_next_question(0, []) is None


def test_random_ties_are_reproducible_with_injected_rng():
    bank = [{'id': str(i), 'irt_a': 1, 'irt_b': 0, 'irt_c': 0} for i in range(4)]
    rng = random.Random(12)
    ids = {IRT.select_next_question(0, bank, rng=rng)['id'] for _ in range(40)}
    assert ids == {'0', '1', '2', '3'}


@pytest.mark.parametrize('n,sd,remaining,expected', [
    (4, .2, 10, None), (5, .35, 10, 'PRECISION_REACHED'),
    (20, .7, 5, 'MAX_QUESTIONS'), (5, .8, 0, 'BANK_EXHAUSTED'),
    (3, .8, 0, 'BANK_EXHAUSTED'), (20, .2, 0, 'PRECISION_REACHED'),
])
def test_stopping(n, sd, remaining, expected):
    assert IRT.stopping_reason(n, sd, remaining) == expected


def test_stopping_configuration():
    with pytest.raises(ValueError):
        IRT.stopping_reason(5, .2, 2, min_questions=20, max_questions=5)
