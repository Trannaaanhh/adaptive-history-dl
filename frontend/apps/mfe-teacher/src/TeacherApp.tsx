import React from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import QuestionBankPage from './QuestionBankPage';
import TeacherAiAssistantPage from './TeacherAiAssistantPage';
import TeacherClassAssignmentPage from './TeacherClassAssignmentPage';
import TeacherMediaLibraryPage from './TeacherMediaLibraryPage';
import TeacherClassOverviewPage from './TeacherClassOverviewPage';
import TeacherKnowledgeGraphPage from './TeacherKnowledgeGraphPage';
import CurriculumApp from './App';

export default function TeacherApp({
  role = 'TEACHER',
  activeTab = 'classes',
  onNavigate,
  currentUser,
  onLogout,
}: Partial<RemoteAppProps>) {
  if (
    role === 'TEACHER' &&
    (activeTab === 'classes' ||
      activeTab === 'overview' ||
      activeTab === 'heatmap' ||
      activeTab === 'report' ||
      activeTab === 'reports' ||
      activeTab === 'bao-cao' ||
      activeTab === 'tong-quan')
  ) {
    return <TeacherClassOverviewPage onNavigate={onNavigate} />;
  }

  if (
    role === 'TEACHER' &&
    (activeTab === 'assignments' ||
      activeTab === 'assign' ||
      activeTab === 'assignment' ||
      activeTab === 'lop-hoc')
  ) {
    return <TeacherClassAssignmentPage onNavigate={onNavigate} />;
  }

  if (
    role === 'TEACHER' &&
    (activeTab === 'questions' || activeTab === 'bank' || activeTab === 'question-bank')
  ) {
    return <QuestionBankPage onNavigate={onNavigate} />;
  }

  if (
    role === 'TEACHER' &&
    (activeTab === 'ai-assistant' ||
      activeTab === 'assistant' ||
      activeTab === 'ai' ||
      activeTab === 'tutor' ||
      activeTab === 'tro-ly')
  ) {
    return <TeacherAiAssistantPage onNavigate={onNavigate} />;
  }

  if (
    role === 'TEACHER' &&
    (activeTab === 'media' || activeTab === 'library' || activeTab === 'tu-lieu')
  ) {
    return <TeacherMediaLibraryPage onNavigate={onNavigate} />;
  }

  if (
    role === 'TEACHER' &&
    (activeTab === 'dag' ||
      activeTab === 'editor' ||
      activeTab === 'curriculum' ||
      activeTab === 'knowledge-graph' ||
      activeTab === 'cay-su-kien')
  ) {
    return <CurriculumApp role={role} activeTab={activeTab} onNavigate={onNavigate} />;
  }

  return <TeacherClassOverviewPage onNavigate={onNavigate} />;
}
