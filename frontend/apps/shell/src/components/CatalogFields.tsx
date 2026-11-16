import {useEffect,useRef,useState,useId} from 'react';
import {apiFetch} from '@adaptive-history/shared-types';
import {useData} from './WorkflowUI';
import CatalogCombobox from './CatalogCombobox';

type Catalog={document_classification?:{stages:string[];kinds:string[]};books:{value:string;label:string}[];topics:{id:string;title:string;period_id:string}[];periods:{id:string;name:string}[]};

export function BookField({name='textbook',value,defaultValue='',onChange,required=true}:{name?:string;value?:string;defaultValue?:string;onChange?:(s:string)=>void;required?:boolean}) {
  const catalog=useData<Catalog>('/api/v1/catalog');
  const[local,setLocal]=useState(defaultValue),current=value??local;
  const selected=catalog.data?.books.find(book=>book.value===current);
  const setValue=(next:string)=>{setLocal(next);onChange?.(next);};
  const update=(text:string)=>{const book=catalog.data?.books.find(book=>book.value===text)??catalog.data?.books.find(book=>book.label===text);setValue(book?.value??text);};
  return <>
    <input name={name} type="hidden" value={current.trim()}/>
    <CatalogCombobox label="Bộ sách" value={selected?.label??current} selectedValue={selected?.value}
      options={catalog.data?.books||[]} onInput={update} onSelect={option=>setValue(option.value)}
      maxLength={120} required={required} placeholder="Nhập hoặc chọn bộ sách"/>
    {catalog.error&&<small role="alert">Không tải được bộ sách. <button type="button" onClick={catalog.refresh}>Thử lại</button></small>}
  </>;
}

export function TopicField() {
  const catalog=useData<Catalog>('/api/v1/catalog'),input=useRef<HTMLInputElement>(null);
  const[title,setTitle]=useState(''),[chosen,setChosen]=useState(''),[period,setPeriod]=useState('');
  const[adding,setAdding]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{input.current?.setCustomValidity(chosen?'':'Chọn chủ đề hoặc thêm mới.');},[chosen,title]);
  function typeTitle(text:string) {
    setTitle(text);setError('');
    const matches=catalog.data?.topics.filter(topic=>topic.title.toLocaleLowerCase('vi')===text.trim().toLocaleLowerCase('vi'))||[];
    setChosen(matches.length===1?matches[0].id:'');
    if(matches.length===1)setAdding(false);
  }
  async function create() {
    setBusy(true);setError('');
    try {
      const row=await apiFetch<{id:string;title:string}>('/api/v1/catalog/topics',{method:'POST',body:JSON.stringify({title:title.trim(),period_id:period})});
      setChosen(row.id);setTitle(row.title);setAdding(false);catalog.refresh();
    } catch(error) {setError(error instanceof Error?error.message:'Không thêm được chủ đề');}
    finally {setBusy(false);}
  }
  return <div className="catalog-topic-field">
    <label>Chủ đề<CatalogCombobox label="Chủ đề" inputRef={input} value={title} selectedValue={chosen}
      options={catalog.data?.topics.map(topic=>({value:topic.id,label:topic.title,description:catalog.data?.periods.find(period=>period.id===topic.period_id)?.name}))||[]}
      onInput={typeTitle} onSelect={option=>{setChosen(option.value);setTitle(option.label);setAdding(false);setError('');}}
      required placeholder="Nhập hoặc chọn chủ đề"/></label>
    <input type="hidden" name="topic_id" value={chosen}/>
    {!!title.trim()&&!chosen&&<div className="catalog-topic-actions"><button type="button" aria-expanded={adding} onClick={()=>setAdding(!adding)}>Thêm chủ đề</button></div>}
    {adding&&<div className="catalog-topic-create">
      <label>Thời kỳ<select value={period} onChange={event=>setPeriod(event.target.value)} required>
        <option value="">Chọn thời kỳ</option>{catalog.data?.periods.map(period=><option key={period.id} value={period.id}>{period.name}</option>)}
      </select></label>
      <button type="button" disabled={busy||!period||!title.trim()} onClick={()=>void create()}>{busy?'Đang lưu…':'Lưu chủ đề'}</button>
    </div>}
    {(error||catalog.error)&&<p role="alert">{error||'Không tải được chủ đề.'}{catalog.error&&<button type="button" onClick={catalog.refresh}>Thử lại</button>}</p>}
  </div>;
}


/** Reuse the server catalog for both initial upload and legacy document editing. */
export function DocumentClassificationFields({stage='',kind='',onChange}:{stage?:string;kind?:string;onChange?:(field:'stage'|'kind',value:string)=>void}){
 const catalog=useData<Catalog>('/api/v1/catalog'),hintId=useId();
 return <>
  {([['stage','Giai đoạn lịch sử','stages',stage],['kind','Loại tài liệu','kinds',kind]] as const).map(([field,label,list,current])=>{
   const choices=catalog.data?.document_classification?.[list]||[];
   return <label key={field}>{label}<select name={field} aria-label={label} aria-describedby={field==='stage'?hintId:undefined} value={onChange?current:undefined} defaultValue={onChange?undefined:''} onChange={e=>onChange?.(field,e.target.value)}>
    <option value="">Chưa phân loại</option>
    {!!current&&!choices.includes(current)&&<option value={current}>{current} (giá trị cũ)</option>}
    {choices.map(value=><option key={value} value={value}>{value}</option>)}
   </select>{field==='stage'&&<small id={hintId}>Chọn Nhiều giai đoạn nếu tài liệu bao quát nhiều thời kỳ.</small>}</label>;
  })}
  {catalog.loading&&<small>Đang tải danh mục phân loại…</small>}
  {catalog.error&&<small role="alert">Chưa tải được danh mục phân loại. <button type="button" onClick={catalog.refresh}>Thử lại</button></small>}
 </>;
}
