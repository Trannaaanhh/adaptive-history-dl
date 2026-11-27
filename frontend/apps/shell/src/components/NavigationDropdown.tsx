import {useEffect,useLayoutEffect,useId,useRef,useState,type CSSProperties,type KeyboardEvent,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import './NavigationDropdown.css';

export type NavigationChoice={key:string;label:string;description?:string;badge?:ReactNode};
type Props={label:string;items:NavigationChoice[];activeKey?:string;onSelect:(key:string)=>void;variant?:'workspace'|'local';active?:boolean;triggerContent?:ReactNode};
const openedEvent='ah-navigation-dropdown-open';

/** Shared by Shell and separately bundled remotes; opening a menu never fetches page data. */
export default function NavigationDropdown({label,items,activeKey,onSelect,variant='local',active=false,triggerContent}:Props){
 const id=useId(),root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null);
 const [open,setOpen]=useState(false),[mobile,setMobile]=useState(()=>matchMedia('(max-width:900px)').matches),[position,setPosition]=useState<CSSProperties>({});
 const selected=items.find(item=>item.key===activeKey);
 function close(restore=false){setOpen(false);if(restore)trigger.current?.focus();}
 function show(focus?:'first'|'last'){
  if(!items.length)return;
  window.dispatchEvent(new CustomEvent(openedEvent,{detail:id}));setOpen(true);
  if(focus)requestAnimationFrame(()=>{const buttons=panel.current?.querySelectorAll<HTMLButtonElement>('[role=menuitem]');(focus==='last'?buttons?.[buttons.length-1]:buttons?.[0])?.focus();});
 }
 useEffect(()=>{const query=matchMedia('(max-width:900px)');const change=()=>{setMobile(query.matches);setOpen(false);};query.addEventListener('change',change);return()=>query.removeEventListener('change',change);},[]);
 useEffect(()=>{const other=(event:Event)=>{if((event as CustomEvent).detail!==id)setOpen(false);};window.addEventListener(openedEvent,other);return()=>window.removeEventListener(openedEvent,other);},[id]);
 useEffect(()=>{setOpen(false);},[activeKey,label,items.map(item=>item.key).join('|')]);
 useLayoutEffect(()=>{
  if(!open)return;
  const place=()=>{const rect=trigger.current?.getBoundingClientRect();if(!rect)return;const width=Math.min(380,innerWidth-24),below=innerHeight-rect.bottom-18;const top=below>=180?rect.bottom+6:Math.max(12,rect.top-Math.min(400,innerHeight-24));setPosition({left:Math.max(12,Math.min(rect.left,innerWidth-width-12)),top,width,maxHeight:Math.max(100,Math.min(480,innerHeight-top-12))});};
  place();
  const outside=(event:Event)=>{const target=event.target as Node;if(!root.current?.contains(target)&&!panel.current?.contains(target))close();};
  const escape=(event:globalThis.KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true);}};
  document.addEventListener('pointerdown',outside);document.addEventListener('focusin',outside);document.addEventListener('keydown',escape,true);window.addEventListener('resize',place);window.addEventListener('scroll',place,true);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('focusin',outside);document.removeEventListener('keydown',escape,true);window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);};
 },[open]);
 function keyboard(event:KeyboardEvent<HTMLDivElement>){
  const buttons=Array.from(panel.current?.querySelectorAll<HTMLButtonElement>('[role=menuitem]')||[]),index=buttons.indexOf(document.activeElement as HTMLButtonElement);
  let next:number|undefined;
  if(event.key==='ArrowDown')next=(index+1)%buttons.length;
  if(event.key==='ArrowUp')next=(index-1+buttons.length)%buttons.length;
  if(event.key==='Home')next=0;if(event.key==='End')next=buttons.length-1;
  if(next!==undefined&&buttons.length){event.preventDefault();buttons[next]?.focus();}
 }
 const menu=open?<div ref={panel} id={id} role="menu" aria-label={label} className={`navigation-dropdown__panel navigation-dropdown__panel--${variant}${mobile?' is-inline':''}`} style={mobile?undefined:position} onKeyDown={keyboard}>
  {items.map(item=><button key={item.key} type="button" role="menuitem" data-tab={item.key} aria-current={activeKey===item.key?'page':undefined} onClick={()=>{close(true);onSelect(item.key);}}><span className="navigation-dropdown__item-title">{item.label}{item.badge}</span>{item.description&&<small>{item.description}</small>}</button>)}
 </div>:null;
 return <div ref={root} className={`navigation-dropdown navigation-dropdown--${variant}${open?' is-open':''}`}>
  <button ref={trigger} type="button" className={`navigation-dropdown__trigger${variant==='workspace'?' history-nav__item':''}${active?' is-active':''}`} aria-label={label} aria-current={variant==='workspace'&&active?'page':undefined} aria-expanded={open} aria-haspopup="menu" aria-controls={open?id:undefined} onClick={()=>open?close():show()} onKeyDown={event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();show(event.key==='ArrowUp'?'last':'first');}}}>
   {triggerContent||<><span>{label}</span>{variant==='local'&&selected&&<span className="navigation-dropdown__selection">{selected.label}</span>}</>}<span className="navigation-dropdown__chevron" aria-hidden="true"/>
  </button>
  {mobile?menu:menu&&createPortal(menu,document.body)}
 </div>;
}
