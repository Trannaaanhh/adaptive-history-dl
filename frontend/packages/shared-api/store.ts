import type { GraphEdge, Period, TopicDetail } from '../shared-types/index';
import periodsSeed from './data/periods.json';
import topicsSeed from './data/topics.json';
import relationsSeed from './data/relations.json';

export interface KnowledgeStore {
  periods: Period[];
  topics: TopicDetail[];
  relations: GraphEdge[];
}

export const STORAGE_KEY = 'history-kg-v3';

const initialData: KnowledgeStore = {
  periods: periodsSeed as Period[],
  topics: topicsSeed as TopicDetail[],
  relations: relationsSeed as GraphEdge[],
};
let memoryStore: KnowledgeStore = clone(initialData);

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function storage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

function normalize(value: unknown): KnowledgeStore | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<KnowledgeStore>;
  if (!Array.isArray(candidate.periods) || !Array.isArray(candidate.topics) || !Array.isArray(candidate.relations)) return null;
  return {
    periods: candidate.periods as Period[],
    topics: candidate.topics as TopicDetail[],
    relations: candidate.relations as GraphEdge[],
  };
}

export function getStore(): KnowledgeStore {
  const local = storage();
  if (!local) return clone(memoryStore);

  try {
    const saved = local.getItem(STORAGE_KEY);
    if (saved !== null) {
      const parsed = normalize(JSON.parse(saved));
      if (parsed) {
        memoryStore = parsed;
        return clone(parsed);
      }
    }
    local.setItem(STORAGE_KEY, JSON.stringify(initialData));
  } catch {
    // Fall back to in-memory data when browser storage is unavailable or invalid.
  }
  memoryStore = clone(initialData);
  return clone(memoryStore);
}

export function setStore(next: KnowledgeStore): void {
  memoryStore = clone(next);
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(memoryStore));
  } catch {
    // Keep the current session usable if storage is disabled or full.
  }
}

export function resetStore(): KnowledgeStore {
  memoryStore = clone(initialData);
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(initialData));
  } catch {
    // Reset still applies to in-memory data if browser storage cannot be written.
  }
  return clone(memoryStore);
}
