import {useState} from 'react';
import NavigationDropdown from '../../shell/src/components/NavigationDropdown';
import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame} from '../../shell/src/components/WorkflowUI';
import NotebookWorkspace from './NotebookWorkspace';
import LiveReviewPage from './LiveReviewPage';
import './StudentReviewPage.css';

type View='cards'|'questions';
export default function StudentReviewPage({onNavigate}:Pick<RemoteAppProps,'onNavigate'>){
 const [view,setView]=useState<View>('cards');
 return <WorkflowFrame role="STUDENT" title="Ôn tập" onNavigate={onNavigate}>
  <NavigationDropdown label="Cách ôn tập" activeKey={view} items={[{key:'cards',label:'Thẻ nhớ'},{key:'questions',label:'Kiểm tra kiến thức'}]} onSelect={key=>{if(key==='cards'||key==='questions')setView(key);}}/>
  {view==='cards'&&<NotebookWorkspace initialTab="cards" cardsOnly/>}
  {view==='questions'&&<><LiveReviewPage embedded onNavigate={onNavigate}/></>}
 </WorkflowFrame>;
}
