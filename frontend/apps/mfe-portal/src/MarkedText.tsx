import {Fragment} from 'react';
export default function MarkedText({text,quotes}:{text:string;quotes:string[]}){
 const ranges: {start:number;end:number}[]=[];
 for(const quote of quotes.filter(Boolean)){let start=text.indexOf(quote);while(start>=0){ranges.push({start,end:start+quote.length});start=text.indexOf(quote,start+quote.length);}}
 ranges.sort((a,b)=>a.start-b.start);let cursor=0;const parts=[];
 for(const range of ranges){if(range.start<cursor)continue;parts.push(<Fragment key={range.start}>{text.slice(cursor,range.start)}<mark>{text.slice(range.start,range.end)}</mark></Fragment>);cursor=range.end;}
 parts.push(text.slice(cursor));return <>{parts}</>;
}
