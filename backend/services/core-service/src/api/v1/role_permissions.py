import json
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import text
from src.core.security import require_role
from src.core.database import get_db
from src.services.feature_access import FEATURES, ROLES, LABELS, config, feature_enabled, INHERITS, eligible_roles, feature_allowed, restriction_reason
router=APIRouter(prefix='/admin/role-permissions',tags=['Role permissions'])

# Policy/scope administration always requires the real ADMIN workspace. It is
# intentionally not governed by the feature matrix it edits.
from fastapi import Header
from uuid import UUID
from datetime import datetime, timezone
from typing import Literal
from pydantic import Field, model_validator
from src.models.user import User, Classroom
from src.services.workspaces import roles_for
from src.services.workspace_grants import scope_types, validate_grant_scopes, DELEGATED_FEATURES

async def policy_admin(user=Depends(require_role('ADMIN')),active:str|None=Header(None,alias='X-Active-Role')):
 if user.role!='ADMIN' or (active and active!='ADMIN') or not user.is_verified:
  raise HTTPException(403,'Chỉ quản trị viên đã xác thực trong workspace quản trị được cấp quyền')
 return user

class GrantScope(BaseModel):
 model_config=ConfigDict(extra='forbid')
 kind:Literal['SELF','CLASS','SYSTEM']
 classroom_id:UUID|None=None
 academic_year:str|None=Field(default=None,max_length=20)
 expires_at:datetime|None=None
 @model_validator(mode='after')
 def future_expiry(self):
  if self.expires_at and (self.expires_at.tzinfo is None or self.expires_at<=datetime.now(timezone.utc)):
   raise ValueError('Thời hạn phải có múi giờ và nằm trong tương lai')
  return self

class GrantInput(BaseModel):
 model_config=ConfigDict(extra='forbid')
 revision:int=Field(ge=0)
 scopes:list[GrantScope]=Field(max_length=100)

@router.get('/scope-options')
async def scope_options(q:str='',user=Depends(policy_admin),db=Depends(get_db)):
 from sqlalchemy import select,or_
 if len(q)>200:raise HTTPException(422,'Từ khóa quá dài')
 query=select(User).where(User.is_active.is_(True),User.is_verified.is_(True))
 if q.strip():query=query.where(or_(User.username.icontains(q.strip(),autoescape=True),User.full_name.icontains(q.strip(),autoescape=True)))
 users=(await db.scalars(query.order_by(User.username).limit(50))).all()
 rooms=(await db.scalars(select(Classroom).order_by(Classroom.school_year.desc(),Classroom.name))).all()
 return {'users':[{'id':u.id,'username':u.username,'full_name':u.full_name,'workspaces':await roles_for(db,u)} for u in users],
  'classrooms':[{'id':r.id,'name':r.name,'academic_year':r.school_year} for r in rooms],
  'scope_types':{key:scope_types(key) for key in FEATURES}}

@router.get('/scopes/{user_id}/{workspace}/{feature}')
async def read_scopes(user_id:UUID,workspace:str,feature:str,user=Depends(policy_admin),db=Depends(get_db)):
 if workspace not in ROLES or feature not in FEATURES:raise HTTPException(422,'Workspace/chức năng không hợp lệ')
 row=(await db.execute(text('SELECT revision,scopes FROM workspace_feature_grants WHERE user_id=:user AND workspace=:workspace AND feature=:feature'),
  {'user':user_id,'workspace':workspace,'feature':feature})).mappings().first()
 return dict(row) if row else {'revision':0,'scopes':[]}

@router.put('/scopes/{user_id}/{workspace}/{feature}')
async def save_scopes(user_id:UUID,workspace:str,feature:str,payload:GrantInput,user=Depends(policy_admin),db=Depends(get_db)):
 if workspace not in ROLES or feature not in FEATURES:raise HTTPException(422,'Workspace/chức năng không hợp lệ')
 if payload.scopes and (feature not in DELEGATED_FEATURES or not feature_allowed(workspace,feature)):
  raise HTTPException(422,restriction_reason(feature))
 # Same lock order as policy updates (policy -> recipients). Lock the target
 # even for a first grant so concurrent inserts cannot both pass revision=0.
 policy=await config(db,True)
 from sqlalchemy import select
 target=await db.scalar(select(User).where(User.id==user_id).with_for_update())
 if not target or not target.is_active or not target.is_verified or target.status=='LOCKED':raise HTTPException(422,'Chọn tài khoản đã xác thực đang hoạt động')
 if workspace not in {r['code'] for r in await roles_for(db,target)}:raise HTTPException(422,'Tài khoản chưa có workspace này; cấp chức năng không tạo nhiệm vụ mới')
 if payload.scopes and not feature_enabled(policy['rules'],workspace,feature):raise HTTPException(422,'Bật chức năng trong bảng quyền trước khi cấp phạm vi')
 scopes=[s.model_dump(mode='json',exclude_none=True) for s in payload.scopes]
 await validate_grant_scopes(db,feature,scopes)
 params={'user':user_id,'workspace':workspace,'feature':feature}
 old=(await db.execute(text('SELECT revision,scopes FROM workspace_feature_grants WHERE user_id=:user AND workspace=:workspace AND feature=:feature FOR UPDATE'),params)).mappings().first()
 revision=old['revision'] if old else 0
 if payload.revision!=revision:raise HTTPException(409,'Phạm vi đã thay đổi. Tải lại trước khi lưu.')
 before=old['scopes'] if old else []
 if before==scopes:return {'revision':revision,'scopes':scopes,'changed':False}
 params.update(actor=user.id,before=json.dumps(before),after=json.dumps(scopes),revision=revision+1)
 await db.execute(text('INSERT INTO workspace_feature_grants(user_id,workspace,feature,scopes,revision,updated_by) VALUES(:user,:workspace,:feature,CAST(:after AS jsonb),:revision,:actor) ON CONFLICT(user_id,workspace,feature) DO UPDATE SET scopes=EXCLUDED.scopes,revision=EXCLUDED.revision,updated_by=EXCLUDED.updated_by,updated_at=now()'),params)
 await db.execute(text("""INSERT INTO permission_history(kind,user_id,workspace,feature,revision,actor_id,before_value,after_value)
     VALUES('SCOPE',:user,:workspace,:feature,:revision,:actor,CAST(:before AS jsonb),CAST(:after AS jsonb))"""),params)
 await db.commit()
 return {'revision':revision+1,'scopes':scopes,'changed':True}

@router.get('/scopes/{user_id}/{workspace}/{feature}/history')
async def scope_history(user_id:UUID,workspace:str,feature:str,user=Depends(policy_admin),db=Depends(get_db)):
 if workspace not in ROLES or feature not in FEATURES:raise HTTPException(422,'Workspace/chức năng không hợp lệ')
 return (await db.execute(text("""SELECT id,revision,actor_id,before_value AS before_scopes,after_value AS after_scopes,created_at
     FROM permission_history WHERE kind='SCOPE' AND user_id=:user AND workspace=:workspace AND feature=:feature ORDER BY id DESC LIMIT 50"""),
  {'user':user_id,'workspace':workspace,'feature':feature})).mappings().all()

class PolicyInput(BaseModel):
 model_config=ConfigDict(extra='forbid',strict=True)
 version:int
 rules:dict[str,dict[str,bool]]
@router.get('')
async def get_policy(user=Depends(policy_admin),db=Depends(get_db)):
 p=await config(db)
 return {'version':p['version'],'roles':[{'code':r,'label':LABELS[r]} for r in ROLES],
  'features':[{'key':k,'label':v[0],'eligible_roles':eligible_roles(k),'restriction_reason':restriction_reason(k),'native_roles':v[1],'scope_types':scope_types(k),'delegation_ready':k in DELEGATED_FEATURES} for k,v in FEATURES.items()],
  'rules':{r:{k:feature_enabled(p['rules'],r,k) for k in FEATURES} for r in ROLES}}
@router.put('')
async def update_policy(payload:PolicyInput,user=Depends(policy_admin),db=Depends(get_db)):
 old=await config(db,True)
 if set(payload.rules)!=set(ROLES):raise HTTPException(422,'Danh sách vai trò không hợp lệ')
 for role,rules in payload.rules.items():
  if set(rules)-set(FEATURES):raise HTTPException(422,'Chức năng không hợp lệ')
  for feature,enabled in rules.items():
   if enabled and not feature_allowed(role,feature):raise HTTPException(422,LABELS[role]+' — '+FEATURES[feature][0]+': '+restriction_reason(feature))
  # Older clients send only native cells. Preserve every omitted effective cell,
  # including delegated cells; never turn omission into an implicit revocation.
  for feature in FEATURES:rules.setdefault(feature,feature_enabled(old['rules'],role,feature))
 if old['version']!=payload.version:raise HTTPException(409,'Quyền đã được người khác cập nhật. Tải lại bảng trước khi lưu.')
 await db.execute(text("""INSERT INTO permission_history(kind,actor_id,before_value,after_value)
     VALUES ('POLICY',:actor,CAST(:before AS jsonb),CAST(:after AS jsonb))"""),{'actor':user.id,'before':json.dumps(old['rules']),'after':json.dumps(payload.rules)})
 await db.execute(text('UPDATE role_feature_policy SET rules=CAST(:rules AS jsonb),version=version+1 WHERE id=1'),{'rules':json.dumps(payload.rules)})
 from src.services.notifications import notify_admins
 await notify_admins(db,event_key=f'policy:{old["version"]+1}',kind='PERMISSIONS_CHANGED',
     title='Bảng quyền chức năng đã cập nhật',body=f'Phiên bản {old["version"]+1}',entity_type='admin_policy',entity_id=user.id)
 await db.commit()
 return {'version':old['version']+1}
@router.get('/history')
async def history(user=Depends(policy_admin),db=Depends(get_db)):
 return (await db.execute(text("""SELECT id,actor_id,created_at,before_value AS before_rules,after_value AS after_rules
     FROM permission_history WHERE kind='POLICY' ORDER BY id DESC LIMIT 50"""))).mappings().all()
