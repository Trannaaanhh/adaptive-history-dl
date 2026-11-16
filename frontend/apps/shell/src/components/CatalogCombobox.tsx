import {useId,useRef,useState,type RefObject,type KeyboardEvent} from 'react';
import {Check} from 'lucide-react';
import './CatalogCombobox.css';

export type CatalogOption={value:string;label:string;description?:string};
const normalize=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('vi').replace(/đ/g,'d').trim();

export default function CatalogCombobox({label,value,selectedValue,options,onInput,onSelect,inputRef,required=false,maxLength=200,placeholder,toggleLabel="▾",emptyLabel="Không có mục phù hợp"}: {
  label:string;value:string;selectedValue?:string;options:CatalogOption[];
  onInput:(value:string)=>void;onSelect:(option:CatalogOption)=>void;
  inputRef?:RefObject<HTMLInputElement>;required?:boolean;maxLength?:number;placeholder:string;toggleLabel?:string;emptyLabel?:string;
}) {
  const id=useId(),localRef=useRef<HTMLInputElement>(null),control=inputRef??localRef;
  const[open,setOpen]=useState(false),[filtering,setFiltering]=useState(false),[active,setActive]=useState(-1);
  const matches=filtering?options.filter(option=>normalize(option.label+' '+(option.description||'')).includes(normalize(value))):options;
  const choose=(option:CatalogOption)=>{onSelect(option);setOpen(false);setFiltering(false);setActive(-1);};
  function keyDown(event:KeyboardEvent<HTMLInputElement>) {
    if(event.key==='ArrowDown'||event.key==='ArrowUp') {
      event.preventDefault();setOpen(true);
      const next=event.key==='ArrowDown'?Math.min(active+1,matches.length-1):(active<0?matches.length-1:Math.max(active-1,0));
      setActive(next);requestAnimationFrame(()=>document.getElementById(`${id}-${next}`)?.scrollIntoView({block:'nearest'}));
    } else if(event.key==='Enter'&&open&&active>=0&&matches[active]) {event.preventDefault();choose(matches[active]);}
    else if(event.key==='Escape') {event.preventDefault();setOpen(false);setActive(-1);}
    else if(event.key==='Tab') {setOpen(false);}
  }
  return <div className="catalog-combobox" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))setOpen(false);}}>
    <div className="catalog-combobox__control">
      <input ref={control} role="combobox" aria-label={label} aria-autocomplete="list" aria-expanded={open}
        aria-controls={`${id}-options`} aria-activedescendant={open&&active>=0?`${id}-${active}`:undefined}
        value={value} required={required} maxLength={maxLength} placeholder={placeholder} autoComplete="off"
        onFocus={()=>{setOpen(true);setFiltering(false);setActive(-1);}}
        onChange={event=>{onInput(event.target.value);setFiltering(true);setOpen(true);setActive(-1);}}
        onKeyDown={keyDown}/>
      <button type="button" className="catalog-combobox__toggle" tabIndex={-1} aria-label={`Mở danh mục ${label.toLocaleLowerCase('vi')}`}
        onMouseDown={event=>event.preventDefault()} onClick={()=>{const next=!open;setOpen(next);setFiltering(false);setActive(-1);if(next)control.current?.focus();}}>
        {toggleLabel}
      </button>
    </div>
    {open&&<ul id={`${id}-options`} role="listbox" aria-label={`Danh mục ${label.toLocaleLowerCase('vi')}`} className="catalog-combobox__options">
      {matches.map((option,index)=><li key={option.value} id={`${id}-${index}`} role="option" aria-selected={option.value===selectedValue}
        className={active===index?'is-active':''} onMouseDown={event=>event.preventDefault()}
        onMouseEnter={()=>setActive(index)} onClick={()=>choose(option)}>
        <span><span>{option.label}</span>{option.description&&<small>{option.description}</small>}</span>
        {option.value===selectedValue&&<Check size={16} aria-hidden="true"/>}
      </li>)}
      {!matches.length&&<li role="option" aria-disabled="true" className="catalog-combobox__empty">{emptyLabel}</li>}
    </ul>}
  </div>;
}
