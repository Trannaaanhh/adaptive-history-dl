import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame} from '../../shell/src/components/WorkflowUI';
import NotebookWorkspace from './NotebookWorkspace';
import './StudentReviewPage.css';

export default function StudentReviewPage({onNavigate}:Pick<RemoteAppProps,'onNavigate'>){
  return <WorkflowFrame role="STUDENT" title="Thẻ ghi nhớ" onNavigate={onNavigate}>
    <div className="student-deck-workspace"><NotebookWorkspace initialTab="cards" cardsOnly/></div>
  </WorkflowFrame>;
}
