"""Independent TEST cohort: 12 students + teacher/head/parent/admin; no existing account resets."""
import argparse, hashlib, json, os, secrets, subprocess, sys
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from uuid import UUID, uuid4, uuid5, NAMESPACE_URL
from urllib.parse import urlsplit, unquote

KEY = 'history-test-class12-v1'
PREFIX = 'test12_'
NAMES = ['Nguyễn Minh Anh','Trần Quang Huy','Lê Ngọc Linh','Phạm Gia Bảo','Hoàng Thu Hà','Vũ Đức Minh','Đặng Phương Anh','Bùi Tuấn Kiệt','Đỗ Khánh Vy','Ngô Hải Đăng','Dương Bảo Ngọc','Đinh Nhật Nam']
SOURCE = 'https://special.nhandan.vn/thong-cao-cua-Bo-Tong-Tu-lenh-ve-chien-dich-Dien-Bien-Phu/index.html'
TEXT = ('DỮ LIỆU TEST KỸ THUẬT - KHÔNG PHẢI SGK. Phiếu tự biên soạn để kiểm thử ứng dụng. '
        'Chiến dịch Điện Biên Phủ bắt đầu ngày 13/3/1954. Ngày 7/5/1954, quân ta giành thắng lợi tại Điện Biên Phủ. '
        'Nội dung tham khảo thông cáo của Bộ Tổng Tư lệnh được Báo Nhân Dân giới thiệu. '
        'Khi đọc tư liệu cần đối chiếu ngày bắt đầu với ngày kết thúc; nguồn dẫn được đặt riêng bên dưới. '
        'Điểm bài tập phát sinh khi người dùng thực sự nộp bài; bộ seed không tạo kết quả AI hoặc điểm học sinh.')
def uid(key): return uuid5(NAMESPACE_URL, KEY + ':' + key)
def accounts():
    return [(f'hs{i:02d}', n, 'STUDENT') for i,n in enumerate(NAMES,1)] + [('gv','Giáo viên TEST 12 người','TEACHER'),('tt','Tổ trưởng TEST 12 người','TEACHER'),('ph','Phụ huynh TEST 12 người','PARENT'),('admin','Quản trị TEST 12 người','ADMIN')]

def seed(mode, output):
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'services/core-service'))
    from sqlalchemy import create_engine, select, text, func
    from sqlalchemy.orm import Session
    from src.core.config import settings
    from src.core.security import get_password_hash, verify_password
    from src.models.entities import User, Classroom, ClassroomStudent, HistoricalPeriod, HistoricalTopic, TopicRelation, Question, QuestionOption, LearningAssignment, AssignmentTarget
    from src.models.school import StaffAssignment, ParentLink, SchoolNotice, PeerReview
    from src.models.workflows import TeachingDocument, QuestionProvenance, ContentReview, AssignmentQuiz, QuizDraft
    from src.services.document_studio import DraftQuestion, extract_document
    engine=create_engine(settings.SYNC_DATABASE_URL)
    created=[]; written=False
    def put(db, model, identity, **values):
        pk = next(iter(model.__table__.primary_key.columns)).name
        obj=db.get(model, identity)
        if obj is None:
            obj=model(**{pk:identity},**values); db.add(obj); db.flush()
        return obj
    try:
      with Session(engine) as db, db.begin():
        db.execute(text('SELECT pg_advisory_xact_lock(hashtextextended(:key,0))'),{'key':KEY})
        if mode in ('notifications-check','notifications-backfill'):
            from src.services.notification_backfill import backfill_test12
            print(json.dumps(backfill_test12(db,apply=mode=='notifications-backfill')))
            return
        if mode=='apply':
          for key,name,role in accounts():
            username=PREFIX+key; identity=uid('user-'+key)
            old=db.scalar(select(User).where((User.id==identity)|(User.username==username)))
            if old and (old.id!=identity or old.username!=username or old.role!=role): raise ValueError('Username/identity conflict: '+username)
            if not old:
                password=secrets.token_urlsafe(15)+'!7aA'
                put(db,User,identity,username=username,full_name=name,role=role,password_hash=get_password_hash(password),email=None,phone_number=None,is_active=True,is_verified=True,profile_completed=True,status='ACTIVE',permissions={})
                created.append(dict(username=username,password=password,full_name=name,role=role))
            profile={'grade':12} if role=='STUDENT' else {}
            db.execute(text('UPDATE users SET profile_data=CAST(:data AS jsonb),profile_updated_at=now() WHERE id=:id AND profile_data IS NULL'),{'id':identity,'data':json.dumps(profile)})
          room_id=uid('class')
          conflict=db.scalar(select(Classroom).where((Classroom.code=='TEST12_V1')|(Classroom.class_code=='TEST12V1')))
          if conflict and conflict.id!=room_id: raise ValueError('Class code already belongs to another class')
          put(db,Classroom,room_id,code='TEST12_V1',class_code='TEST12V1',name='[TEST] 12A-T - 12 học sinh',grade=12,school_year='2026-2027',teacher_id=uid('user-gv'),textbook='EXTENDED')
          for key,_,role in accounts():
            if role=='STUDENT': put(db,ClassroomStudent,uid('member-'+key),classroom_id=room_id,student_id=uid('user-'+key),is_active=True)
          for key,scope in [('gv','SUBJECT_TEACHER'),('gv','HOMEROOM_TEACHER'),('tt','HEAD_OF_DEPARTMENT')]:
            existing=db.scalar(select(StaffAssignment).where(StaffAssignment.classroom_id==room_id,StaffAssignment.role_scope==scope,StaffAssignment.is_active.is_(True)))
            if existing and (existing.user_id!=uid('user-'+key) or existing.academic_year!='2026-2027'):raise ValueError('Staff assignment conflict: '+scope)
            if not existing:put(db,StaffAssignment,uid('staff-'+scope),user_id=uid('user-'+key),classroom_id=room_id,role_scope=scope,academic_year='2026-2027',subject_code='HISTORY',is_active=True)
          # Reuse the canonical KT topic. The fixture must not depend on deleted seed JSON files.
          topic=db.scalar(select(HistoricalTopic).where(HistoricalTopic.code=='TOPIC_DIEN_BIEN_PHU_1954'))
          if not topic:
            period=put(db,HistoricalPeriod,UUID('a1111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),public_id='period-khang-chien-chong-phap-1945-1954',slug='khang-chien-chong-phap-1945-1954',name='Kháng chiến chống Pháp (1945–1954)',start_year=1945,end_year=1954,order_index=0)
            topic=put(db,HistoricalTopic,UUID('c1070707-cccc-cccc-cccc-cccccccccccc'),public_id='topic-dien-bien-phu-1954',period_id=period.id,code='TOPIC_DIEN_BIEN_PHU_1954',title='Chiến dịch Điện Biên Phủ (1954)',summary='Chủ đề dùng để kiểm thử phiếu học tập Điện Biên Phủ.')
          # Real DOCX generated from this self-authored fixture, not a copied textbook.
          from docx import Document
          docx=Document();docx.add_heading('[TEST] Điện Biên Phủ - Phiếu kiểm thử',0);docx.add_paragraph(TEXT);docx.add_paragraph('Nguồn tham khảo: '+SOURCE)
          buf=BytesIO();docx.save(buf);raw=buf.getvalue();body,chunks=extract_document('test.docx',raw)
          for key,status in [('published','PUBLISHED'),('pending','PENDING'),('draft','PRIVATE')]:
            d=put(db,TeachingDocument,uid('doc-'+key),owner_id=uid('user-gv'),topic_id=topic.id,title='[TEST] Phiếu Điện Biên Phủ - '+key,grade=12,textbook='EXTENDED',filename='test-dien-bien-phu.docx',sha256=hashlib.sha256(raw).hexdigest(),file_bytes=raw,text=body,chunks=chunks,status=status,source_url=SOURCE,usage_rights='Phiếu tự biên soạn phục vụ kiểm thử; không sao chép SGK')
            if key=='published':put(db,ContentReview,uid('review-doc'),entity_type='DOCUMENT',entity_id=d.id,reviewer_id=uid('user-admin'),decision='PUBLISHED',note='TEST fixture: trạng thái xuất bản dùng kiểm thử, không phải nghiệm thu học thuật.')
          base_questions=[('Chiến dịch bắt đầu vào ngày nào?', ['13/3/1954','7/5/1954','2/9/1945','30/4/1975'], 'Nội dung phiếu xác định ngày bắt đầu là 13/3/1954.'),('Thắng lợi tại Điện Biên Phủ diễn ra ngày nào?', ['7/5/1954','13/3/1954','19/8/1945','1/5/1954'], 'Ngày kết thúc thắng lợi được ghi là 7/5/1954.'),('Hai mốc bắt đầu và kết thúc thuộc năm nào?', ['1954','1945','1975','1950'], 'Cả hai mốc trong phiếu đều thuộc năm 1954.'),('Mốc nào diễn ra trước trong hai mốc của chiến dịch?', ['13/3/1954','7/5/1954','Hai ngày trùng nhau','Không có mốc thời gian'], 'Tháng 3 đứng trước tháng 5 trong cùng năm 1954.')]
          snapshots=[];draft_questions=[]
          for i in range(12):
            stem,opts,explanation=base_questions[i%4]; qid=uid('q-'+str(i));status='APPROVED' if i<8 else 'TEACHER_APPROVED' if i<11 else 'PENDING'
            content=f'[TEST {i+1:02d}] '+stem;level=['RECALL','UNDERSTAND','APPLY'][i%3]
            q=put(db,Question,qid,topic_id=topic.id,content=content,difficulty_level={'RECALL':'EASY','UNDERSTAND':'MEDIUM','APPLY':'HARD'}[level],irt_b=[-1,0,1][i%3],irt_a=1.,irt_c=.25,irt_parameter_status='ASSUMED',explanation=explanation,source_reference=SOURCE,is_active=status!='PENDING',review_status=status,created_by=uid('user-gv'),usage_scope='DEPARTMENT' if i<8 else 'CLASS_PRIVATE')
            for j,opt in enumerate(opts):put(db,QuestionOption,uid(f'opt-{i}-{j}'),question_id=qid,option_key='ABCD'[j],content=opt,is_correct=j==0,order_index=j+1)
            dq=DraftQuestion(content=content,options=opts,correct_index=0,explanation=explanation,cognitive_level=level,document_id=uid('doc-published'),chunk_id='0',source_quote=TEXT)
            draft_questions.append(dq.model_dump(mode='json'))
            if i<8:
              snapshots.append(dict(id=str(qid),topic_id=str(topic.id),content=content,options=opts,correct_index=0,explanation=explanation,cognitive_level=level,source_quote=TEXT))
              put(db,ContentReview,uid('review-q-'+str(i)),entity_type='QUESTION',entity_id=qid,reviewer_id=uid('user-admin'),decision='APPROVED',note='TEST fixture, câu biến thể chỉ để kiểm thử chức năng.')
          approved_draft=put(db,QuizDraft,uid('draft-approved'),owner_id=uid('user-gv'),document_ids=[str(uid('doc-published'))],questions=draft_questions[:8],configuration={'test_fixture':KEY},model_version='SELF_AUTHORED_TEST_NOT_AI',saved_question_ids=[])
          put(db,PeerReview,uid('peer-approved'),draft_id=approved_draft.id,classroom_id=room_id,owner_id=uid('user-gv'),snapshot={'questions':draft_questions[:8],'sources':[{'title':'[TEST] Phiếu','source_url':SOURCE,'usage_rights':'Tự biên soạn kiểm thử'}]},fingerprint=hashlib.sha256(json.dumps({'questions':approved_draft.questions,'document_ids':approved_draft.document_ids},sort_keys=True,ensure_ascii=False).encode()).hexdigest(),status='APPROVED',reviewer_id=uid('user-tt'),reviewed_at=datetime.now(timezone.utc),review_note='TEST: trạng thái thẩm định fixture, không nghiệm thu chất lượng đề.')
          for i in range(12):
            put(db,QuestionProvenance,uid('q-'+str(i)),document_id=uid('doc-published'),shared_review_id=uid('peer-approved') if i<8 else None,owner_id=uid('user-gv'),grade=12,textbook='EXTENDED',cognitive_level=draft_questions[i]['cognitive_level'],source_quote=TEXT,chunk_id='0')
          draft=put(db,QuizDraft,uid('draft'),owner_id=uid('user-gv'),document_ids=[str(uid('doc-published'))],questions=draft_questions[:4],configuration={'grade':12,'textbook':'EXTENDED','test_fixture':KEY},model_version='SELF_AUTHORED_TEST_NOT_AI',saved_question_ids=[])
          put(db,PeerReview,uid('peer'),draft_id=uid('draft'),classroom_id=room_id,owner_id=uid('user-gv'),snapshot={'questions':draft_questions[:4],'sources':[{'title':'[TEST] Phiếu','source_url':SOURCE,'usage_rights':'Tự biên soạn kiểm thử'}]},fingerprint=hashlib.sha256(json.dumps({'questions':draft.questions,'document_ids':draft.document_ids},sort_keys=True,ensure_ascii=False).encode()).hexdigest(),status='PENDING')
          activities=[{'id':'test-essay','kind':'essay','title':'[TEST] Phân biệt hai mốc','required':False,'page':1,'quote':TEXT,'prompt':'Phân biệt ngày bắt đầu và kết thúc chiến dịch trong phiếu.','outline':'Nêu hai mốc và chỉ ra thứ tự.','rubric':[{'label':'Nêu hai mốc đúng','max_score':5},{'label':'Giải thích thứ tự','max_score':5}]},{'id':'test-card','kind':'flashcard','title':'[TEST] Thẻ ghi nhớ','required':False,'page':1,'prompt':'Ngày chiến thắng Điện Biên Phủ?','back':'7/5/1954'},{'id':'test-timeline','kind':'timeline','title':'[TEST] Xếp hai mốc','required':False,'page':1,'events':[{'id':'start','label':'13/3/1954 - Bắt đầu'},{'id':'end','label':'7/5/1954 - Thắng lợi'}],'correct_order':['start','end']},{'id':'test-cat','kind':'cat','title':'[TEST] Kiểm tra thích ứng','required':False,'page':1}]
          db.execute(text('UPDATE teaching_documents SET detail_version=1,detail_metadata=CAST(:meta AS jsonb),detail_activities=CAST(:acts AS jsonb) WHERE id=:id AND detail_version IS NULL'),{'id':uid('doc-published'),'meta':json.dumps({'stage':'Kháng chiến chống Pháp','kind':'Chuyên đề','levels':['RECALL','UNDERSTAND','APPLY'],'organization':'Dữ liệu TEST tự biên soạn','review_organization':'Fixture kiểm thử, không phải thẩm định SGK','featured':False}),'acts':json.dumps(activities)})
          put(db,LearningAssignment,uid('assignment'),teacher_id=uid('user-gv'),classroom_id=room_id,title='[TEST] Bài kiểm tra 15 phút - 8 câu',description='Dữ liệu kiểm thử. Câu biến thể không dùng đánh giá năng lực thật.',target_type='ALL',status='PUBLISHED')
          put(db,AssignmentQuiz,uid('assignment'),questions=snapshots,duration_minutes=15)
          for i in range(1,13):put(db,AssignmentTarget,uid('target-'+str(i)),assignment_id=uid('assignment'),student_id=uid(f'user-hs{i:02d}'),status='PENDING')
          for i,status in [(1,'APPROVED'),(2,'PENDING')]:put(db,ParentLink,uid('parent-'+str(i)),parent_id=uid('user-ph'),student_id=uid(f'user-hs{i:02d}'),classroom_id=room_id,relationship='PARENT',status=status,reviewed_by=uid('user-gv') if i==1 else None,review_note='Liên kết hư cấu cho kiểm thử' if i==1 else None)
          put(db,SchoolNotice,uid('notice'),classroom_id=room_id,author_id=uid('user-gv'),title='[TEST] Hướng dẫn kiểm thử lớp',body='Đọc phiếu, mở bài được giao và nộp bài bằng tài khoản học sinh. Điểm sẽ phát sinh từ thao tác thật.')
          from src.services.notification_backfill import backfill_test12
          backfill_test12(db,apply=True)
          if created:
            if not output:raise ValueError('Provide --credentials-output for new accounts')
            output=Path(output);output.parent.mkdir(parents=True,exist_ok=True)
            with output.open('x',encoding='utf-8') as f:
                written=True;json.dump(dict(fixture=KEY,class_code='TEST12V1',accounts=created),f,ensure_ascii=False,indent=2)
            os.chmod(output,0o600)
        members=db.scalar(select(func.count()).select_from(ClassroomStudent).where(ClassroomStudent.classroom_id==uid('class'),ClassroomStudent.is_active.is_(True)))
        assert members==12, f'Expected 12 active students, got {members}'
        for key,_,role in accounts():
            u=db.get(User,uid('user-'+key)); assert u and u.username==PREFIX+key and u.role==role and u.is_active and u.is_verified
        assert db.scalar(select(func.count()).select_from(AssignmentTarget).where(AssignmentTarget.assignment_id==uid('assignment')))==12
        assert db.scalar(select(func.count()).select_from(QuestionOption).where(QuestionOption.question_id.in_([uid('q-'+str(i)) for i in range(12)])))==48
        from src.services.publication import available_question
        usable=db.scalar(select(func.count()).select_from(Question).where(Question.id.in_([uid('q-'+str(i)) for i in range(8)]),available_question()))
        assert usable==8, 'Eight public test questions must pass the actual publication predicate'
        for item in created:assert verify_password(item['password'], db.get(User,uid('user-'+item['username'][len(PREFIX):])).password_hash)
        result=dict(status='PASS',fixture=KEY,class_code='TEST12V1',students=12,accounts=16,created_accounts=len(created),documents=3,questions=12,options=48,assignment_targets=12,no_seeded_mastery=True)
      print(json.dumps(result))
    except BaseException:
      if written:Path(output).unlink(missing_ok=True)
      raise
    finally:engine.dispose()

def backup_supabase(env_file, output_dir):
    values={}
    for row in env_file.read_text(encoding='utf-8-sig').splitlines():
        row=row.strip()
        if row and not row.startswith('#') and '=' in row:
            k,v=row.split('=',1);values[k.strip()]=v.strip().strip(chr(34)+chr(39))
    u=urlsplit(values.get('SYNC_DATABASE_URL',''))
    if not u.hostname or not u.username or not u.password or u.path != '/postgres' or u.scheme not in ('postgresql+psycopg2','postgresql') or not u.hostname.endswith(('.supabase.com','.supabase.co')):
        raise ValueError('Setup requires a complete Supabase SYNC_DATABASE_URL; check deploy env file')
    pg=dict(os.environ,PGHOST=u.hostname,PGPORT=str(u.port or 5432),PGUSER=unquote(u.username),PGPASSWORD=unquote(u.password),PGDATABASE='postgres',PGSSLMODE='require',PGCONNECT_TIMEOUT='30')
    name='supabase-before-test12-'+datetime.now().strftime('%Y%m%d-%H%M%S')+'-'+uuid4().hex[:6]+'.dump'
    cmd=['docker','run','--rm']
    for key in ('PGHOST','PGPORT','PGUSER','PGPASSWORD','PGDATABASE','PGSSLMODE','PGCONNECT_TIMEOUT'):cmd+=['-e',key]
    cmd+=['--mount',f'type=bind,source={output_dir},target=/backup','postgres:17-alpine','pg_dump','--format=custom','--schema=public','--no-owner','--no-acl','--file=/backup/'+name]
    subprocess.run(cmd,env=pg,check=True)
    output=output_dir/name
    if not output.is_file() or not output.stat().st_size:raise ValueError('Backup missing/empty; stopped before migration/seed')
    print('BACKUP OK:',output,flush=True)

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--mode',choices=['validate','setup','apply','verify','notifications-check','notifications-backfill'],default='validate');p.add_argument('--env-file',type=Path);p.add_argument('--credentials-output',type=Path);p.add_argument('--inside',action='store_true');a=p.parse_args()
    if a.mode=='validate':
        assert len(NAMES)==len(set(NAMES))==12 and len(accounts())==16
        print(json.dumps(dict(status='VALID',fixture=KEY,students=12,accounts=16,documents=3,questions=12,class_code='TEST12V1')));return
    if not a.inside:
        if not a.env_file:raise ValueError('Provide --env-file pointing to the target database configuration')
        root=Path(__file__).resolve().parents[2];out=(a.credentials_output or Path.home()/'Downloads'/('test12-accounts-'+datetime.now().strftime('%Y%m%d-%H%M%S')+'.json')).resolve();out.parent.mkdir(parents=True,exist_ok=True)
        if a.mode=='setup':backup_supabase(a.env_file,out.parent)
        cmd=['docker','run','--rm','--env-file',str(a.env_file.resolve()),'--mount',f'type=bind,source={root / "backend"},target=/workspace/backend,readonly','--mount',f'type=bind,source={out.parent},target=/output','history-seed-tools','python','/workspace/backend/scripts/seed_test_class12.py','--inside','--mode','apply' if a.mode=='setup' else a.mode,'--credentials-output','/output/'+out.name]
        if a.mode=='setup':
            migrate=cmd[:cmd.index('history-seed-tools')+1]+['python','-m','alembic','upgrade','head']
            subprocess.run(migrate,check=True)
        subprocess.run(cmd,check=True)
        if a.mode in ('apply','setup') and out.exists():print('Credentials:',out)
    else:seed(a.mode,a.credentials_output)

if __name__=='__main__':main()
