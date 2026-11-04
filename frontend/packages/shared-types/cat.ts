export type CATStopReason = 'PRECISION_REACHED' | 'MAX_QUESTIONS' | 'BANK_EXHAUSTED' | 'USER_FINISHED' | 'MANUAL_FINISH';
export interface CATConfig {
  irt_model: '2PL' | '3PL';
  min_questions: number;
  max_questions: number;
  precision_threshold: number;
  grade?:number|null;
  textbook?:string|null;
}
export interface CATItem {
  id: string;
  content: string;
  difficulty_level: string;
  options: { id: string; option_key: string; content: string }[];
}
export interface CATSessionState {
  session_id: string;
  step_number: number;
  current_theta: number | null;
  posterior_sd: number | null;
  standard_error: number | null;
  total_questions_answered: number;
  status: 'IN_PROGRESS' | 'COMPLETED';
  question: CATItem | null;
  is_completed: boolean;
  stop_reason: CATStopReason | null;
  precision_reached: boolean;
  config: CATConfig;
  topic_id: string | null;
  engine_version: string;
}
export interface CATSubmitResponse {
  is_correct: null;
  explanation: null;
  new_theta_estimate: number | null;
  posterior_sd: number | null;
  is_finished: boolean;
  next_question: CATItem | null;
  stop_reason: CATStopReason | null;
  precision_reached: boolean;
  total_questions_answered: number;
  session: CATSessionState;
}
export interface CATResult {
  session: CATSessionState;
  started_at: string;
  completed_at: string | null;
  correct_count: number;
  total_response_time_seconds: number;
  items: {
    step_number: number;
    question: CATItem;
    topic_title: string | null;
    selected_option_id: string | null;
    correct_option_id: string;
    is_correct: boolean;
    explanation: string | null;
    response_time_seconds: number;
    theta: number;
    posterior_sd: number;
    irt_parameters: { a: number; b: number; c: number; model: '2PL' | '3PL'; status: 'ASSUMED' | 'CALIBRATED' };
  }[];
}
