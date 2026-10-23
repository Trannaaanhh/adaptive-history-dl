import React from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import ProfileSecurityPage from './ProfileSecurityPage';
import KnowledgeMapPage from './KnowledgeMapPage';
import LessonDetailPage from './LessonDetailPage';
import CatExamPage from './CatExamPage';
import CatResultPage from './CatResultPage';
import ReviewThreeMinPage from './ReviewThreeMinPage';
import ArtifactScannerPage from './ArtifactScannerPage';
import HistoryChatPage from './HistoryChatPage';
import StudyNotebookPage from './StudyNotebookPage';
import AssignmentsProgressPage from './AssignmentsProgressPage';

export default function PortalApp({role='STUDENT',activeTab='map',onNavigate}: Partial<RemoteAppProps>) {
const topicIdFromUrl = new URLSearchParams(window.location.search).get('topicId')?.trim();
const catView = new URLSearchParams(window.location.search).get('catView');
if (role === 'STUDENT' && activeTab === 'map' && catView === 'exam') return <CatExamPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'map' && catView === 'result') return <CatResultPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'profile') return <ProfileSecurityPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'map' && topicIdFromUrl) return <LessonDetailPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'map') return <KnowledgeMapPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'lessons') return <LessonDetailPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'cat') return <CatExamPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'cat-result' || activeTab === 'result')) return <CatResultPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'assignments' || activeTab === 'progress' || activeTab === 'tasks' || activeTab === 'homework' || activeTab === 'cat-progress')) return <AssignmentsProgressPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'review' || activeTab === 'review-3min')) return <ReviewThreeMinPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'scanner' || activeTab === 'scan')) return <ArtifactScannerPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'chat' || activeTab === 'tutor' || activeTab === 'companion')) return <HistoryChatPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'notebook' || activeTab === 'notes')) return <StudyNotebookPage onNavigate={onNavigate} />;
return <div data-remote="mfe-portal">Tính năng này sẽ được phát triển ở các tuần tiếp theo.</div>;
}
