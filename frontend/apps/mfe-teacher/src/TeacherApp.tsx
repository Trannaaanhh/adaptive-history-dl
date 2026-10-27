import React from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import QuestionBankPage from './QuestionBankPage';
import TeacherAiAssistantPage from './TeacherAiAssistantPage';
import TeacherClassAssignmentPage from './TeacherClassAssignmentPage';
import TeacherMediaLibraryPage from './TeacherMediaLibraryPage';
import TeacherClassOverviewPage from './TeacherClassOverviewPage';
import TeacherKnowledgeGraphPage from './TeacherKnowledgeGraphPage';

export default function TeacherApp({
  role = 'TEACHER',
  activeTab = 'report',
  onNavigate,
  currentUser,
  onLogout,
}: Partial<RemoteAppProps>) {
  if (
    role === 'TEACHER' &&
    (activeTab === 'report' ||
      activeTab === 'reports' ||
      activeTab === 'classes' ||
      activeTab === 'overview' ||
      activeTab === 'heatmap' ||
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
    (activeTab === 'questions' || activeTab === 'bank' || activeTab === 'question-bank' || activeTab === 'cau-hoi')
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
    (activeTab === 'drag' ||
      activeTab === 'dag' ||
      activeTab === 'editor' ||
      activeTab === 'curriculum' ||
      activeTab === 'knowledge-graph' ||
      activeTab === 'su-kien' ||
      activeTab === 'cay-su-kien')
  ) {
    return <TeacherKnowledgeGraphPage onNavigate={onNavigate} currentUser={currentUser} />;
  }

  return <TeacherClassOverviewPage onNavigate={onNavigate} />;
}
