import {apiFetch} from '@adaptive-history/shared-types';

export const SLIDE_DECKS_PATH='/api/v1/teacher/slide-decks';
export type SlideSource={title:string;url?:string|null;document_id?:string|null;lesson_plan_id?:string|null};
export type StudioSlide={id:string;kind:string;title:string;body:string;left?:string;right?:string;notes?:string;image_data?:string;image_url?:string|null;svg?:string;video_url?:string|null;events?:{date:string;label:string}[];options?:string[];correct_index?:number|null;sources:SlideSource[]};
export type TemplateId='heritage'|'sources'|'chronology';
export type SlideTemplate={id:TemplateId;name:string;description:string;background:string;ink:string;accent:string;font:string;layout:string};
export type DeckContent={slides:StudioSlide[];sources:SlideSource[];template_id?:TemplateId;canva_edit_url?:string|null;canva_present_url?:string|null};
export type SlideDeck={id:string;classroom_id:string;lesson_plan_id:string|null;title:string;revision:number;content:DeckContent};
export type DeckSummary=Pick<SlideDeck,'id'|'classroom_id'|'title'|'revision'>;
export type DeckList={items:DeckSummary[];total:number};

export const slideDecksApi={
 list(classroomId:string,offset=0,limit=20,signal?:AbortSignal){
  const q=new URLSearchParams({offset:String(offset),limit:String(limit)});
  if(classroomId)q.set('classroom_id',classroomId);
  return apiFetch<DeckList>(`${SLIDE_DECKS_PATH}?${q}`,{signal});
 },
 get(id:string,signal?:AbortSignal){return apiFetch<SlideDeck>(`${SLIDE_DECKS_PATH}/${encodeURIComponent(id)}`,{signal});},
 fromPlan(id:string){return apiFetch<SlideDeck>(`${SLIDE_DECKS_PATH}/from-plan/${encodeURIComponent(id)}`,{method:'POST'});},
};

// Search every page of the existing list API, rather than only the visible page.
export async function searchSlideDecks(classroomId:string,query:string,offset=0,limit=20,signal?:AbortSignal):Promise<DeckList>{
 const term=query.trim().toLocaleLowerCase('vi');
 if(!term)return slideDecksApi.list(classroomId,offset,limit,signal);
 const matches:DeckSummary[]=[];
 let scanned=0;
 while(!signal?.aborted){
  const page=await slideDecksApi.list(classroomId,scanned,100,signal);
  matches.push(...page.items.filter(row=>row.title.toLocaleLowerCase('vi').includes(term)));
  scanned+=page.items.length;
  if(!page.items.length||scanned>=page.total)break;
 }
 return {items:matches.slice(offset,offset+limit),total:matches.length};
}

// The existing list response has no lesson_plan_id: inspect details without
// changing the backend contract, in bounded batches and newest-first order.
export async function findDeckForPlan(planId:string,classroomId:string,signal:AbortSignal):Promise<SlideDeck|null>{
 let offset=0;
 while(!signal.aborted){
  const page=await slideDecksApi.list(classroomId,offset,20,signal);
  for(let i=0;i<page.items.length;i+=4){
   if(signal.aborted)return null;
   const decks=await Promise.all(page.items.slice(i,i+4).map(async row=>{
    try{return await slideDecksApi.get(row.id,signal);}catch(e:any){if(e.status===404)return null;throw e;}
   }));
   if(signal.aborted)return null;
   const match=decks.find(deck=>deck?.lesson_plan_id===planId);
   if(match)return match;
  }
  offset+=page.items.length;
  if(!page.items.length||offset>=page.total)return null;
 }
 return null;
}
