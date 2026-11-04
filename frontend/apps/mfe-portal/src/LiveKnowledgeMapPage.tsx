import {useMemo,useState} from 'react';
import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame,useData,Load} from '../../shell/src/components/WorkflowUI';
import StudentKnowledgeCanvas from './StudentKnowledgeCanvas';
import {normalizeMapTopics,type MapTopicInput,type MapEdgeInput} from './knowledgeGraph';
import LiveRecommendation from './LiveRecommendation';
import './css/KnowledgeMapPage.css';
import './css/LiveKnowledgeMap.css';
export default function LiveKnowledgeMapPage({onNavigate}:Pick<RemoteAppProps,'onNavigate'>){
 const graph=useData<{nodes:MapTopicInput[];edges:MapEdgeInput[]}>('/api/v1/topics/graph-with-mastery');const[selected,setSelected]=useState(()=>new URLSearchParams(location.search).get('topicId')||localStorage.getItem('ah_selected_topic_id')||'');const topics=useMemo(()=>normalizeMapTopics(graph.data?.nodes||[]),[graph.data]);const chosen=topics.find(t=>t.id===selected);
 function open(tab:string){if(chosen){localStorage.setItem('ah_selected_topic_id',chosen.id);const u=new URL(location.href);u.searchParams.set('topicId',chosen.id);u.searchParams.delete('catView');history.replaceState(null,'',u);}onNavigate?.(tab);}
 return <WorkflowFrame role="STUDENT" title="Bản đồ tri thức cá nhân" onNavigate={onNavigate}><Load {...graph}/><p>Chọn một chủ đề để đọc bài, kiểm tra kiến thức hoặc ôn tập. Chủ đề chưa đánh giá chưa có điểm; mức độ nắm bài hiện là kết quả mô hình thử nghiệm.</p>{graph.data&&<div className="live-map-canvas"><StudentKnowledgeCanvas key={JSON.stringify(graph.data)} topics={topics} relations={graph.data.edges} selectedId={selected} onSelect={setSelected}/></div>}{graph.data?.nodes.length===0&&<p>Chưa có chủ đề.</p>}{chosen&&<section><h3>{chosen.title}</h3><p>{chosen.mastery==null?'Chưa đánh giá':chosen.mastery+'%'}</p><button onClick={()=>open('library')}>Tìm bài đọc đã duyệt</button><button onClick={()=>open('cat')}>Kiểm tra kiến thức</button><button onClick={()=>open('review')}>Ôn tập</button></section>}<LiveRecommendation onNavigate={onNavigate} onReady={graph.refresh}/></WorkflowFrame>;
}
