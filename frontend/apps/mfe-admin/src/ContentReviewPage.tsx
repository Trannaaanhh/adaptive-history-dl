import VisualAssetManager from '../../mfe-portal/src/VisualAssetManager';
import BulkReviewPanel from './BulkReviewPanel';
import {statusLabel} from '../../shell/src/components/SchoolContext';
import {useEffect,useState} from 'react';
import {type RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame,useData,Load} from '../../shell/src/components/WorkflowUI';
export default function ContentReviewPage({onNavigate,view}:Pick<RemoteAppProps,'onNavigate'>&{view?:'questions'|'images'}){
 const getLegacyView=():'questions'|'documents'=>new URLSearchParams(window.location.search).has('questionId')?'questions':'documents';
 const[legacyView,setLegacyView]=useState(getLegacyView);
 useEffect(()=>{if(view)return;const sync=()=>setLegacyView(getLegacyView());window.addEventListener('ah-notification-navigation',sync);return()=>window.removeEventListener('ah-notification-navigation',sync);},[view]);
 const section=view||legacyView;
 const status=useData<{questions_by_status:Record<string,number>;documents_by_status:Record<string,number>;questions_without_author:number;note:string}>(section==='documents'?'/api/v1/admin/content-status':null);
 const[reviewVersion,setReviewVersion]=useState(0);const refresh=()=>{setReviewVersion(v=>v+1);status.refresh();};
 return <WorkflowFrame role="ADMIN" title="Duyệt nguồn và ngân hàng câu hỏi" onNavigate={onNavigate}>{section==='images'&&<VisualAssetManager admin embedded/>}{section!=='images'&&<BulkReviewPanel key={section} kind={section} version={reviewVersion} onChanged={refresh} showHeading={false}/>}{section==='documents'&&status.data&&<details><summary>Tình trạng dữ liệu thực tế</summary><Load {...status}/><p>{status.data.note}</p><p>Câu chưa ghi nhận tác giả: {status.data.questions_without_author}. Nội dung cũ cần kiểm tra nguồn trước khi duyệt.</p>{Object.entries(status.data.questions_by_status).map(([k,v])=><p key={k}>{statusLabel(k)}: {v} câu</p>)}<p>Đánh giá mức độ nắm bài đang ở chế độ thử nghiệm.</p></details>}</WorkflowFrame>;
}
