/** Live API adapter; runtime data always comes from the authenticated API. */
export {notificationsApi, navigateNotification} from './notifications';
export {notificationCountStore,activeNotificationWorkspace} from './notificationStore';
import type {ApiError as ApiErrorShape,DemoAccount,GraphEdge,GraphNode,KnowledgeGraph,Period,RelationType,TopicDetail,TopicLearningProgress,UserRole} from '../shared-types/index';
import {API_BASE_URL,tokenStorage,authorizedFetch} from '../shared-types/apiClient';
export class ApiError extends Error implements ApiErrorShape{
 status:403|404|409|422;
 constructor(status:ApiError['status'],message:string){super(message);this.name='ApiError';this.status=status;}
}
// Compatibility hooks only; authorization always uses the signed-in user's JWT.
export function setRoleProvider(_provider:()=>UserRole):void{}
export function setCurrentRole(_role:UserRole):void{}
export function resetRoleProvider():void{}
function assertTeacher(){if(!['TEACHER','ADMIN'].includes(tokenStorage.getUser()?.role||''))throw new ApiError(403,'Cần đăng nhập tài khoản giáo viên hoặc quản trị viên.');}
function invalid(message:string):never{throw new ApiError(422,message);}
function jsonBody(value:unknown){return JSON.stringify(value);}
async function requestApi<T>(path:string,init:RequestInit={}):Promise<T>{
 const headers=new Headers(init.headers);
 if(init.body!==undefined)headers.set('Content-Type','application/json');
 const token=tokenStorage.getAccessToken();if(token)headers.set('Authorization','Bearer '+token);
 const response=await authorizedFetch('/api/v1'+path,{...init,headers});
 if(response.status===204)return undefined as T;
 const data=await response.json().catch(()=>null);
 if(!response.ok){const message=typeof data?.detail==='string'?data.detail:'Yêu cầu API thất bại ('+response.status+').';if([403,404,409,422].includes(response.status))throw new ApiError(response.status as ApiError['status'],message);throw Error(message);}
 return data as T;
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

/** @deprecated Runtime demo accounts are disabled. */
export async function getDemoAccount(_role:'STUDENT'|'TEACHER'):Promise<DemoAccount>{throw new ApiError(404,'Tài khoản demo không được cung cấp trong ứng dụng.');}
export async function getStudentTopicProgress(studentId:string,options:{period_id?:string}={}):Promise<TopicLearningProgress[]>{
 if(tokenStorage.getUser()?.id!==studentId)throw new ApiError(403,'Chỉ được xem tiến độ của tài khoản đang đăng nhập.');
 const graph=await requestApi<{nodes:(GraphNode&{mastery_score?:number|null;learning_state?:string})[]}>('/topics/graph-with-mastery');
 return graph.nodes.filter(n=>!options.period_id||n.period_id===options.period_id).map(n=>({student_id:studentId,topic_id:n.id,
 completion_percent:n.mastery_score==null?null:Math.round(n.mastery_score*100),
 status:n.learning_state==='LOCKED'?'locked':n.mastery_score==null?'unassessed':n.mastery_score>=.8?'mastered':n.mastery_score>=.6?'review':'reinforce'}));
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
  return requestApi<GraphEdge>('/topics/relations', { method: 'POST', body: jsonBody({source_topic_id:input.source,target_topic_id:input.target,relation_type:input.relation_type,min_mastery_required:input.min_mastery_required,description:input.description}) });
}

export async function updateRelation(id: string, input: RelationInput): Promise<GraphEdge> {
  assertTeacher();
  return requestApi<GraphEdge>(`/topics/relations/${encodeURIComponent(id)}`, { method: 'PUT', body: jsonBody({source_topic_id:input.source,target_topic_id:input.target,relation_type:input.relation_type,min_mastery_required:input.min_mastery_required,description:input.description}) });
}

export async function deleteRelation(id: string): Promise<void> {
  assertTeacher();
  await requestApi<void>(`/topics/relations/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/** Runtime resets are disabled; restoration is an explicit database operation. */
export async function resetData(): Promise<void> {
  assertTeacher();
  throw new ApiError(403,'Khôi phục dữ liệu phải dùng công cụ quản trị; ứng dụng không tự đặt lại dữ liệu.');
}
