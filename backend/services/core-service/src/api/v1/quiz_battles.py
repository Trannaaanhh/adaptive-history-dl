from src.services.workspace_grants import feature_user
"""Server-timed two-player quizzes; answer keys never leave an active room."""
import secrets
from datetime import datetime,timezone,timedelta
from uuid import UUID
from typing import Literal
from fastapi import APIRouter,Depends,HTTPException
from pydantic import BaseModel,Field
from sqlalchemy import select,func,text
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.database import get_db
from src.core.security import require_role
from src.models.entities import User,Question,CATSession
from src.models.workflows import QuizBattle,BattleRating,QuestionProvenance
from src.api.v1.quiz_assignments import snapshot_questions
from src.services.document_studio import Book

router=APIRouter(prefix='/student/battles',tags=['Quiz battle'])
student=require_role(['STUDENT'])
class BattleInput(BaseModel):
    mode:Literal['SOLO','RANKED']='SOLO'
    count:Literal[5,10,15,20]=10
    seconds:Literal[10,15,20,30]=20
    topic_id:UUID|None=None
    grade:int=Field(ge=6,le=12)
    textbook:Book

async def ability(db,sid):
    return (await db.execute(select(CATSession.final_theta).where(CATSession.student_id==sid,CATSession.status=='COMPLETED').order_by(CATSession.completed_at.desc()).limit(1))).scalar_one_or_none()

async def finalize(db,room):
    if room.status!='PLAYING':return
    now=datetime.now(timezone.utc)
    count=len(room.questions)
    complete=all(len(room.answers.get(str(sid),{}))==count for sid in (room.owner_id,room.opponent_id))
    if not complete and now<room.started_at+timedelta(seconds=count*room.configuration['seconds']):return
    room.status='COMPLETED'
    if room.mode=='RANKED':
        scores={str(sid):sum(room.answers.get(str(sid),{}).get(str(i))==q['correct_index'] for i,q in enumerate(room.questions)) for sid in (room.owner_id,room.opponent_id)}
        best=max(scores.values())
        for sid in sorted((room.owner_id,room.opponent_id),key=str):
            rating=await db.get(BattleRating,sid)
            if not rating:rating=BattleRating(student_id=sid,points=0,wins=0);db.add(rating)
            won=scores[str(sid)]==best and len(set(scores.values()))>1
            rating.points+=25 if won else 10 if len(set(scores.values()))==1 else 0
            rating.wins+=int(won)

def public(room,user):
    now=datetime.now(timezone.utc)
    index=min(len(room.questions)-1,int((now-room.started_at).total_seconds()//room.configuration['seconds'])) if room.started_at else None
    result={'id':str(room.id),'code':room.code,'status':room.status,'mode':room.mode,'configuration':room.configuration,
            'started_at':room.started_at,'server_time':now,'question_index':index,'question':None,'answered':False}
    if room.status=='PLAYING':
        q=room.questions[index];result['question']={k:q[k] for k in ('id','content','options')}
        result['deadline']=room.started_at+timedelta(seconds=(index+1)*room.configuration['seconds'])
        result['answered']=str(index) in room.answers.get(str(user.id),{})
    if room.status=='COMPLETED':
        scores={str(sid):sum(room.answers.get(str(sid),{}).get(str(i))==q['correct_index'] for i,q in enumerate(room.questions)) for sid in (room.owner_id,room.opponent_id)}
        result['scores']=scores;result['winner_id']=max(scores,key=scores.get) if len(set(scores.values()))>1 else None
    return result

@router.post('')
async def create(payload:BattleInput,user:User=Depends(feature_user('student')),db:AsyncSession=Depends(get_db)):
    # Serialize matchmaking and rating settlement across HTTP workers.
    await db.execute(text('SELECT pg_advisory_xact_lock(712007)'))
    active=(await db.execute(select(QuizBattle).where(QuizBattle.status.in_(['WAITING','PLAYING'])))).scalars().all()
    for r in active:
        await finalize(db,r)
        if r.status=='WAITING' and r.created_at<datetime.now(timezone.utc)-timedelta(minutes=20):r.status='EXPIRED'
        if user.id in (r.owner_id,r.opponent_id) and r.status in ('WAITING','PLAYING'):
            await db.commit();return public(r,user)
    theta=await ability(db,user.id) if payload.mode=='RANKED' else None
    if payload.mode=='RANKED' and theta is None:raise HTTPException(422,'Hoàn thành một bài luyện tập vừa sức trước khi ghép theo năng lực')
    if payload.mode=='RANKED':
        waiting=[r for r in active if r.status=='WAITING' and r.mode=='RANKED' and r.configuration['grade']==payload.grade and r.configuration['textbook']==payload.textbook and abs(r.configuration['theta']-theta)<=.75]
        if waiting:
            r=min(waiting,key=lambda r:(abs(r.configuration['theta']-theta),r.created_at))
            r.opponent_id=user.id;r.status='PLAYING';r.started_at=datetime.now(timezone.utc);await db.commit();return public(r,user)
    count=15 if payload.mode=='RANKED' else payload.count;seconds=20 if payload.mode=='RANKED' else payload.seconds
    query=select(Question.id).join(QuestionProvenance).where(available_question(),QuestionProvenance.grade==payload.grade,QuestionProvenance.textbook==payload.textbook)
    if payload.topic_id:query=query.where(Question.topic_id==payload.topic_id)
    ids=(await db.execute(query.order_by(func.random()).limit(count))).scalars().all()
    if len(ids)<count:raise HTTPException(422,f'Ngân hàng trong phạm vi này có {len(ids)} câu; cần {count}')
    room=QuizBattle(owner_id=user.id,code=secrets.token_hex(5).upper(),mode=payload.mode,configuration={'count':count,'seconds':seconds,'grade':payload.grade,'textbook':payload.textbook,'theta':theta},questions=await snapshot_questions(db,ids))
    db.add(room);await db.commit();await db.refresh(room);return public(room,user)

@router.post('/join/{code}')
async def join(code:str,user:User=Depends(feature_user('student')),db:AsyncSession=Depends(get_db)):
    await db.execute(text('SELECT pg_advisory_xact_lock(712007)'))
    r=(await db.execute(select(QuizBattle).where(QuizBattle.code==code.upper()))).scalar_one_or_none()
    if not r or r.mode!='SOLO':raise HTTPException(404,'Không tìm thấy phòng thách đấu')
    if user.id in (r.owner_id,r.opponent_id):return public(r,user)
    if r.status!='WAITING' or r.created_at<datetime.now(timezone.utc)-timedelta(minutes=20):raise HTTPException(409,'Phòng đã đầy hoặc hết hạn')
    existing=(await db.execute(select(QuizBattle.id).where((QuizBattle.owner_id==user.id)|(QuizBattle.opponent_id==user.id),QuizBattle.status.in_(['WAITING','PLAYING'])))).first()
    if existing:raise HTTPException(409,'Hãy kết thúc phòng hiện tại trước khi tham gia')
    r.opponent_id=user.id;r.status='PLAYING';r.started_at=datetime.now(timezone.utc);await db.commit();return public(r,user)

async def owned_room(db,user,id):
    await db.execute(text('SELECT pg_advisory_xact_lock(712007)'))
    r=await db.get(QuizBattle,id)
    if not r or user.id not in (r.owner_id,r.opponent_id):raise HTTPException(404,'Không tìm thấy phòng của bạn')
    await finalize(db,r);return r

@router.get('/{room_id}')
async def room(room_id:UUID,user:User=Depends(feature_user('student')),db:AsyncSession=Depends(get_db)):
    r=await owned_room(db,user,room_id);await db.commit();return public(r,user)

class BattleAnswer(BaseModel):
    index:int=Field(ge=0,le=19)
    option:int=Field(ge=0,le=3)

@router.post('/{room_id}/answer')
async def answer(room_id:UUID,payload:BattleAnswer,user:User=Depends(feature_user('student')),db:AsyncSession=Depends(get_db)):
    r=await owned_room(db,user,room_id)
    if r.status!='PLAYING':raise HTTPException(409,'Trận chưa bắt đầu hoặc đã kết thúc')
    current=int((datetime.now(timezone.utc)-r.started_at).total_seconds()//r.configuration['seconds'])
    if payload.index!=current:raise HTTPException(409,'Câu hỏi đã hết thời gian hoặc chưa bắt đầu')
    answers={k:dict(v) for k,v in r.answers.items()};mine=answers.setdefault(str(user.id),{})
    if str(current) in mine and mine[str(current)]!=payload.option:raise HTTPException(409,'Không đổi đáp án đã nộp')
    mine[str(current)]=payload.option;r.answers=answers;await finalize(db,r);await db.commit();return public(r,user)

@router.post('/{room_id}/cancel')
async def cancel(room_id:UUID,user:User=Depends(feature_user('student')),db:AsyncSession=Depends(get_db)):
    r=await owned_room(db,user,room_id)
    if r.status!='WAITING' or r.owner_id!=user.id:raise HTTPException(409,'Chỉ chủ phòng đang chờ được hủy')
    r.status='CANCELLED';await db.commit();return public(r,user)
from src.services.publication import available_question
