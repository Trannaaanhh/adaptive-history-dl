import {useState} from 'react';
import {apiFetch} from '@adaptive-history/shared-types';
import {Feedback, Load, useAction, useData} from '../../shell/src/components/WorkflowUI';
import './NotebookWorkspace.css';

type Note = {id: string; title: string; content: string; created_at: string};
type Card = {id: string; front: string; back: string; due_at: string};
type Tab = 'notes' | 'cards';

const PAGE_SIZE = 6;

export default function NotebookWorkspace() {
  const notes = useData<Note[]>('/api/v1/student/notes');
  const cards = useData<Card[]>('/api/v1/student/flashcards');
  const action = useAction();
  const [tab, setTab] = useState<Tab>('notes');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notePage, setNotePage] = useState(1);
  const [cardPage, setCardPage] = useState(1);
  const [showBack, setShowBack] = useState<Record<string, boolean>>({});

  const noteList = notes.data ?? [];
  const cardList = cards.data ?? [];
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
    setTab('notes');
  }

  return <div className="student-notebook">
    <div className="student-notebook__toolbar">
      <div className="student-notebook__tabs" role="tablist" aria-label="Nội dung sổ tay">
        <button type="button" role="tab" aria-selected={tab === 'notes'} className={tab === 'notes' ? 'is-active' : ''} onClick={() => setTab('notes')}>Ghi chú <span>{noteList.length}</span></button>
        <button type="button" role="tab" aria-selected={tab === 'cards'} className={tab === 'cards' ? 'is-active' : ''} onClick={() => setTab('cards')}>Thẻ ôn <span>{cardList.length}</span></button>
      </div>
      <button type="button" className="student-notebook__new" onClick={formOpen ? closeForm : openNewNote}>{formOpen ? 'Đóng biểu mẫu' : '+ Tạo ghi chú'}</button>
    </div>

    <Feedback {...action}/>

    {formOpen && <form key={editing?.id ?? 'new'} className="student-notebook__form" onSubmit={event => {
      event.preventDefault();
      const form = event.currentTarget;
      const values = new FormData(form);
      void action.run(async () => {
        await apiFetch('/api/v1/student/notes' + (editing ? '/' + editing.id : ''), {
          method: editing ? 'PUT' : 'POST',
          body: JSON.stringify({title: values.get('title'), content: values.get('content')}),
        });
        closeForm();
        notes.refresh();
        action.setMessage('Đã lưu ghi chú của bạn.');
      });
    }}>
      <div className="student-notebook__form-heading"><h3>{editing ? 'Sửa ghi chú' : 'Tạo ghi chú mới'}</h3><button type="button" className="student-notebook__text-button" onClick={closeForm}>Hủy</button></div>
      <label>Tiêu đề<input name="title" defaultValue={editing?.title ?? ''} required autoFocus/></label>
      <label>Nội dung<textarea name="content" defaultValue={editing?.content ?? ''} required rows={3}/></label>
      <button disabled={action.busy} type="submit">Lưu ghi chú</button>
    </form>}

    {tab === 'notes' && <div role="tabpanel" className="student-notebook__panel">
      <Load {...notes}/>
      {!notes.loading && !notes.error && noteList.length === 0 && <p className="student-notebook__empty">Bạn chưa có ghi chú. Hãy tạo ghi chú mới hoặc lưu đoạn trích khi đọc học liệu.</p>}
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
        <div className="student-notebook__detail">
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

    {tab === 'cards' && <div role="tabpanel" className="student-notebook__panel">
      <Load {...cards}/>
      {!cards.loading && !cards.error && cardList.length === 0 && <p className="student-notebook__empty">Chưa có thẻ ôn. Mở ghi chú và chọn “Tạo thẻ ôn” để bắt đầu.</p>}
      {cardList.length > 0 && <>
        <div className="student-notebook__cards">{visibleCards.map(card => {
          const due = Date.parse(card.due_at) <= Date.now();
          return <div className="student-notebook__card" key={card.id}>
            <strong>{card.front}</strong>
            <small>{due ? 'Đến hạn ôn' : 'Ôn lúc'} {new Date(card.due_at).toLocaleString('vi-VN')}</small>
            {showBack[card.id] && <p className="student-notebook__answer">{card.back}</p>}
            <div className="student-notebook__actions">
              <button type="button" onClick={() => setShowBack(previous => ({...previous, [card.id]: !previous[card.id]}))}>{showBack[card.id] ? 'Ẩn đáp án' : 'Lật thẻ'}</button>
              {showBack[card.id] && [true, false].map(remembered => <button key={String(remembered)} type="button" disabled={action.busy || !due} onClick={() => void action.run(async () => {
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
