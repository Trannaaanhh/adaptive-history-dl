import {useState} from 'react';
import {apiFetch} from '@adaptive-history/shared-types';
import {Feedback, Load, useAction, useData} from '../../shell/src/components/WorkflowUI';
import './NotebookWorkspace.css';

type Note = {id: string; title: string; content: string; created_at: string; topic_id?:string|null; group_id?:string|null};
type Card = {id: string; front: string; back: string; due_at: string; deck_id?:string|null};
type Deck = {id: string; title: string};
type Tab = 'notes' | 'cards' | 'sources' | 'timeline';

const PAGE_SIZE = 6;

export default function NotebookWorkspace({initialTab='notes',cardsOnly=false,personalCards=false,notesOnly=false}:{initialTab?:Tab;cardsOnly?:boolean;personalCards?:boolean;notesOnly?:boolean}) {
  const notes = useData<Note[]>(personalCards||cardsOnly?null:'/api/v1/student/notes');
  const cards = useData<Card[]>(notesOnly?null:'/api/v1/student/flashcards');
  const groupApi='/api/v1/student/notebook-groups';
  const groups=useData<{id:string;title:string}[]>(personalCards||cardsOnly?null:groupApi);
  const [groupFilter,setGroupFilter]=useState('all');
  const [groupEditor,setGroupEditor]=useState<{id:string;title:string}|null>(null);
  const activeGroup=groups.data?.find(group=>group.id===groupFilter);
  const action = useAction();
  const decks = useData<Deck[]>(notesOnly?null:'/api/v1/student/flashcard-decks');
  const [deckFilter,setDeckFilter]=useState('all');
  const [deckEditor,setDeckEditor]=useState<Deck|null>(null);
  const [cardEditor,setCardEditor]=useState<Card|null>(null);
  const activeDeck=decks.data?.find(deck=>deck.id===deckFilter);
  const deckApi='/api/v1/student/flashcard-decks';
  const cardApi='/api/v1/student/flashcards';
  const [tab, setTab] = useState<Tab>(initialTab);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notePage, setNotePage] = useState(1);
  const [cardPage, setCardPage] = useState(1);
  const [showBack, setShowBack] = useState<Record<string, boolean>>({});

  const allNotes = notes.data ?? [];
  const noteList = allNotes.filter(note=>groupFilter==='all'||(note.group_id||'unassigned')===groupFilter).filter(note=>tab==='timeline'?note.title.startsWith('[Mốc] '):tab==='sources'?note.title.includes(' · Trang '):!note.title.startsWith('[Mốc] ')&&!note.title.startsWith('[Ôn lại] ')&&!note.title.includes(' · Trang '));
  const allCards = cards.data ?? [];
  const deckOverview = cardsOnly && deckFilter === 'all';
  const now = Date.now();
  const deckCounts = new Map<string, {total: number; due: number}>();
  if (deckOverview) {
    for (const card of allCards) {
      const key = card.deck_id || 'unassigned';
      const count = deckCounts.get(key) ?? {total: 0, due: 0};
      count.total += 1;
      if (Date.parse(card.due_at) <= now) count.due += 1;
      deckCounts.set(key, count);
    }
  }
  const listedDecks = [
    ...(decks.data ?? []),
    ...(deckCounts.has('unassigned') ? [{id:'unassigned',title:'Thẻ chưa phân bộ'}] : []),
  ];
  const cardList = allCards.filter(card=>deckFilter==='all'||(card.deck_id||'unassigned')===deckFilter);

  function selectDeck(id: string) {
    setDeckFilter(id);
    setCardPage(1);
    setCardEditor(null);
    setDeckEditor(null);
    setShowBack({});
  }
  const notePages = Math.max(1, Math.ceil(noteList.length / PAGE_SIZE));
  const cardPages = Math.max(1, Math.ceil(cardList.length / PAGE_SIZE));
  const currentNotePage = Math.min(notePage, notePages);
  const currentCardPage = Math.min(cardPage, cardPages);
  const visibleNotes = noteList.slice((currentNotePage - 1) * PAGE_SIZE, currentNotePage * PAGE_SIZE);
  const visibleCards = cardList.slice((currentCardPage - 1) * PAGE_SIZE, currentCardPage * PAGE_SIZE);
  const selectedNote = noteList.find(note => note.id === selectedId) ?? null;

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
  }

  function openNewNote() {
    setEditing(null);
    setFormOpen(true);
    setTab('notes');
  }

  function openEditNote(note: Note) {
    setEditing(note);
    setFormOpen(true);
  }

  return <div className="student-notebook">
    {!personalCards&&!cardsOnly&&<div className="student-notebook__toolbar">
      <div className="student-notebook__tabs" role="tablist" aria-label="Nội dung sổ tay">
        <button type="button" role="tab" aria-selected={tab === 'notes'} className={tab === 'notes' ? 'is-active' : ''} onClick={() => {setTab('notes');setSelectedId(null);}}>Ghi chú <span>{allNotes.filter(note=>!note.title.startsWith('[Mốc] ')&&!note.title.startsWith('[Ôn lại] ')&&!note.title.includes(' · Trang ')).length}</span></button>
        <button type="button" role="tab" aria-selected={tab === 'sources'} className={tab === 'sources' ? 'is-active' : ''} onClick={() => {setTab('sources');setSelectedId(null);}}>Tư liệu đã lưu <span>{allNotes.filter(note=>note.title.includes(' · Trang ')).length}</span></button>
        <button type="button" role="tab" aria-selected={tab === 'timeline'} className={tab === 'timeline' ? 'is-active' : ''} onClick={() => {setTab('timeline');setSelectedId(null);}}>Niên biểu cá nhân <span>{allNotes.filter(note=>note.title.startsWith('[Mốc] ')).length}</span></button>
        {!notesOnly&&<button type="button" role="tab" aria-selected={tab === 'cards'} className={tab === 'cards' ? 'is-active' : ''} onClick={() => setTab('cards')}>Thẻ ôn <span>{cardList.length}</span></button>}
      </div>
      <button type="button" className="student-notebook__new student-notebook__primary" onClick={formOpen ? closeForm : openNewNote}>{formOpen ? 'Đóng biểu mẫu' : "Tạo ghi chú"}</button>
    </div>}

    <Feedback {...action}/>

    {!personalCards&&!cardsOnly&&tab!=='cards'&&<>
      {groups.error?<div className="student-notebook__notice" role="status"><span>Chưa tải được nhóm ghi chú.</span><button type="button" onClick={groups.refresh}>Thử lại</button></div>:<Load {...groups}/>}
      <div className="student-notebook__actions student-notebook__filter">
        <label>Nhóm ghi chú<select value={groupFilter} disabled={action.busy} onChange={event=>{setGroupFilter(event.target.value);setNotePage(1);setSelectedId(null);setGroupEditor(null);closeForm();}}>
          <option value="all">Tất cả nhóm</option><option value="unassigned">Chưa phân nhóm</option>
          {groups.data?.map(group=><option key={group.id} value={group.id}>{group.title}</option>)}
        </select></label>
        <button type="button" disabled={action.busy||Boolean(groups.error)} onClick={()=>{closeForm();setGroupEditor({id:'',title:''});}}>Tạo nhóm</button>
        {activeGroup&&<>
          <button type="button" disabled={action.busy||Boolean(groups.error)} onClick={()=>{closeForm();setGroupEditor(activeGroup);}}>Đổi tên nhóm</button>
          <button type="button" disabled={action.busy} onClick={()=>{if(window.confirm('Xóa nhóm? Ghi chú sẽ được chuyển về Chưa phân nhóm.'))void action.run(async()=>{
            await apiFetch(groupApi+'/'+activeGroup.id,{method:'DELETE'});
            setGroupFilter('unassigned');setNotePage(1);setSelectedId(null);setGroupEditor(null);closeForm();groups.refresh();notes.refresh();
            action.setMessage('Đã xóa nhóm ghi chú.');
          });}}>Xóa nhóm</button>
        </>}
      </div>
      {groupEditor&&<form key={groupEditor.id||'new-group'} className="student-notebook__form" onSubmit={event=>{
        event.preventDefault();
        const title=new FormData(event.currentTarget).get('title');
        void action.run(async()=>{
          const group=await apiFetch<{id?:string}>(groupApi+(groupEditor.id?'/'+groupEditor.id:''),{method:groupEditor.id?'PUT':'POST',body:JSON.stringify({title})});
          if(group.id){setGroupFilter(group.id);setNotePage(1);setSelectedId(null);}
          setGroupEditor(null);groups.refresh();action.setMessage('Đã lưu nhóm ghi chú.');
        });
      }}>
        <label>Tên nhóm<input name="title" maxLength={120} required defaultValue={groupEditor.title}/></label>
        <button disabled={action.busy}>Lưu nhóm</button><button type="button" onClick={()=>setGroupEditor(null)}>Hủy</button>
      </form>}
    </>}
    {!personalCards&&!cardsOnly&&formOpen && <form key={editing?.id ?? 'new'} className="student-notebook__form" onSubmit={event => {
      event.preventDefault();
      const form = event.currentTarget;
      const values = new FormData(form);
      void action.run(async () => {
        await apiFetch('/api/v1/student/notes' + (editing ? '/' + editing.id : ''), {
          method: editing ? 'PUT' : 'POST',
          body: JSON.stringify({title: values.get('title'), content: values.get('content'), topic_id:editing?.topic_id||null,group_id:values.get('group_id')||null}),
        });
        closeForm();
        notes.refresh();
        action.setMessage('Đã lưu ghi chú của bạn.');
      });
    }}>
      <div className="student-notebook__form-heading"><h3>{editing ? 'Sửa ghi chú' : 'Tạo ghi chú mới'}</h3><button type="button" className="student-notebook__text-button" onClick={closeForm}>Hủy</button></div>
      <label>Tiêu đề<input name="title" defaultValue={editing?.title ?? ''} required autoFocus/></label>
      <label>Nội dung<textarea name="content" defaultValue={editing?.content ?? ''} required rows={3}/></label>
      <label>Thuộc nhóm<select name="group_id" defaultValue={(editing?editing.group_id:activeGroup?.id)||''}>
        <option value="">Chưa phân nhóm</option>{groups.data?.map(group=><option key={group.id} value={group.id}>{group.title}</option>)}
      </select></label>
      <button disabled={action.busy||groups.loading||Boolean(groups.error)} type="submit">Lưu ghi chú</button>
    </form>}

    {!cardsOnly && tab !== 'cards' && <div role="tabpanel" className="student-notebook__panel">
      <Load {...notes}/>
      {!notes.loading && !notes.error && noteList.length === 0 && <p className="student-notebook__empty">{tab==='timeline'?'Chưa có mốc được lưu. Mở hành trình học và lưu một mốc diễn biến đã duyệt.':tab==='sources'?'Chưa có tư liệu đã lưu. Hãy chọn một đoạn trong tài liệu gốc và lưu vào Sổ tay.':'Bạn chưa có ghi chú. Hãy tạo ghi chú mới hoặc lưu đoạn trích khi đọc học liệu.'}</p>}
      {noteList.length > 0 && <div className="student-notebook__layout">
        <div className="student-notebook__list" aria-label="Danh sách ghi chú">
          {visibleNotes.map(note => <button key={note.id} type="button" className={`student-notebook__note ${selectedId === note.id ? 'is-selected' : ''}`} onClick={() => setSelectedId(selectedId === note.id ? null : note.id)} aria-expanded={selectedId === note.id}>
            <strong>{note.title}</strong>
            <span>{note.content}</span>
            <small>{new Date(note.created_at).toLocaleString('vi-VN')}</small>
          </button>)}
          {notePages > 1 && <div className="student-notebook__pagination">
            <button type="button" disabled={currentNotePage === 1} onClick={() => {setNotePage(currentNotePage - 1); setSelectedId(null);}}>Trước</button>
            <span>Trang {currentNotePage}/{notePages}</span>
            <button type="button" disabled={currentNotePage === notePages} onClick={() => {setNotePage(currentNotePage + 1); setSelectedId(null);}}>Sau</button>
          </div>}
        </div>
        <div className={'student-notebook__detail'+(selectedNote?' is-selected':'')}>
          {selectedNote ? <>
            <div className="student-notebook__detail-heading"><h3>{selectedNote.title}</h3><small>{new Date(selectedNote.created_at).toLocaleString('vi-VN')}</small></div>
            <p className="student-notebook__content">{selectedNote.content}</p>
            <div className="student-notebook__actions">
              <button type="button" onClick={() => openEditNote(selectedNote)}>Sửa</button>
              <button type="button" disabled={action.busy} onClick={() => void action.run(async () => {
                await apiFetch('/api/v1/student/flashcards/from-note/' + selectedNote.id, {method: 'POST'});
                cards.refresh();
                setTab('cards');
                action.setMessage('Đã tạo thẻ ôn từ ghi chú.');
              })}>Tạo thẻ ôn</button>
              <button type="button" className="student-notebook__danger" disabled={action.busy} onClick={() => void action.run(async () => {
                await apiFetch('/api/v1/student/notes/' + selectedNote.id, {method: 'DELETE'});
                setSelectedId(null);
                if (editing?.id === selectedNote.id) closeForm();
                notes.refresh();
                cards.refresh();
              })}>Xóa ghi chú</button>
            </div>
          </> : <p className="student-notebook__hint">Chọn một ghi chú để xem nội dung và các thao tác.</p>}
        </div>
      </div>}
    </div>}

    {(cardsOnly || tab === 'cards') && <div role="tabpanel" className="student-notebook__panel">
      {decks.error?<div className="student-notebook__notice" role="status"><span>Chưa tải được bộ thẻ.</span><button type="button" onClick={decks.refresh}>Thử lại</button></div>:<Load {...decks}/>}
      <div className="student-notebook__actions student-notebook__filter">
        {cardsOnly
          ? deckOverview
            ? <h3>Bộ thẻ của em</h3>
            : <><button type="button" disabled={action.busy} onClick={()=>selectDeck('all')}>Về danh sách bộ thẻ</button><h3>{activeDeck?.title ?? (deckFilter==='unassigned'?'Thẻ chưa phân bộ':'Bộ thẻ đã chọn')}</h3></>
          : <label>Bộ thẻ<select value={deckFilter} onChange={e=>selectDeck(e.target.value)}>
            <option value="all">Tất cả thẻ</option><option value="unassigned">Chưa phân bộ</option>
            {decks.data?.map(deck=><option key={deck.id} value={deck.id}>{deck.title}</option>)}
          </select></label>}
        {(!cardsOnly||deckOverview)&&<button type="button" disabled={action.busy||decks.loading||Boolean(decks.error)} className={deckOverview?'student-notebook__primary':undefined} onClick={()=>{setCardEditor(null);setDeckEditor({id:'',title:''});}}>Tạo bộ thẻ</button>}
        {!deckOverview&&<button type="button" disabled={action.busy||decks.loading||Boolean(decks.error)} className="student-notebook__primary" onClick={()=>{setDeckEditor(null);setCardEditor({id:'',front:'',back:'',due_at:'',deck_id:activeDeck?.id});}}>Tạo thẻ ghi nhớ</button>}
        {activeDeck&&<>
          <button type="button" disabled={action.busy||Boolean(decks.error)} onClick={()=>{setCardEditor(null);setDeckEditor(activeDeck);}}>Đổi tên bộ</button>
          <button type="button" disabled={action.busy} onClick={()=>{if(window.confirm('Xóa bộ thẻ? Các thẻ vẫn còn trong nhóm Chưa phân bộ.'))void action.run(async()=>{
            await apiFetch(deckApi+'/'+activeDeck.id,{method:'DELETE'});
            selectDeck(cardsOnly?'all':'unassigned');decks.refresh();cards.refresh();
            action.setMessage('Đã xóa bộ thẻ.');
          });}}>Xóa bộ</button>
        </>}
      </div>
      {deckEditor&&<form key={deckEditor.id||'new-deck'} className="student-notebook__form" onSubmit={event=>{
        event.preventDefault();
        const title=new FormData(event.currentTarget).get('title');
        void action.run(async()=>{
          const deck=await apiFetch<{id?:string}>(deckApi+(deckEditor.id?'/'+deckEditor.id:''),{method:deckEditor.id?'PUT':'POST',body:JSON.stringify({title})});
          if(deck.id) selectDeck(deck.id);
          setDeckEditor(null);decks.refresh();action.setMessage('Đã lưu bộ thẻ.');
        });
      }}>
        <label>Tên bộ thẻ<input name="title" required maxLength={120} defaultValue={deckEditor.title}/></label>
        <button type="submit" disabled={action.busy}>Lưu bộ thẻ</button><button type="button" onClick={()=>setDeckEditor(null)}>Hủy</button>
      </form>}
      {cardEditor&&<form key={cardEditor.id||'new-card'} className="student-notebook__form" onSubmit={event=>{
        event.preventDefault();
        const values=new FormData(event.currentTarget);
        const deckId=String(values.get('deck_id')||'');
        void action.run(async()=>{
          await apiFetch(cardApi+(cardEditor.id?'/'+cardEditor.id:''),{method:cardEditor.id?'PUT':'POST',body:JSON.stringify({front:values.get('front'),back:values.get('back'),deck_id:deckId||null})});
          setCardEditor(null);setCardPage(1);cards.refresh();action.setMessage('Đã lưu thẻ ghi nhớ.');
        });
      }}>
        <label>Mặt trước<input name="front" required maxLength={200} defaultValue={cardEditor.front}/></label>
        <label>Mặt sau<textarea name="back" required maxLength={10000} rows={3} defaultValue={cardEditor.back}/></label>
        <label>Thuộc bộ thẻ<select name="deck_id" defaultValue={cardEditor.deck_id||''}>
          <option value="">Chưa phân bộ</option>{decks.data?.map(deck=><option key={deck.id} value={deck.id}>{deck.title}</option>)}
        </select></label>
        <button type="submit" disabled={action.busy||decks.loading||Boolean(decks.error)}>Lưu thẻ</button><button type="button" onClick={()=>setCardEditor(null)}>Hủy</button>
      </form>}
      <Load {...cards}/>
      {deckOverview&&decks.data&&(!decks.loading||decks.data.length>0)&&<>
        {!cards.loading&&!cards.error&&listedDecks.length===0&&<p className="student-notebook__empty">Em chưa có bộ thẻ. Tạo bộ đầu tiên rồi thêm câu hỏi và đáp án cho từng thẻ.</p>}
        {listedDecks.length>0&&<ul className="student-deck-list">
          {listedDecks.map(deck=>{
            const count = deckCounts.get(deck.id);
            return <li key={deck.id}>
              <div><h4>{deck.title}</h4>{cards.data&&<p>{count?.total??0} thẻ · {count?.due??0} đến hạn ôn</p>}</div>
              <button type="button" disabled={action.busy} onClick={()=>selectDeck(deck.id)} aria-label={(count?.total?'Ôn bộ thẻ: ':'Mở bộ thẻ: ')+deck.title}>{count?.total?'Ôn bộ thẻ':'Mở bộ thẻ'}</button>
            </li>;
          })}
        </ul>}
      </>}
      {!deckOverview&&!cards.loading&&!cards.error&&cardList.length===0&&<p className="student-notebook__empty">{cardsOnly?'Bộ này chưa có thẻ. Bấm Tạo thẻ ghi nhớ để thêm thẻ đầu tiên.':personalCards?'Chưa có thẻ cá nhân. Bấm Tạo thẻ ghi nhớ để bắt đầu.':'Không có thẻ trong danh sách này. Bạn có thể tạo thẻ mới.'}</p>}
      {!deckOverview&&cardList.length>0&&<>
        <div className="student-notebook__cards">{visibleCards.map(card => {
          const due = Date.parse(card.due_at) <= now;
          const flipped = Boolean(showBack[card.id]);
          return <div className="student-notebook__card" key={card.id}>
            <button type="button" className="student-notebook__flip" aria-pressed={flipped} onClick={() => setShowBack(previous => ({...previous, [card.id]: !previous[card.id]}))}>
              <span className="student-notebook__faces">
                <span className="student-notebook__face" aria-hidden={flipped}><small>Mặt trước</small><span>{card.front}</span><small>Bấm để xem đáp án</small></span>
                <span className="student-notebook__face student-notebook__face--back" aria-hidden={!flipped}><small>Mặt sau</small><span>{card.back}</span><small>Bấm để quay lại</small></span>
              </span>
            </button>
            <small>{due ? 'Đến hạn ôn' : 'Ôn lúc'} {new Date(card.due_at).toLocaleString('vi-VN')}</small>
            <div className="student-notebook__actions">
              <button type="button" disabled={action.busy} onClick={()=>{setDeckEditor(null);setCardEditor(card);}}>Sửa thẻ</button>
              <button type="button" disabled={action.busy} onClick={()=>{if(window.confirm('Xóa thẻ này? Ghi chú gốc vẫn được giữ.'))void action.run(async()=>{
                await apiFetch(cardApi+'/'+card.id,{method:'DELETE'});
                if(cardEditor?.id===card.id)setCardEditor(null);
                cards.refresh();action.setMessage('Đã xóa thẻ.');
              });}}>Xóa thẻ</button>
              {flipped && due && [true, false].map(remembered => <button key={String(remembered)} type="button" disabled={action.busy} onClick={() => void action.run(async () => {
                await apiFetch('/api/v1/student/flashcards/' + card.id + '/review', {method: 'POST', body: JSON.stringify({remembered, expected_due_at: card.due_at})});
                setShowBack(previous => ({...previous, [card.id]: false}));
                cards.refresh();
              })}>{remembered ? 'Đã nhớ' : 'Cần ôn lại'}</button>)}
            </div>
          </div>;
        })}</div>
        {cardPages > 1 && <div className="student-notebook__pagination">
          <button type="button" disabled={currentCardPage === 1} onClick={() => setCardPage(currentCardPage - 1)}>Trước</button>
          <span>Trang {currentCardPage}/{cardPages}</span>
          <button type="button" disabled={currentCardPage === cardPages} onClick={() => setCardPage(currentCardPage + 1)}>Sau</button>
        </div>}
      </>}
    </div>}
  </div>;
}
