import SchoolList from '../../shell/src/components/SchoolList';
import CatalogCombobox from '../../shell/src/components/CatalogCombobox';
import {BookField} from '../../shell/src/components/CatalogFields';
import {useState} from 'react';
import {apiFetch,type RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame,useData,Load,useAction,Feedback} from '../../shell/src/components/WorkflowUI';
import {JoinReview} from '../../shell/src/components/SchoolWorkspace';
import {bookLabel,type SchoolClass} from '../../shell/src/components/SchoolContext';

type Teacher={id:string;full_name:string;is_verified:boolean;is_active:boolean};
type ClassValues={name:string;code:string;school_year:string;grade:number;textbook:string;teacher_id:string};

function values(form:HTMLFormElement):ClassValues{
 const data=new FormData(form);
 return {
  name:String(data.get('name')||'').trim(),
  code:String(data.get('code')||'').trim().toUpperCase(),
  school_year:String(data.get('school_year')||'').trim(),
  grade:Number(data.get('grade')),
  textbook:String(data.get('textbook')||'').trim(),
  teacher_id:String(data.get('teacher_id')||'')
 };
}

function ClassFields({room,teachers}:{room?:SchoolClass;teachers:Teacher[]}){
 const eligible=teachers.filter(t=>t.is_verified&&t.is_active);
 return <>
  <div className="workflow-row">
   <label>Tên lớp<input name="name" required maxLength={100} defaultValue={room?.name||''}/></label>
   <label>Mã lớp (4–20 ký tự A–Z, 0–9, dấu gạch)<input name="code" required minLength={4}
    maxLength={20} pattern="[A-Za-z0-9-]+" style={{textTransform:'uppercase'}} defaultValue={room?.code||''}/></label>
   <label>Năm học<input name="school_year" required minLength={4} maxLength={20}
    placeholder="Ví dụ: 2026-2027" defaultValue={room?.school_year||''}/></label>
  </div>
  <div className="workflow-row">
   <label>Khối<select name="grade" defaultValue={room?.grade||6}>
    {[6,7,8,9,10,11,12].map(grade=><option key={grade} value={grade}>{grade}</option>)}
   </select></label>
   <label>Bộ sách<BookField defaultValue={room?.textbook||''}/></label>
   <label>Giáo viên phụ trách<select name="teacher_id" required defaultValue={room?.teacher_id||''}>
    <option value="">Chọn giáo viên đã xác thực</option>
    {room&&!eligible.some(t=>t.id===room.teacher_id)&&
     <option value={room.teacher_id} disabled>{room.teacher_name} — cần chọn giáo viên đang hoạt động</option>}
    {eligible.map(t=><option key={t.id} value={t.id}>{t.full_name}</option>)}
   </select></label>
  </div>
 </>;
}

export default function SchoolClassesPage({onNavigate}:Pick<RemoteAppProps,'onNavigate'>){
 const rooms=useData<SchoolClass[]>('/api/v1/school/classes');
 const teachers=useData<Teacher[]>('/api/v1/admin/classrooms/teachers');
 const action=useAction();
 const[formVersion,setFormVersion]=useState(0);
 const[search,setSearch]=useState('');
 const[selectedClass,setSelectedClass]=useState('');
 const[filters,setFilters]=useState({year:'',grade:'',teacher:''});
 const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('vi').replace(/đ/g,'d').trim();
 const candidates=(rooms.data||[]).filter(room=>
  (!filters.year||room.school_year===filters.year)&&
  (!filters.grade||room.grade===Number(filters.grade))&&
  (!filters.teacher||room.teacher_id===filters.teacher));
 const filtered=candidates.filter(room=>selectedClass?room.id===selectedClass:
  normalize([room.name,room.code,room.school_year,room.teacher_name].join(' ')).includes(normalize(search)));
 const years=[...new Set((rooms.data||[]).map(room=>room.school_year))].sort().reverse();
 const assignedTeachers=[...new Map((rooms.data||[]).map(room=>[room.teacher_id,room.teacher_name])).entries()]
  .sort((a,b)=>a[1].localeCompare(b[1],'vi'));
 const changeFilter=(key:'year'|'grade'|'teacher',value:string)=>{
  setFilters(old=>({...old,[key]:value}));setSelectedClass('');
 };

 return <WorkflowFrame role="ADMIN" title="Lớp học và phân công" onNavigate={onNavigate}>
  <Feedback {...action}/><Load {...teachers}/>
  <section>
   <h3>Chuẩn bị lớp mới</h3>
   <p>Chỉ phân công giáo viên đã được cấp quyền và xác thực email. Học sinh dùng mã lớp để gửi yêu cầu tham gia.</p>
   <form onSubmit={event=>{
    event.preventDefault();
    const payload=values(event.currentTarget);
    void action.run(async()=>{
     await apiFetch('/api/v1/admin/classrooms',{method:'POST',body:JSON.stringify(payload)});
     setFormVersion(v=>v+1);rooms.refresh();
     action.setMessage('Đã tạo lớp. Giáo viên có thể chia sẻ mã lớp cho học sinh.');
    });
   }}>
    <ClassFields key={formVersion} teachers={teachers.data||[]}/>
    <button disabled={action.busy||teachers.loading}>Tạo lớp và phân công</button>
   </form>
  </section>
  <section>
   <h3>Danh sách lớp</h3><Load {...rooms}/>
   {rooms.data&&!rooms.error&&<>
   <div className="class-list-filters">
    <div className="class-list-filters__search">
     <span>Tìm lớp</span>
     <CatalogCombobox label="Tìm lớp" value={search} selectedValue={selectedClass}
      options={candidates.map(room=>({value:room.id,label:room.name,
       description:[room.code,room.school_year,room.teacher_name].join(' · ')}))}
      placeholder="Gõ tên hoặc chọn lớp…"
      onInput={value=>{setSearch(value);setSelectedClass('');}}
      onSelect={option=>{setSearch(option.label);setSelectedClass(option.value);}}/>
    </div>
    <label>Năm học<select aria-label="Lọc năm học" value={filters.year} onChange={e=>changeFilter('year',e.target.value)}>
     <option value="">Tất cả năm học</option>
     {years.map(year=><option key={year} value={year}>{year}</option>)}
    </select></label>
    <label className="class-list-filters__grade">Khối<select aria-label="Lọc khối" value={filters.grade} onChange={e=>changeFilter('grade',e.target.value)}>
     <option value="">Tất cả</option>
     {[6,7,8,9,10,11,12].map(grade=><option key={grade} value={grade}>{grade}</option>)}
    </select></label>
    <label className="class-list-filters__teacher">Giáo viên<select aria-label="Lọc giáo viên" value={filters.teacher} onChange={e=>changeFilter('teacher',e.target.value)}>
     <option value="">Tất cả giáo viên</option>
     {assignedTeachers.map(([id,name])=><option key={id} value={id}>{name}</option>)}
    </select></label>
    {(search||filters.year||filters.grade||filters.teacher)&&
     <button type="button" onClick={()=>{setSearch('');setSelectedClass('');setFilters({year:'',grade:'',teacher:''});}}>Xóa bộ lọc</button>}
    <span className="school-data-list__count" aria-live="polite">{filtered.length} lớp</span>
   </div>
   <SchoolList key={[search,selectedClass,filters.year,filters.grade,filters.teacher].join('|')}
    items={filtered} label="Lớp" openLabel="Chỉnh sửa" showFilters={false}
    text={room=>[room.name,room.code,room.school_year,room.teacher_name].join(' ')}
    columns={[
     {heading:'Tên lớp',cell:room=><strong>{room.name}</strong>},
     {heading:'Mã lớp',cell:room=>room.code||'Chưa có'},
     {heading:'Năm học',cell:room=>room.school_year},
     {heading:'Khối',cell:room=>room.grade},
     {heading:'Bộ sách',cell:room=>bookLabel(room.textbook||'')},
     {heading:'Giáo viên phụ trách',cell:room=>room.teacher_name},
     {heading:'Học sinh',cell:room=>room.students}
    ]}
    render={room=><ClassSettings key={[room.id,room.name,room.code,room.school_year,room.grade,room.textbook,room.teacher_id].join(':')}
     room={room} teachers={teachers.data||[]} refresh={()=>{
      rooms.refresh();action.setMessage('Đã lưu thông tin lớp và phân công giáo viên.');
     }}/>}/></>}
  </section>
  <JoinReview manageSchool/>
 </WorkflowFrame>;
}

function ClassSettings({room,teachers,refresh}:{room:SchoolClass;teachers:Teacher[];refresh:()=>void}){
 const action=useAction();
 const[confirm,setConfirm]=useState<ClassValues|null>(null);
 return <div>
  <h4>Chỉnh sửa lớp {room.name}</h4><Feedback {...action}/>
  <form onChange={()=>setConfirm(null)} onSubmit={event=>{event.preventDefault();setConfirm(values(event.currentTarget));}}>
   <fieldset disabled={action.busy} style={{border:0,padding:0,margin:0}}>
    <ClassFields room={room} teachers={teachers}/>
    <button disabled={action.busy}>Xem trước thay đổi</button>
   </fieldset>
  </form>
  {confirm&&<div className="school-confirm" role="region" aria-label="Xác nhận chỉnh sửa lớp">
   <p>Lớp <strong>{confirm.name}</strong> · Mã lớp <strong>{confirm.code}</strong> · {confirm.school_year}
    {' · Khối '}{confirm.grade} · {bookLabel(confirm.textbook)}
    {' · Giáo viên: '}{teachers.find(t=>t.id===confirm.teacher_id)?.full_name||room.teacher_name}.</p>
   {confirm.teacher_id!==room.teacher_id&&<p>Giáo viên cũ sẽ không còn quyền truy cập lớp sau khi được thay thế.</p>}
   {confirm.school_year!==room.school_year&&<p>Phân công giáo viên sẽ được cập nhật theo năm học mới.</p>}
   <button disabled={action.busy} onClick={()=>setConfirm(null)}>Hủy thay đổi</button>
   <button disabled={action.busy} onClick={()=>void action.run(async()=>{
    await apiFetch('/api/v1/admin/classrooms/'+room.id+'/settings',{method:'PUT',body:JSON.stringify(confirm)});
    setConfirm(null);refresh();action.setMessage('Đã lưu thông tin lớp và phân công giáo viên.');
   })}>Lưu thay đổi</button>
  </div>}
 </div>;
}
