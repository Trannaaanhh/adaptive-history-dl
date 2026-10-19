import type {
  ApiError as ApiErrorShape,
  DemoAccount,
  GraphEdge,
  GraphNode,
  KnowledgeGraph,
  Period,
  RelationType,
  TopicDetail,
  TopicLearningProgress,
  UserRole,
} from '../shared-types/index';
import { getStore, resetStore, setStore } from './store';
import demoAccountsSeed from './data/demo-accounts.json';
import demoLearningProgressSeed from './data/demo-learning-progress.json';

export class ApiError extends Error implements ApiErrorShape {
  status: 403 | 404 | 409 | 422;

  constructor(status: ApiError['status'], message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type RoleProvider = () => UserRole;
let roleProvider: RoleProvider = () => 'STUDENT';
const API_ROOT = typeof window !== 'undefined' && window.location.hostname === '127.0.0.1'
  ? 'http://127.0.0.1:8000/api/v1'
  : 'http://localhost:8000/api/v1';
const accessTokens = new Map<UserRole, string>();

/** Connects the existing shell/auth role without introducing a new login flow. */
export function setRoleProvider(provider: RoleProvider): void {
  roleProvider = provider;
}

export function setCurrentRole(role: UserRole): void {
  roleProvider = () => role;
}

export function resetRoleProvider(): void {
  roleProvider = () => 'STUDENT';
}

function assertTeacher(): void {
  if (roleProvider() !== 'TEACHER') {
    throw new ApiError(403, 'Bạn không có quyền thực hiện thao tác này.');
  }
}

async function accessToken(): Promise<string> {
  const role = roleProvider();
  const cached = accessTokens.get(role);
  if (cached) return cached;
  const credentials = role === 'TEACHER'
    ? { username: 'giaovien1', password: 'secret' }
    : { username: 'hocsinh1', password: 'secret' };
  const response = await fetch(`${API_ROOT}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(credentials),
  });
  const result = await response.json() as { access_token?: string; detail?: string };
  if (!response.ok || !result.access_token) throw new Error(result.detail || 'Không thể xác thực tài khoản demo với core-service.');
  accessTokens.set(role, result.access_token);
  return result.access_token;
}

async function requestApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined) headers.set('Content-Type', 'application/json');
  if (roleProvider() === 'TEACHER' && !path.endsWith('/auth/login')) {
    headers.set('Authorization', `Bearer ${await accessToken()}`);
  }
  const response = await fetch(`${API_ROOT}${path}`, { ...init, headers });
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null) as { detail?: unknown; field?: string } | null;
  if (!response.ok) {
    const detail = typeof payload?.detail === 'string'
      ? payload.detail
      : Array.isArray(payload?.detail) && typeof payload.detail[0]?.msg === 'string'
        ? payload.detail[0].msg
        : `Yêu cầu core-service thất bại (${response.status}).`;
    if ([403, 404, 409, 422].includes(response.status)) throw new ApiError(response.status as ApiError['status'], detail);
    throw new Error(detail);
  }
  return payload as T;
}

function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}

function notFound(entity: string): never {
  throw new ApiError(404, `Không tìm thấy ${entity}.`);
}

function invalid(message: string): never {
  throw new ApiError(422, message);
}

function duplicate(message: string): never {
  throw new ApiError(409, message);
}

function requireText(value: unknown, max: number, label: string): asserts value is string {
  if (typeof value !== 'string' || !value.trim()) invalid(`${label} là bắt buộc.`);
  if (value.length > max) invalid(`${label} không được vượt quá ${max} ký tự.`);
}

function optionalText(value: unknown, max: number, label: string): void {
  if (value !== undefined && value !== null && typeof value !== 'string') invalid(`${label} không hợp lệ.`);
  if (typeof value === 'string' && value.length > max) invalid(`${label} không được vượt quá ${max} ký tự.`);
}

function requireInteger(value: unknown, label: string): asserts value is number {
  if (!Number.isInteger(value)) invalid(`${label} phải là số nguyên.`);
}

function requireTopic(id: string): TopicDetail {
  const topic = getStore().topics.find((item) => item.id === id);
  if (!topic) return notFound('chủ đề');
  return topic;
}

function requirePeriod(id: string): Period {
  const period = getStore().periods.find((item) => item.id === id);
  if (!period) return notFound('thời kỳ');
  return period;
}

function makeId(prefix: string): string {
  const randomUUID = globalThis.crypto?.randomUUID?.bind(globalThis.crypto);
  return `${prefix}_${randomUUID ? randomUUID() : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`}`;
}

export interface PeriodInput {
  name: string;
  slug: string;
  start_year: number;
  end_year: number;
  description?: string | null;
  order_index?: number;
}

export interface TopicInput {
  code: string;
  title: string;
  period_id: string;
  summary: string;
  content_markdown?: string | null;
  event_date?: string | null;
  location?: string | null;
  coordinate_x?: number;
  coordinate_y?: number;
}

export interface RelationInput {
  source: string;
  target: string;
  relation_type: RelationType;
  min_mastery_required?: number;
  description?: string | null;
}

const relationTypes: RelationType[] = ['PREREQUISITE'];

function validatePeriod(input: PeriodInput): void {
  requireText(input.name, 150, 'Tên thời kỳ');
  requireText(input.slug, 150, 'Slug');
  requireInteger(input.start_year, 'Năm bắt đầu');
  requireInteger(input.end_year, 'Năm kết thúc');
  if (input.start_year > input.end_year) invalid('Năm kết thúc không được nhỏ hơn năm bắt đầu.');
  if (input.order_index !== undefined) requireInteger(input.order_index, 'Thứ tự');
  optionalText(input.description, Number.MAX_SAFE_INTEGER, 'Mô tả');
}

function validateTopic(input: TopicInput): void {
  requireText(input.title, 200, 'Tên chủ đề');
  requireText(input.code, 50, 'Mã chủ đề');
  requireText(input.summary, Number.MAX_SAFE_INTEGER, 'Tóm tắt');
  if (!input.period_id || typeof input.period_id !== 'string') invalid('Thời kỳ là bắt buộc.');
  requirePeriod(input.period_id);
  optionalText(input.event_date, 50, 'Thời gian');
  optionalText(input.location, 150, 'Địa điểm');
  optionalText(input.content_markdown, Number.MAX_SAFE_INTEGER, 'Nội dung');
  for (const [value, label] of [[input.coordinate_x, 'Tọa độ X'], [input.coordinate_y, 'Tọa độ Y']] as const) {
    if (value !== undefined && !Number.isFinite(value)) invalid(`${label} không hợp lệ.`);
  }
}

function validateRelation(input: RelationInput): void {
  if (!input.source || typeof input.source !== 'string') invalid('Chủ đề nguồn là bắt buộc.');
  if (!input.target || typeof input.target !== 'string') invalid('Chủ đề đích là bắt buộc.');
  requireTopic(input.source);
  requireTopic(input.target);
  if (input.source === input.target) invalid('Không thể tạo quan hệ từ một chủ đề đến chính nó.');
  if (!relationTypes.includes(input.relation_type)) invalid('Loại quan hệ không hợp lệ.');
  const mastery = input.min_mastery_required ?? 0.6;
  if (!Number.isFinite(mastery) || mastery < 0 || mastery > 1) invalid('Mức độ yêu cầu phải nằm trong khoảng từ 0 đến 1.');
  optionalText(input.description, Number.MAX_SAFE_INTEGER, 'Mô tả quan hệ');
}

function assertUniquePeriod(slug: string, exceptId?: string): void {
  if (getStore().periods.some((period) => period.slug === slug && period.id !== exceptId)) {
    duplicate('Slug thời kỳ đã tồn tại.');
  }
}

function assertUniqueTopicCode(code: string, exceptId?: string): void {
  if (getStore().topics.some((topic) => topic.code === code && topic.id !== exceptId)) {
    duplicate('Mã chủ đề đã tồn tại.');
  }
}

function assertUniqueRelation(source: string, target: string, exceptId?: string): void {
  if (getStore().relations.some((edge) => edge.source === source && edge.target === target && edge.id !== exceptId)) {
    duplicate('Quan hệ giữa hai chủ đề này đã tồn tại.');
  }
}

function assertNoCycle(source: string, target: string, excludedEdgeId?: string): void {
  const { relations } = getStore();
  const adjacency = new Map<string, string[]>();
  for (const edge of relations) {
    if (edge.id === excludedEdgeId) continue;
    const targets = adjacency.get(edge.source) ?? [];
    targets.push(edge.target);
    adjacency.set(edge.source, targets);
  }

  const visited = new Set<string>();
  const visiting = new Set<string>();
  const reachesSource = (node: string): boolean => {
    if (node === source) return true;
    if (visiting.has(node) || visited.has(node)) return false;
    visiting.add(node);
    for (const next of adjacency.get(node) ?? []) {
      if (reachesSource(next)) return true;
    }
    visiting.delete(node);
    visited.add(node);
    return false;
  };

  if (reachesSource(target)) {
    invalid('Không thể tạo quan hệ vì gây ra chu trình lặp trong cây tri thức.');
  }
}

function graphNode(topic: TopicDetail): GraphNode {
  return {
    id: topic.id,
    code: topic.code,
    title: topic.title,
    period_id: topic.period_id,
    coordinate_x: topic.coordinate_x,
    coordinate_y: topic.coordinate_y,
  };
}

export async function listPeriods(): Promise<Period[]> {
  return requestApi<Period[]>('/topics/periods');
}

export async function createPeriod(input: PeriodInput): Promise<Period> {
  assertTeacher();
  return requestApi<Period>('/topics/periods', { method: 'POST', body: jsonBody(input) });
}

export async function updatePeriod(id: string, input: PeriodInput): Promise<Period> {
  assertTeacher();
  return requestApi<Period>(`/topics/periods/${encodeURIComponent(id)}`, { method: 'PUT', body: jsonBody(input) });
}

export async function deletePeriod(id: string): Promise<void> {
  assertTeacher();
  await requestApi<void>(`/topics/periods/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function listTopics(options: { period_id?: string } = {}): Promise<GraphNode[]> {
  const query = options.period_id ? `?period_id=${encodeURIComponent(options.period_id)}` : '';
  return requestApi<GraphNode[]>(`/topics${query}`);
}

export async function getTopic(id: string): Promise<TopicDetail> {
  return requestApi<TopicDetail>(`/topics/${encodeURIComponent(id)}`);
}

/** Returns a frontend-only demo profile; replace with the account endpoint when available. */
export async function getDemoAccount(role: 'STUDENT' | 'TEACHER'): Promise<DemoAccount> {
  const account = (demoAccountsSeed as DemoAccount[]).find((item) => item.role === role);
  if (!account) return notFound('tài khoản demo');
  return { ...account };
}

/** Returns seeded illustrative progress for the demo student, filtered to topics that still exist. */
export async function getStudentTopicProgress(
  studentId: string,
  options: { period_id?: string } = {},
): Promise<TopicLearningProgress[]> {
  const store = getStore();
  const topicIds = new Set(store.topics
    .filter((topic) => !options.period_id || topic.period_id === options.period_id)
    .map((topic) => topic.id));
  return (demoLearningProgressSeed as TopicLearningProgress[])
    .filter((item) => item.student_id === studentId && topicIds.has(item.topic_id))
    .map((item) => ({ ...item }));
}

export async function createTopic(input: TopicInput): Promise<TopicDetail> {
  assertTeacher();
  return requestApi<TopicDetail>('/topics', { method: 'POST', body: jsonBody(input) });
}

export async function updateTopic(id: string, input: TopicInput): Promise<TopicDetail> {
  assertTeacher();
  return requestApi<TopicDetail>(`/topics/${encodeURIComponent(id)}`, { method: 'PUT', body: jsonBody(input) });
}

export async function deleteTopic(id: string): Promise<void> {
  assertTeacher();
  await requestApi<void>(`/topics/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function updateTopicPosition(id: string, x: number, y: number): Promise<GraphNode> {
  assertTeacher();
  if (!Number.isFinite(x) || !Number.isFinite(y)) invalid('Tọa độ chủ đề không hợp lệ.');
  return requestApi<GraphNode>(`/topics/${encodeURIComponent(id)}/position`, {
    method: 'PATCH', body: jsonBody({ coordinate_x: x, coordinate_y: y }),
  });
}

export async function getGraph(options: { period_id?: string } = {}): Promise<KnowledgeGraph> {
  const query = options.period_id ? `?period_id=${encodeURIComponent(options.period_id)}` : '';
  return requestApi<KnowledgeGraph>(`/topics/graph${query}`);
}

export async function listRelations(): Promise<GraphEdge[]> {
  return requestApi<GraphEdge[]>('/topics/relations');
}

export async function createRelation(input: RelationInput): Promise<GraphEdge> {
  assertTeacher();
  return requestApi<GraphEdge>('/topics/relations', { method: 'POST', body: jsonBody(input) });
}

export async function updateRelation(id: string, input: RelationInput): Promise<GraphEdge> {
  assertTeacher();
  return requestApi<GraphEdge>(`/topics/relations/${encodeURIComponent(id)}`, { method: 'PUT', body: jsonBody(input) });
}

export async function deleteRelation(id: string): Promise<void> {
  assertTeacher();
  await requestApi<void>(`/topics/relations/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/** Restores the original seed data (currently empty until step 2). */
export async function resetData(): Promise<void> {
  assertTeacher();
  resetStore();
}
