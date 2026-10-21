import math
import numpy as np
from typing import List, Dict, Any, Tuple

class IRTEngine3PL:
    """
    Bộ động cơ toán học Item Response Theory (3-Parameter Logistic Model)
    Công thức: P(theta) = c + (1 - c) / (1 + exp(-1.7 * a * (theta - b)))
    """
    
    @staticmethod
    def probability(theta: float, a: float, b: float, c: float) -> float:
        """Xác suất học sinh có năng lực theta trả lời đúng câu hỏi có tham số (a, b, c)"""
        z = 1.7 * a * (theta - b)
        # Giới hạn giá trị z để tránh tràn số exp
        z = np.clip(z, -20.0, 20.0)
        p_star = 1.0 / (1.0 + np.exp(-z))
        return float(c + (1.0 - c) * p_star)

    @classmethod
    def fisher_information(cls, theta: float, a: float, b: float, c: float) -> float:
        """
        Lượng thông tin Fisher I(theta) của câu hỏi tại mức năng lực theta
        Câu hỏi có Fisher Information lớn nhất tại theta là câu hỏi mang lại nhiều thông tin nhất.
        """
        p = cls.probability(theta, a, b, c)
        if p <= c or p >= 1.0:
            return 0.0
        p_star = (p - c) / (1.0 - c)
        numerator = (1.7 * a)**2 * ((1.0 - p) / p) * (p_star**2)
        return float(numerator)

    @classmethod
    def select_next_question(
        cls, 
        current_theta: float, 
        candidate_questions: List[Dict[str, Any]]
    ) -> Dict[str, Any]:
        """
        Chọn câu hỏi tiếp theo tối đa hóa hàm thông tin Fisher I(theta)
        """
        best_q = None
        max_info = -1.0

        for q in candidate_questions:
            a = q.get("irt_a", 1.0)
            b = q.get("irt_b", 0.0)
            c = q.get("irt_c", 0.25)
            info = cls.fisher_information(current_theta, a, b, c)
            if info > max_info:
                max_info = info
                best_q = q

        return best_q if best_q else candidate_questions[0]

    @classmethod
    def update_ability_eap(
        cls, 
        interaction_history: List[Tuple[Dict[str, float], bool]],
        prior_mean: float = 0.0,
        prior_std: float = 1.0,
        num_quadrature_points: int = 41
    ) -> Tuple[float, float]:
        """
        Ước lượng năng lực học sinh theta bằng phương pháp Bayes EAP (Expected A Posteriori)
        Trả về: (theta_estimate, standard_error)
        """
        # Tạo lưới tích phân Gauss-Hermite hoặc lưới đều từ -4 đến +4
        nodes = np.linspace(-4.0, 4.0, num_quadrature_points)
        weights = (1.0 / (prior_std * np.sqrt(2 * np.pi))) * np.exp(-0.5 * ((nodes - prior_mean) / prior_std)**2)

        likelihood = np.ones_like(nodes)

        for params, is_correct in interaction_history:
            a, b, c = params["a"], params["b"], params["c"]
            p = np.array([cls.probability(theta_node, a, b, c) for theta_node in nodes])
            if is_correct:
                likelihood *= p
            else:
                likelihood *= (1.0 - p)

        posterior = likelihood * weights
        total_prob = np.sum(posterior)

        if total_prob <= 1e-12:
            return float(prior_mean), float(prior_std)

        normalized_posterior = posterior / total_prob
        eap_theta = np.sum(nodes * normalized_posterior)
        variance = np.sum(((nodes - eap_theta)**2) * normalized_posterior)
        standard_error = np.sqrt(variance)

        return float(eap_theta), float(standard_error)
