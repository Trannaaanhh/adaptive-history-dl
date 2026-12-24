import ListPagination from '../../shell/src/components/ListPagination';
import {useEffect,useRef,useState} from 'react';
import {apiFetch} from '@adaptive-history/shared-types';
import {Feedback, Load, useAction, useData} from '../../shell/src/components/WorkflowUI';
import './NotebookWorkspace.css';

type Note = {id: string; title: string; content: string; created_at: string; topic_id?:string|null; group_id?:string|null};
type PagedNotes = {items: Note[]; total: number; total_all: number; page: number; page_size: number; pages: number};
type Card = {id: string; front: string; back: string; due_at: string; deck_id?:string|null};
type Deck = {id: string; title: string};
type Tab = 'notes' | 'cards' | 'sources' | 'timeline';

const PAGE_SIZE = 5;
const CARD_PAGE_SIZE = 6;
const DECK_PAGE_SIZE = 6;
const MAX_LINES_PER_BOOK_PAGE = 12;

function splitIntoBookPages(raw: string): string[] {
  if (!raw || !raw.trim()) return [''];
  const lines = raw.split('\n');
  const pages: string[] = [];
  let current: string[] = [];
  let usedLines = 0;
  for (const line of lines) {
    const cleanLen = stripHighlightTags(line).length;
    const visualLines = Math.max(1, Math.ceil(cleanLen / 72));
    if (current.length > 0 && usedLines + visualLines > MAX_LINES_PER_BOOK_PAGE) {
      pages.push(current.join('\n').replace(/\n+$/, ''));
      current = [line];
      usedLines = visualLines;
    } else {
      current.push(line);
      usedLines += visualLines;
    }
  }
  if (current.length > 0) pages.push(current.join('\n'));
  return pages.length > 0 ? pages : [''];
}
const HL_COLORS = [
  {hex: '#fef08a', name: 'Vàng'},
  {hex: '#bbf7d0', name: 'Xanh lá'},
  {hex: '#fbcfe8', name: 'Hồng'},
  {hex: '#bae6fd', name: 'Xanh dương'},
  {hex: '#fed7aa', name: 'Cam'},
] as const;
const HL_ALLOWED = new Set<string>(HL_COLORS.map(c => c.hex));
const HL_RE = /\[\[hl:(#[0-9a-f]{6})\]\]([\s\S]*?)\[\[\/hl\]\]/gi;

function stripHighlightTags(text: string): string {
  return text.replace(HL_RE, '$2');
}

function populateEditor(el: HTMLElement, raw: string) {
  el.textContent = '';
  const appendLines = (parent: Node, chunk: string) => {
    const parts = chunk.split('\n');
    parts.forEach((part, idx) => {
      if (idx > 0) parent.appendChild(document.createElement('br'));
      if (part) parent.appendChild(document.createTextNode(part));
    });
  };
  let last = 0;
  HL_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = HL_RE.exec(raw)) !== null) {
    if (match.index > last) appendLines(el, raw.slice(last, match.index));
    const color = match[1].toLowerCase();
    const inner = match[2];
    if (HL_ALLOWED.has(color)) {
      const mark = document.createElement('mark');
      mark.className = 'nb-hl';
      mark.dataset.hl = color;
      mark.style.backgroundColor = color;
      appendLines(mark, inner);
      el.appendChild(mark);
    } else {
      appendLines(el, inner);
    }
    last = match.index + match[0].length;
  }
  if (last < raw.length) appendLines(el, raw.slice(last));
}

function serializeEditor(root: HTMLElement): string {
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent || '';
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as HTMLElement;
    if (el.tagName === 'BR') return '\n';
    const inner = Array.from(el.childNodes).map(walk).join('');
    if (el.tagName === 'MARK' && el.dataset.hl && HL_ALLOWED.has(el.dataset.hl)) {
      return inner ? `[[hl:${el.dataset.hl}]]${inner}[[/hl]]` : '';
    }
    if (el.tagName === 'DIV' || el.tagName === 'P') {
      return (el.previousSibling ? '\n' : '') + inner;
    }
    return inner;
  };
  return Array.from(root.childNodes).map(walk).join('').replace(/\n+$/, '');
}

export default function NotebookWorkspace({initialTab='notes',cardsOnly=false,personalCards=false,notesOnly=false}:{initialTab?:Tab;cardsOnly?:boolean;personalCards?:boolean;notesOnly?:boolean}) {
  const [groupFilter,setGroupFilter]=useState('all');
  const [notePage, setNotePage] = useState(1);
  const [noteSearch, setNoteSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [tab, setTab] = useState<Tab>(initialTab);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(noteSearch.trim()), 250);
    return () => window.clearTimeout(t);
  }, [noteSearch]);

  const notesUrl = (personalCards || cardsOnly) ? null : (() => {
    const params = new URLSearchParams({
      page: String(notePage),
      page_size: String(PAGE_SIZE),
      kind: tab === 'timeline' ? 'timeline' : tab === 'sources' ? 'sources' : 'notes',
    });
    if (groupFilter && groupFilter !== 'all') params.set('group_id', groupFilter);
    if (debouncedSearch) params.set('q', debouncedSearch);
    return `/api/v1/student/notes?${params.toString()}`;
  })();
  const notes = useData<PagedNotes>(notesUrl);
  const cards = useData<Card[]>(notesOnly?null:'/api/v1/student/flashcards');
  const groupApi='/api/v1/student/notebook-groups';
  const bookMode = !cardsOnly && !personalCards && !notesOnly;
  const groups=useData<{id:string;title:string}[]>(personalCards||cardsOnly||bookMode?null:groupApi);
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
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deckPage, setDeckPage] = useState(1);
  const [deckSort, setDeckSort] = useState<'due' | 'count' | 'name'>('due');
  const [cardPage, setCardPage] = useState(1);
  const [cardViewMode, setCardViewMode] = useState<'study' | 'list'>('study');
  const [studyIndex, setStudyIndex] = useState(0);
  const [studyOrder, setStudyOrder] = useState<string[] | null>(null);
  const [showBack, setShowBack] = useState<Record<string, boolean>>({});
  const [bookOpen, setBookOpen] = useState(!bookMode);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftGroupId, setDraftGroupId] = useState('');
  const [isNewPage, setIsNewPage] = useState(false);
  const [pageTurnKey, setPageTurnKey] = useState(0);
  const [hlColor, setHlColor] = useState<string>(HL_COLORS[0].hex);
  const [hlMode, setHlMode] = useState(false);
  const [noteViewMode, setNoteViewMode] = useState<'paged' | 'full'>('paged');
  const [bookPages, setBookPages] = useState<string[]>(['']);
  const [subPage, setSubPage] = useState(0);
  const [turnAnim, setTurnAnim] = useState<null | {dir: 'next' | 'prev'; progress: number; animating: boolean}>(null);
  const dragRef = useRef<{dir: 'next' | 'prev'; startX: number; width: number; moved: boolean; addBlank?: boolean} | null>(null);
  const turnTimerRef = useRef<number | null>(null);
  const rightPageRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  const searchTerm = debouncedSearch;
  const visibleNotes = notes.data?.items ?? [];
  const noteTotal = notes.data?.total ?? 0;
  const notePages = notes.data?.pages ?? 1;
  const currentNotePage = notes.data?.page ?? notePage;
  const totalPlainNotes = notes.data?.total_all ?? noteTotal;
  const noteList = visibleNotes;
  const allCards = cards.data ?? [];
  const deckOverview = !personalCards && deckFilter === 'all';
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
  const rawDecks = [
    ...(decks.data ?? []),
    ...(deckCounts.has('unassigned') ? [{id:'unassigned',title:'Thẻ chưa phân bộ'}] : []),
  ];
  const listedDecks = [...rawDecks].sort((a, b) => {
    if (a.id === 'unassigned' && b.id !== 'unassigned') return 1;
    if (b.id === 'unassigned' && a.id !== 'unassigned') return -1;
    const ca = deckCounts.get(a.id) ?? {total: 0, due: 0};
    const cb = deckCounts.get(b.id) ?? {total: 0, due: 0};
    if (deckSort === 'due') return (cb.due - ca.due) || (cb.total - ca.total) || a.title.localeCompare(b.title, 'vi');
    if (deckSort === 'count') return (cb.total - ca.total) || a.title.localeCompare(b.title, 'vi');
    return a.title.localeCompare(b.title, 'vi');
  });
  const deckPages = Math.max(1, Math.ceil(listedDecks.length / DECK_PAGE_SIZE));
  const currentDeckPage = Math.min(deckPage, deckPages);
  const visibleDecks = listedDecks.slice((currentDeckPage - 1) * DECK_PAGE_SIZE, currentDeckPage * DECK_PAGE_SIZE);

  const cardList = allCards.filter(card=>deckFilter==='all'||(card.deck_id||'unassigned')===deckFilter);
  const studyCards = studyOrder
    ? studyOrder.map(id => cardList.find(c => c.id === id)).filter((c): c is Card => Boolean(c)).concat(cardList.filter(c => !studyOrder.includes(c.id)))
    : cardList;
  const safeStudyIndex = studyCards.length > 0 ? Math.min(studyIndex, studyCards.length - 1) : 0;
  const currentStudyCard = studyCards[safeStudyIndex] ?? null;

  function selectDeck(id: string) {
    setDeckFilter(id);
    setCardPage(1);
    setStudyIndex(0);
    setStudyOrder(null);
    setCardEditor(null);
    setDeckEditor(null);
    setShowBack({});
  }

  function shuffleStudyCards() {
    const ids = cardList.map(c => c.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setStudyOrder(ids);
    setStudyIndex(0);
    setShowBack({});
  }

  useEffect(() => {
    if (deckOverview || personalCards || cardViewMode !== 'study' || !currentStudyCard || deckEditor || cardEditor) return;
    if (!(cardsOnly || tab === 'cards')) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement | null)?.isContentEditable) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setShowBack(prev => ({...prev, [currentStudyCard.id]: !prev[currentStudyCard.id]}));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setStudyIndex(i => Math.min(studyCards.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStudyIndex(i => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deckOverview, personalCards, cardViewMode, currentStudyCard?.id, studyCards.length, deckEditor, cardEditor, cardsOnly, tab]);
  const cardPages = Math.max(1, Math.ceil(cardList.length / CARD_PAGE_SIZE));
  const currentCardPage = Math.min(cardPage, cardPages);
  const visibleCards = cardList.slice((currentCardPage - 1) * CARD_PAGE_SIZE, currentCardPage * CARD_PAGE_SIZE);
  const selectedNote = visibleNotes.find(note => note.id === selectedId) ?? null;

  useEffect(() => {
    if (!bookMode || tab === 'cards' || isNewPage) return;
    if (selectedNote) {
      setDraftTitle(selectedNote.title);
      setDraftContent(selectedNote.content);
      setDraftGroupId(selectedNote.group_id || '');
      setBookPages(splitIntoBookPages(selectedNote.content));
      setSubPage(0);
    }
  }, [bookMode, tab, selectedNote?.id, isNewPage]);

  useEffect(() => () => {
    if (turnTimerRef.current) window.clearTimeout(turnTimerRef.current);
  }, []);

  function syncEditorChange(serialized: string) {
    if (noteViewMode === 'paged') {
      setBookPages(prev => {
        const next = [...prev];
        next[subPage] = serialized;
        setDraftContent(next.join('\n'));
        return next;
      });
    } else {
      setDraftContent(serialized);
    }
  }

  function switchNoteViewMode(nextMode: 'paged' | 'full') {
    if (nextMode === noteViewMode) return;
    const latest = editorRef.current ? serializeEditor(editorRef.current) : '';
    let fullText = draftContent;
    if (noteViewMode === 'paged') {
      const merged = [...bookPages];
      merged[subPage] = latest;
      fullText = merged.join('\n');
      setDraftContent(fullText);
    } else {
      fullText = latest;
      setDraftContent(fullText);
      const split = splitIntoBookPages(fullText);
      setBookPages(split);
      setSubPage(0);
    }
    setNoteViewMode(nextMode);
    setPageTurnKey(k => k + 1);
  }

  function finishPageTurn(dir: 'next' | 'prev', fromProgress: number, addBlank = false) {
    if (turnTimerRef.current) window.clearTimeout(turnTimerRef.current);
    setTurnAnim({dir, progress: fromProgress, animating: false});
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setTurnAnim({dir, progress: 1, animating: true});
      });
    });
    turnTimerRef.current = window.setTimeout(() => {
      if (dir === 'next') {
        if (addBlank) {
          setBookPages(prev => {
            const next = [...prev, ''];
            setSubPage(next.length - 1);
            return next;
          });
        } else {
          setSubPage(p => Math.min(bookPages.length - 1, p + 1));
        }
      } else {
        setSubPage(p => Math.max(0, p - 1));
      }
      setTurnAnim(null);
      setPageTurnKey(k => k + 1);
    }, 480);
  }

  function onCurlPointerDown(dir: 'next' | 'prev', e: React.PointerEvent<HTMLButtonElement>, addBlank = false) {
    if (turnAnim?.animating) return;
    if (dir === 'prev' && subPage <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const width = rightPageRef.current?.clientWidth || 560;
    dragRef.current = {dir, startX: e.clientX, width, moved: false, addBlank};
    setTurnAnim({dir, progress: 0.04, animating: false});
  }

  function onCurlPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = drag.dir === 'next' ? (drag.startX - e.clientX) : (e.clientX - drag.startX);
    if (Math.abs(dx) > 6) drag.moved = true;
    const progress = Math.max(0.02, Math.min(0.98, dx / (drag.width * 0.72)));
    setTurnAnim({dir: drag.dir, progress, animating: false});
  }

  function onCurlPointerUp(e: React.PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
    const dx = drag.dir === 'next' ? (drag.startX - e.clientX) : (e.clientX - drag.startX);
    const progress = Math.max(0.02, Math.min(0.98, dx / (drag.width * 0.72)));
    if (!drag.moved || progress >= 0.22) {
      finishPageTurn(drag.dir, progress, Boolean(drag.addBlank));
    } else {
      setTurnAnim({dir: drag.dir, progress: 0, animating: true});
      turnTimerRef.current = window.setTimeout(() => setTurnAnim(null), 320);
    }
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
  }

  function openNewNote() {
    if (bookMode) {
      setBookOpen(true);
      setTab('notes');
      setSelectedId(null);
      setIsNewPage(true);
      setDraftTitle('');
      setDraftContent('');
      setBookPages(['']);
      setSubPage(0);
      setDraftGroupId(activeGroup?.id || '');
      setPageTurnKey(k => k + 1);
      return;
    }
    setEditing(null);
    setFormOpen(true);
    setTab('notes');
  }

  function selectBookNote(note: Note) {
    setIsNewPage(false);
    setSelectedId(note.id);
    setDraftTitle(note.title);
    setDraftContent(note.content);
    setBookPages(splitIntoBookPages(note.content));
    setSubPage(0);
    setDraftGroupId(note.group_id || '');
    setPageTurnKey(k => k + 1);
  }

  useEffect(() => {
    if (!bookMode || tab === 'cards' || !editorRef.current) return;
    if (isNewPage || selectedNote) {
      const contentToShow = noteViewMode === 'paged' ? (bookPages[subPage] ?? '') : draftContent;
      populateEditor(editorRef.current, contentToShow);
    }
  }, [bookMode, tab, selectedNote?.id, isNewPage, pageTurnKey, noteViewMode, subPage]);

  function applyHighlight(color: string | null, requireSelection = false) {
    const el = editorRef.current;
    if (!el || action.busy) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) return;
    let range = sel.getRangeAt(0);
    if (range.collapsed) {
      if (requireSelection) return;
      // Highlight the whole line/node where cursor is placed if user clicked a button without dragging
      let anchor: Node | null = range.startContainer;
      if (anchor === el) return;
      while (anchor && anchor.parentNode !== el) anchor = anchor.parentNode;
      if (!anchor) return;
      const lineRange = document.createRange();
      let startNode: Node = anchor;
      while (startNode.previousSibling && (startNode.previousSibling as HTMLElement).tagName !== 'BR') {
        startNode = startNode.previousSibling;
      }
      let endNode: Node = anchor;
      while (endNode.nextSibling && (endNode.nextSibling as HTMLElement).tagName !== 'BR') {
        endNode = endNode.nextSibling;
      }
      lineRange.setStartBefore(startNode);
      lineRange.setEndAfter(endNode);
      range = lineRange;
    }
    const fragment = range.extractContents();
    const plain = fragment.textContent || '';
    if (!plain) return;
    if (color && HL_ALLOWED.has(color)) {
      const mark = document.createElement('mark');
      mark.className = 'nb-hl';
      mark.dataset.hl = color;
      mark.style.backgroundColor = color;
      mark.appendChild(document.createTextNode(plain));
      range.insertNode(mark);
      sel.removeAllRanges();
      const after = document.createRange();
      after.setStartAfter(mark);
      after.collapse(true);
      sel.addRange(after);
    } else {
      const textNode = document.createTextNode(plain);
      range.insertNode(textNode);
      sel.removeAllRanges();
      const after = document.createRange();
      after.setStartAfter(textNode);
      after.collapse(true);
      sel.addRange(after);
    }
    syncEditorChange(serializeEditor(el));
  }

  async function saveBookPage() {
    const cleanTitle = draftTitle.trim();
    const cleanContent = draftContent.trim();
    if (!cleanTitle || !cleanContent) {
      action.setMessage('Nhập tiêu đề và nội dung trước khi lưu trang ghi chú.');
      return;
    }
    const targetNote = !isNewPage ? selectedNote : null;
    await action.run(async () => {
      const saved = await apiFetch<Note>('/api/v1/student/notes' + (targetNote ? '/' + targetNote.id : ''), {
        method: targetNote ? 'PUT' : 'POST',
        body: JSON.stringify({
          title: cleanTitle,
          content: cleanContent,
          topic_id: targetNote?.topic_id || null,
          group_id: draftGroupId || null,
        }),
      });
      setIsNewPage(false);
      if (saved?.id) setSelectedId(saved.id);
      notes.refresh();
      action.setMessage(targetNote ? 'Đã lưu thay đổi vào trang sổ.' : 'Đã lưu trang ghi chú mới.');
    });
  }

  function closeBookNote() {
    setSelectedId(null);
    setIsNewPage(false);
    setDraftTitle('');
    setDraftContent('');
    setDraftGroupId(activeGroup?.id || '');
  }

  function openEditNote(note: Note) {
    setEditing(note);
    setFormOpen(true);
  }

  const isDirty = isNewPage
    ? Boolean(draftTitle.trim() || draftContent.trim())
    : Boolean(selectedNote && (draftTitle !== selectedNote.title || draftContent !== selectedNote.content || draftGroupId !== (selectedNote.group_id || '')));

  return <div className={'student-notebook' + (bookMode ? ' is-book-mode' : '')}>
    {bookMode && !bookOpen && <div className="nb-book-stage">
      <div className="nb-book-closed" role="button" tabIndex={0} aria-label="Mở cuốn sổ tay ghi chú" onClick={() => setBookOpen(true)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setBookOpen(true); } }}>
        <div className="nb-book-spine" aria-hidden="true"/>
        <div className="nb-book-cover-front">
          <div className="nb-book-cover-frame">
            <span className="nb-book-cover-kicker">HÀNH TRÌNH LỊCH SỬ VIỆT NAM</span>
            <h3 className="nb-book-cover-title">Sổ Tay Ghi Chú</h3>
            <p className="nb-book-cover-sub">Ghi chép bài học, mốc sự kiện và thẻ ôn cá nhân</p>
            <div className="nb-book-cover-meta">
              <span>{totalPlainNotes} ghi chú</span>
              <span>{allCards.length} thẻ ôn</span>
            </div>
            <span className="nb-book-cover-cta">Bấm để mở cuốn sổ →</span>
          </div>
        </div>
        <div className="nb-book-pages-edge" aria-hidden="true"/>
      </div>
    </div>}

    {(!bookMode || bookOpen) && <div className={bookMode ? 'nb-book-open-shell' : ''}>
    {!personalCards&&!cardsOnly&&<div className="student-notebook__toolbar">
      <div className="student-notebook__tabs" role="tablist" aria-label="Nội dung sổ tay">
        <button type="button" role="tab" aria-selected={tab === 'notes'} className={tab === 'notes' ? 'is-active' : ''} onClick={() => {setTab('notes');setIsNewPage(false);setSelectedId(null);}}>Ghi chú <span>{totalPlainNotes}</span></button>
        {!notesOnly&&<button type="button" role="tab" aria-selected={tab === 'cards'} className={tab === 'cards' ? 'is-active' : ''} onClick={() => setTab('cards')}>Thẻ ôn <span>{cardList.length}</span></button>}
      </div>
      {!bookMode && <button type="button" className="student-notebook__new student-notebook__primary" onClick={formOpen ? closeForm : openNewNote}>{formOpen ? 'Đóng biểu mẫu' : 'Tạo ghi chú'}</button>}
    </div>}

    <Feedback {...action}/>

    {!bookMode&&!personalCards&&!cardsOnly&&tab!=='cards'&&<>
      {groups.error?<div className="student-notebook__notice" role="status"><span>Chưa tải được nhóm ghi chú.</span><button type="button" onClick={groups.refresh}>Thử lại</button></div>:<Load {...groups}/>}
      <div className="student-notebook__actions student-notebook__filter">
        <label>Nhóm ghi chú<select value={groupFilter} disabled={action.busy} onChange={event=>{setGroupFilter(event.target.value);setNotePage(1);setSelectedId(null);setIsNewPage(false);setGroupEditor(null);closeForm();}}>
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
    {!bookMode&&!personalCards&&!cardsOnly&&formOpen && <form key={editing?.id ?? 'new'} className="student-notebook__form" onSubmit={event => {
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
      {bookMode ? (
        <div className={'nb-book-spread' + (noteViewMode === 'paged' ? ' is-paged-spread' : '')} aria-label="Sổ tay hai trang">
          <div className="nb-page nb-page--left">
            <div className="nb-page-header">
              <span className="nb-page-label">Mục lục trang ghi chú</span>
              <span className="nb-page-count">{noteTotal} trang</span>
            </div>
            <div className="nb-left-controls">
              <div className="nb-left-search-row">
                <input type="search" className="nb-ios-search" value={noteSearch} onChange={e=>{setNoteSearch(e.target.value);setNotePage(1);}} placeholder="Tìm kiếm trong sổ tay…" aria-label="Tìm kiếm ghi chú"/>
                <button
                  type="button"
                  className="nb-gemini-plus"
                  disabled={action.busy}
                  title="Trang ghi chú mới"
                  aria-label="Trang ghi chú mới"
                  onClick={openNewNote}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                </button>
              </div>
            </div>
            {!notes.loading && !notes.error && noteList.length === 0 && (
              <p className="student-notebook__empty">{searchTerm ? 'Không tìm thấy ghi chú phù hợp.' : tab==='timeline'?'Chưa có mốc được lưu.':tab==='sources'?'Chưa có tư liệu đã lưu.':'Chưa có trang ghi chú nào. Bấm nút "+" ở trên để bắt đầu viết.'}</p>
            )}
            <div className="nb-ios-list" aria-label="Danh sách ghi chú">
              {visibleNotes.map((note, idx) => <button key={note.id} type="button" className={`nb-ios-item ${!isNewPage && selectedId === note.id ? 'is-selected' : ''}`} onClick={() => selectBookNote(note)} aria-current={!isNewPage && selectedId === note.id ? 'page' : undefined}>
                <div className="nb-ios-item__top">
                  <strong>{note.title}</strong>
                  <span className="nb-page-num">Tr. {(currentNotePage - 1) * PAGE_SIZE + idx + 1}</span>
                </div>
                <span className="nb-ios-item__preview">{stripHighlightTags(note.content)}</span>
                <small>{new Date(note.created_at).toLocaleString('vi-VN')}</small>
              </button>)}
            </div>
            {noteTotal > 0 && (
              <div className="nb-left-pager" role="navigation" aria-label="Phân trang ghi chú">
                <button type="button" disabled={currentNotePage <= 1 || notes.loading} onClick={() => setNotePage(p => Math.max(1, p - 1))}>← Trước</button>
                <span>Trang {currentNotePage} / {notePages}</span>
                <button type="button" disabled={currentNotePage >= notePages || notes.loading} onClick={() => setNotePage(p => Math.min(notePages, p + 1))}>Sau →</button>
              </div>
            )}
          </div>

          <div className="nb-book-crease" aria-hidden="true"/>

          <div ref={rightPageRef} className={'nb-page nb-page--right' + (noteViewMode === 'paged' ? ' is-paged-mode' : '')}>
            <button type="button" className="nb-book-close-x" title="Đóng bìa sổ" aria-label="Đóng bìa sổ" onClick={() => setBookOpen(false)}>✕</button>
            {(isNewPage || selectedNote) ? (
              <div key={pageTurnKey} className="nb-ios-editor">
                <div className="nb-ios-editor__meta">
                  <span>{isNewPage ? 'Trang ghi chú mới' : new Date(selectedNote!.created_at).toLocaleString('vi-VN')}</span>
                  <div className="nb-ios-editor__meta-right">
                    <div className="nb-mode-switch" role="group" aria-label="Chế độ hiển thị trang ghi chú">
                      <button type="button" className={noteViewMode === 'paged' ? 'is-active' : ''} aria-pressed={noteViewMode === 'paged'} onClick={() => switchNoteViewMode('paged')}>Lật trang</button>
                      <button type="button" className={noteViewMode === 'full' ? 'is-active' : ''} aria-pressed={noteViewMode === 'full'} onClick={() => switchNoteViewMode('full')}>Toàn bộ</button>
                    </div>
                    <button type="button" className="nb-close-note-btn" onClick={closeBookNote}>Đóng ghi chú</button>
                  </div>
                </div>

                <div className="nb-hl-bar" role="toolbar" aria-label="Bút dạ highlight">
                  <button
                    type="button"
                    className={'nb-hl-pen' + (hlMode ? ' is-active' : '')}
                    aria-pressed={hlMode}
                    title={hlMode ? 'Bấm lần nữa để tắt chế độ bút dạ' : 'Bật chế độ bút dạ — bôi đen chữ là tự tô màu'}
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => setHlMode(prev => !prev)}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg>
                    <span className="nb-hl-pen__swatch" style={{backgroundColor: hlColor}} aria-hidden="true"/>
                    <span className="nb-hl-pen__label">{hlMode ? 'Đang bật bút dạ' : 'Bút dạ'}</span>
                  </button>
                  <div className="nb-hl-swatches" role="group" aria-label="Chọn màu bút dạ">
                    {HL_COLORS.map(c => (
                      <button
                        key={c.hex}
                        type="button"
                        className={'nb-hl-dot' + (hlColor === c.hex ? ' is-active' : '')}
                        style={{backgroundColor: c.hex}}
                        title={`Chọn màu ${c.name} và bật bút dạ`}
                        aria-label={`Highlight màu ${c.name}`}
                        aria-pressed={hlColor === c.hex}
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => { setHlColor(c.hex); setHlMode(true); applyHighlight(c.hex, true); }}
                      />
                    ))}
                  </div>
                  <button type="button" className="nb-hl-clear" title="Bỏ highlight ở đoạn hoặc dòng đang chọn" onMouseDown={e => e.preventDefault()} onClick={() => applyHighlight(null)}>Bỏ màu</button>
                </div>

                {subPage === 0 || noteViewMode === 'full' ? (
                  <input
                    className="nb-ios-title"
                    value={draftTitle}
                    disabled={action.busy}
                    maxLength={200}
                    placeholder="Tiêu đề trang ghi chú…"
                    onChange={e => setDraftTitle(e.target.value)}
                  />
                ) : (
                  <div className="nb-ios-title-cont">
                    <span>{draftTitle || 'Trang ghi chú'}</span>
                    <small>Trang {subPage + 1} / {bookPages.length}</small>
                  </div>
                )}

                <div
                  ref={editorRef}
                  className={'nb-ios-body nb-ios-rich' + (hlMode ? ' is-hl-mode' : '') + (noteViewMode === 'paged' ? ' is-paged-body' : '')}
                  contentEditable={!action.busy}
                  suppressContentEditableWarning
                  role="textbox"
                  aria-multiline="true"
                  aria-label="Nội dung trang ghi chú"
                  data-placeholder={subPage > 0 ? 'Viết tiếp nội dung trên trang mới này…' : 'Bắt đầu viết ghi chú của em lên trang giấy này…'}
                  onInput={e => syncEditorChange(serializeEditor(e.currentTarget))}
                  onMouseUp={() => { if (hlMode) applyHighlight(hlColor, true); }}
                  onKeyUp={e => { if (hlMode && e.shiftKey) applyHighlight(hlColor, true); }}
                />

                {noteViewMode === 'paged' && (
                  <div className="nb-subpage-bar" role="navigation" aria-label="Lật trang trong ghi chú">
                    <button type="button" disabled={subPage <= 0 || Boolean(turnAnim)} onClick={() => finishPageTurn('prev', 0.04)}>← Trang trước</button>
                    <span className="nb-subpage-indicator">Trang {subPage + 1} / {bookPages.length}</span>
                    <div className="nb-subpage-bar__right">
                      {subPage < bookPages.length - 1 ? (
                        <button type="button" disabled={Boolean(turnAnim)} onClick={() => finishPageTurn('next', 0.04)}>Trang sau →</button>
                      ) : (
                        <button type="button" className="nb-subpage-add" disabled={Boolean(turnAnim)} onClick={() => finishPageTurn('next', 0.04, true)}>+ Sang trang viết mới</button>
                      )}
                    </div>
                  </div>
                )}

                <div className="student-notebook__actions nb-ios-footer">
                  <button type="button" className="student-notebook__primary" disabled={action.busy || !draftTitle.trim() || !draftContent.trim()} onClick={() => void saveBookPage()}>
                    {action.busy ? 'Đang lưu…' : 'Lưu trang'}
                  </button>
                  {!isNewPage && selectedNote && <>
                    <button type="button" disabled={action.busy} onClick={() => void action.run(async () => {
                      const cleanTitle = draftTitle.trim();
                      const cleanContent = draftContent.trim();
                      if (cleanTitle && cleanContent && (cleanTitle !== selectedNote.title || cleanContent !== selectedNote.content)) {
                        await apiFetch('/api/v1/student/notes/' + selectedNote.id, {
                          method: 'PUT',
                          body: JSON.stringify({title: cleanTitle, content: cleanContent, topic_id: selectedNote.topic_id || null, group_id: draftGroupId || null}),
                        });
                        notes.refresh();
                      }
                      const res = await apiFetch<{deck:{id:string;title:string};count:number;used_ai:boolean}>('/api/v1/student/flashcards/ai-deck-from-note/' + selectedNote.id, {method: 'POST'});
                      decks.refresh();
                      cards.refresh();
                      setDeckFilter(res.deck.id);
                      setCardPage(1);
                      setTab('cards');
                      action.setMessage(res.used_ai ? `AI đã tạo bộ "${res.deck.title}" gồm ${res.count} thẻ ôn tập.` : `Đã tạo bộ "${res.deck.title}" gồm ${res.count} thẻ ôn (AI tạm bận).`);
                    })}>{action.busy ? 'AI đang tạo bộ thẻ…' : 'AI tạo bộ thẻ ôn'}</button>
                    <button type="button" className="student-notebook__danger" disabled={action.busy} onClick={() => void action.run(async () => {
                      await apiFetch('/api/v1/student/notes/' + selectedNote.id, {method: 'DELETE'});
                      setSelectedId(null);
                      setIsNewPage(false);
                      setDraftTitle('');
                      setDraftContent('');
                      notes.refresh();
                      cards.refresh();
                      action.setMessage('Đã xóa trang ghi chú.');
                    })}>Xóa trang</button>
                  </>}
                </div>
                {noteViewMode === 'paged' && <>
                  <button
                    type="button"
                    className="nb-page-curl nb-page-curl--next"
                    title={subPage < bookPages.length - 1 ? 'Giữ chuột kéo sang trái hoặc bấm để lật trang sau' : 'Giữ chuột kéo sang trái hoặc bấm để mở trang viết mới'}
                    aria-label={subPage < bookPages.length - 1 ? 'Lật sang trang sau' : 'Mở trang viết mới'}
                    onPointerDown={e => onCurlPointerDown('next', e, subPage >= bookPages.length - 1)}
                    onPointerMove={onCurlPointerMove}
                    onPointerUp={onCurlPointerUp}
                  />
                  {subPage > 0 && (
                    <button
                      type="button"
                      className="nb-page-curl nb-page-curl--prev"
                      title="Giữ chuột kéo sang phải hoặc bấm để lật về trang trước"
                      aria-label="Lật về trang trước"
                      onPointerDown={e => onCurlPointerDown('prev', e)}
                      onPointerMove={onCurlPointerMove}
                      onPointerUp={onCurlPointerUp}
                    />
                  )}
                </>}
                {turnAnim && (() => {
                  const p = turnAnim.dir === 'next' ? turnAnim.progress : (1 - turnAnim.progress);
                  const foldX = Math.max(0, Math.min(100, (1 - p) * 100));
                  const arch = Math.sin(Math.PI * p);
                  const curlWidth = Math.max(2, arch * 30);
                  const tilt = turnAnim.dir === 'next' ? (-3.5 * arch) : (3.5 * arch);
                  return (
                    <div className={'nb-curl-stage' + (turnAnim.animating ? ' is-animating' : '')} aria-hidden="true">
                      {/* Remaining old-page veil to the left of the fold */}
                      <div
                        className="nb-curl-old"
                        style={{width: `${foldX}%`}}
                      />
                      {/* Soft shadow cast by the curved page onto the newly revealed page on the right */}
                      <div
                        className="nb-curl-cast-shadow"
                        style={{
                          left: `${foldX}%`,
                          width: `${Math.max(4, arch * 18)}%`,
                          opacity: 0.55 * arch,
                        }}
                      />
                      {/* Curved back-of-paper flap with cylindrical paper highlight */}
                      <div
                        className="nb-curl-flap"
                        style={{
                          left: `${Math.max(0, foldX - curlWidth)}%`,
                          width: `${curlWidth}%`,
                          opacity: Math.min(1, arch * 2.4),
                          transform: `skewY(${tilt}deg)`,
                        }}
                      />
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="nb-ios-empty-page">
                <p>Chọn một trang bên trái để đọc &amp; chỉnh sửa trực tiếp, hoặc bấm nút <strong>+</strong> để viết ghi chú mới.</p>
                <button type="button" className="student-notebook__primary" onClick={openNewNote}>+ Viết trang mới ngay</button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {!notes.loading && !notes.error && noteList.length === 0 && <p className="student-notebook__empty">{tab==='timeline'?'Chưa có mốc được lưu. Mở hành trình học và lưu một mốc diễn biến đã duyệt.':tab==='sources'?'Chưa có tư liệu đã lưu. Hãy chọn một đoạn trong tài liệu gốc và lưu vào Sổ tay.':'Bạn chưa có ghi chú. Hãy tạo ghi chú mới hoặc lưu đoạn trích khi đọc học liệu.'}</p>}
          {noteList.length > 0 && <div className="student-notebook__layout">
            <div className="student-notebook__list" aria-label="Danh sách ghi chú">
              {visibleNotes.map(note => <button key={note.id} type="button" className={`student-notebook__note ${selectedId === note.id ? 'is-selected' : ''}`} onClick={() => setSelectedId(selectedId === note.id ? null : note.id)} aria-expanded={selectedId === note.id}>
                <strong>{note.title}</strong>
                <span>{note.content}</span>
                <small>{new Date(note.created_at).toLocaleString('vi-VN')}</small>
              </button>)}
              {notePages > 1 && <ListPagination page={currentNotePage} pages={notePages} label="ghi chú" onChange={next=>{setNotePage(next);setSelectedId(null);}}/>}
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
        </>
      )}
    </div>}

    {(cardsOnly || tab === 'cards') && <div role="tabpanel" className="student-notebook__panel">
      {decks.error?<div className="student-notebook__notice" role="status"><span>Chưa tải được bộ thẻ.</span><button type="button" onClick={decks.refresh}>Thử lại</button></div>:<Load {...decks}/>}
      {!personalCards ? (
        <div className="qz-toolbar">
          {deckOverview ? (
            <>
              <div className="qz-toolbar__title">
                <h3>Bộ thẻ ôn tập</h3>
                <span>{listedDecks.length} bộ · {allCards.length} thẻ</span>
              </div>
              <div className="qz-toolbar__actions">
                <select className="qz-sort-select" aria-label="Sắp xếp bộ thẻ" value={deckSort} onChange={e=>{setDeckSort(e.target.value as 'due'|'count'|'name');setDeckPage(1);}}>
                  <option value="due">Cần ôn trước</option>
                  <option value="count">Nhiều thẻ nhất</option>
                  <option value="name">Tên A → Z</option>
                </select>
                <button type="button" className="student-notebook__primary" disabled={action.busy||decks.loading||Boolean(decks.error)} onClick={()=>{setCardEditor(null);setDeckEditor({id:'',title:''});}}>+ Tạo bộ thẻ</button>
              </div>
            </>
          ) : (
            <>
              <div className="qz-toolbar__title">
                <button type="button" className="qz-back-btn" disabled={action.busy} onClick={()=>selectDeck('all')}>← Bộ thẻ</button>
                <h3>{activeDeck?.title ?? (deckFilter==='unassigned'?'Thẻ chưa phân bộ':'Bộ thẻ đã chọn')}</h3>
              </div>
              <div className="qz-toolbar__actions">
                <div className="qz-view-toggle" role="group" aria-label="Chế độ xem thẻ">
                  <button type="button" className={cardViewMode==='study'?'is-active':''} aria-pressed={cardViewMode==='study'} onClick={()=>setCardViewMode('study')}>Lật thẻ</button>
                  <button type="button" className={cardViewMode==='list'?'is-active':''} aria-pressed={cardViewMode==='list'} onClick={()=>setCardViewMode('list')}>Danh sách</button>
                </div>
                <button type="button" className="student-notebook__primary" disabled={action.busy||decks.loading||Boolean(decks.error)} onClick={()=>{setDeckEditor(null);setCardEditor({id:'',front:'',back:'',due_at:'',deck_id:activeDeck?.id});}}>+ Thêm thẻ</button>
                {activeDeck&&<>
                  <button type="button" disabled={action.busy||Boolean(decks.error)} onClick={()=>{setCardEditor(null);setDeckEditor(activeDeck);}}>Đổi tên</button>
                  <button type="button" className="student-notebook__danger" disabled={action.busy} onClick={()=>{if(window.confirm('Xóa bộ thẻ? Các thẻ vẫn còn trong nhóm Chưa phân bộ.'))void action.run(async()=>{
                    await apiFetch(deckApi+'/'+activeDeck.id,{method:'DELETE'});
                    selectDeck('all');decks.refresh();cards.refresh();
                    action.setMessage('Đã xóa bộ thẻ.');
                  });}}>Xóa bộ</button>
                </>}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="student-notebook__actions student-notebook__filter">
          <label>Bộ thẻ<select value={deckFilter} onChange={e=>selectDeck(e.target.value)}>
            <option value="all">Tất cả thẻ</option><option value="unassigned">Chưa phân bộ</option>
            {decks.data?.map(deck=><option key={deck.id} value={deck.id}>{deck.title}</option>)}
          </select></label>
          <button type="button" disabled={action.busy||decks.loading||Boolean(decks.error)} onClick={()=>{setCardEditor(null);setDeckEditor({id:'',title:''});}}>Tạo bộ thẻ</button>
          <button type="button" disabled={action.busy||decks.loading||Boolean(decks.error)} className="student-notebook__primary" onClick={()=>{setDeckEditor(null);setCardEditor({id:'',front:'',back:'',due_at:'',deck_id:activeDeck?.id});}}>Tạo thẻ ghi nhớ</button>
        </div>
      )}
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
        {!cards.loading&&!cards.error&&listedDecks.length===0&&<p className="student-notebook__empty">Em chưa có bộ thẻ nào. Bấm <strong>+ Tạo bộ thẻ</strong> hoặc dùng <strong>AI tạo bộ thẻ ôn</strong> từ trang ghi chú.</p>}
        {listedDecks.length>0&&<>
          <div className="qz-deck-grid" aria-label="Danh sách bộ thẻ ôn">
            {visibleDecks.map(deck=>{
              const count = deckCounts.get(deck.id) ?? {total: 0, due: 0};
              const mastered = Math.max(0, count.total - count.due);
              const pct = count.total > 0 ? Math.round((mastered / count.total) * 100) : 0;
              return <button key={deck.id} type="button" className="qz-deck-card" disabled={action.busy} onClick={()=>selectDeck(deck.id)} aria-label={(count.total?'Ôn bộ thẻ: ':'Mở bộ thẻ: ')+deck.title}>
                <div className="qz-deck-card__badges">
                  <span className="qz-badge">{count.total} thẻ</span>
                  {count.total > 0 && (count.due > 0
                    ? <span className="qz-badge qz-badge--due">{count.due} cần ôn</span>
                    : <span className="qz-badge qz-badge--done">Đã thuộc</span>)}
                </div>
                <h4 className="qz-deck-card__title">{deck.title}</h4>
                <div className="qz-deck-card__progress">
                  <div className="qz-deck-card__bar"><span style={{width: `${pct}%`}}/></div>
                  <small>{count.total > 0 ? `${mastered}/${count.total} đã nhớ` : 'Chưa có thẻ'}</small>
                </div>
                <span className="qz-deck-card__cta">{count.total > 0 ? 'Bắt đầu lật thẻ →' : 'Mở bộ thẻ →'}</span>
              </button>;
            })}
          </div>
          {deckPages > 1 && <ListPagination page={currentDeckPage} pages={deckPages} label="bộ thẻ" onChange={setDeckPage}/>}
        </>}
      </>}
      {!deckOverview&&!cards.loading&&!cards.error&&cardList.length===0&&<p className="student-notebook__empty">{!personalCards?'Bộ này chưa có thẻ nào. Bấm + Thêm thẻ để tạo thẻ đầu tiên.':'Chưa có thẻ cá nhân. Bấm Tạo thẻ ghi nhớ để bắt đầu.'}</p>}
      {!deckOverview&&cardList.length>0&&!personalCards&&cardViewMode==='study'&&currentStudyCard&&(() => {
        const card = currentStudyCard;
        const due = Date.parse(card.due_at) <= now;
        const flipped = Boolean(showBack[card.id]);
        const progressPct = Math.round(((safeStudyIndex + 1) / studyCards.length) * 100);
        return <div className="qz-study-shell">
          <div className="qz-study-progress">
            <div className="qz-study-progress__bar"><span style={{width: `${progressPct}%`}}/></div>
            <span className="qz-study-progress__label">Thẻ {safeStudyIndex + 1} / {studyCards.length}</span>
          </div>

          <div className="qz-stage">
            <button type="button" className="qz-card-flip" aria-pressed={flipped} onClick={() => setShowBack(prev => ({...prev, [card.id]: !prev[card.id]}))}>
              <span className="qz-card-faces">
                <span className="qz-card-face qz-card-face--front" aria-hidden={flipped}>
                  <span className="qz-card-pill">Mặt trước · Câu hỏi</span>
                  <span className="qz-card-text">{card.front}</span>
                  <span className="qz-card-hint">Bấm vào thẻ hoặc nhấn phím Space để lật xem đáp án</span>
                </span>
                <span className="qz-card-face qz-card-face--back" aria-hidden={!flipped}>
                  <span className="qz-card-pill qz-card-pill--back">Mặt sau · Đáp án</span>
                  <span className="qz-card-text">{card.back}</span>
                  <span className="qz-card-hint">Bấm vào thẻ để quay lại câu hỏi</span>
                </span>
              </span>
            </button>
          </div>

          {flipped && due && <div className="qz-review-bar">
            <button type="button" className="qz-review-btn qz-review-btn--again" disabled={action.busy} onClick={() => void action.run(async () => {
              await apiFetch('/api/v1/student/flashcards/' + card.id + '/review', {method: 'POST', body: JSON.stringify({remembered: false, expected_due_at: card.due_at})});
              setShowBack(prev => ({...prev, [card.id]: false}));
              setStudyIndex(i => (i + 1) % studyCards.length);
              cards.refresh();
            })}>Chưa nhớ · Ôn lại</button>
            <button type="button" className="qz-review-btn qz-review-btn--good" disabled={action.busy} onClick={() => void action.run(async () => {
              await apiFetch('/api/v1/student/flashcards/' + card.id + '/review', {method: 'POST', body: JSON.stringify({remembered: true, expected_due_at: card.due_at})});
              setShowBack(prev => ({...prev, [card.id]: false}));
              setStudyIndex(i => Math.min(studyCards.length - 1, i + 1));
              cards.refresh();
            })}>Đã nhớ ✓</button>
          </div>}

          <div className="qz-nav-bar">
            <button type="button" className="qz-nav-btn" disabled={safeStudyIndex === 0} onClick={() => setStudyIndex(i => Math.max(0, i - 1))}>← Thẻ trước</button>
            <button type="button" className="qz-nav-btn qz-nav-btn--ghost" onClick={shuffleStudyCards} title="Xáo trộn thứ tự các thẻ">Trộn thẻ</button>
            <button type="button" className="qz-nav-btn" disabled={safeStudyIndex >= studyCards.length - 1} onClick={() => setStudyIndex(i => Math.min(studyCards.length - 1, i + 1))}>Thẻ tiếp →</button>
          </div>

          <div className="qz-card-meta-bar">
            <small>{due ? 'Trạng thái: Đến hạn ôn ngay' : `Lịch ôn tiếp: ${new Date(card.due_at).toLocaleString('vi-VN')}`}</small>
            <div className="student-notebook__actions">
              <button type="button" disabled={action.busy} onClick={()=>{setDeckEditor(null);setCardEditor(card);}}>Sửa thẻ</button>
              <button type="button" className="student-notebook__danger" disabled={action.busy} onClick={()=>{if(window.confirm('Xóa thẻ này? Ghi chú gốc vẫn được giữ.'))void action.run(async()=>{
                await apiFetch(cardApi+'/'+card.id,{method:'DELETE'});
                if(cardEditor?.id===card.id)setCardEditor(null);
                setStudyIndex(i => Math.max(0, Math.min(i, studyCards.length - 2)));
                cards.refresh();action.setMessage('Đã xóa thẻ.');
              });}}>Xóa thẻ</button>
            </div>
          </div>
        </div>;
      })()}
      {!deckOverview&&cardList.length>0&&(personalCards||cardViewMode==='list')&&<>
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
        {cardPages > 1 && <ListPagination page={currentCardPage} pages={cardPages} label="thẻ ghi nhớ" onChange={setCardPage}/>}
      </>}
    </div>}
    </div>}
  </div>;
}
