import json
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import text
from src.core.security import require_role
from src.core.database import get_db
from src.services.feature_access import FEATURES, ROLES, LABELS, config, feature_enabled, INHERITS
router=APIRouter(prefix='/admin/role-permissions',tags=['Role permissions'])
class PolicyInput(BaseModel):
 model_config=ConfigDict(extra='forbid',strict=True)
 version:int
 rules:dict[str,dict[str,bool]]
@router.get('')
async def get_policy(user=Depends(require_role('ADMIN')),db=Depends(get_db)):
 p=await config(db)
 return {'version':p['version'],'roles':[{'code':r,'label':LABELS[r]} for r in ROLES],
  'features':[{'key':k,'label':v[0],'eligible_roles':v[1]} for k,v in FEATURES.items()],
  'rules':{r:{k:feature_enabled(p['rules'],r,k) for k,v in FEATURES.items() if r in v[1]} for r in ROLES}}
@router.put('')
async def update_policy(payload:PolicyInput,user=Depends(require_role('ADMIN')),db=Depends(get_db)):
 old=await config(db,True)
 # Older clients do not know the new switch; preserve its effective value.
 for role in ROLES:
  for feature in ['parent_link_review',*INHERITS]:
   if role in FEATURES[feature][1] and role in payload.rules:
    payload.rules[role].setdefault(feature,feature_enabled(old['rules'],role,feature))
 if set(payload.rules)!=set(ROLES):raise HTTPException(422,'Danh sách vai trò không hợp lệ')
 for role,rules in payload.rules.items():
  expected={k for k,v in FEATURES.items() if role in v[1]}
  if set(rules)!=expected:raise HTTPException(422,'Chỉ thay đổi các chức năng thuộc phạm vi vai trò')
  if role=='ADMIN' and not all(rules.values()):raise HTTPException(422,'Giữ quyền quản trị để tránh khóa hệ thống')
 if old['version']!=payload.version:raise HTTPException(409,'Quyền đã được người khác cập nhật. Tải lại bảng trước khi lưu.')
 await db.execute(text('INSERT INTO role_feature_audit (actor_id,before_rules,after_rules) VALUES (:actor,CAST(:before AS jsonb),CAST(:after AS jsonb))'),{'actor':user.id,'before':json.dumps(old['rules']),'after':json.dumps(payload.rules)})
 await db.execute(text('UPDATE role_feature_policy SET rules=CAST(:rules AS jsonb),version=version+1 WHERE id=1'),{'rules':json.dumps(payload.rules)})
 from src.services.notifications import notify_admins
 await notify_admins(db,event_key=f'policy:{old["version"]+1}',kind='PERMISSIONS_CHANGED',
     title='Bảng quyền chức năng đã cập nhật',body=f'Phiên bản {old["version"]+1}',entity_type='admin_policy',entity_id=user.id)
 await db.commit()
 return {'version':old['version']+1}
@router.get('/history')
async def history(user=Depends(require_role('ADMIN')),db=Depends(get_db)):
 return (await db.execute(text('SELECT id,actor_id,created_at,before_rules,after_rules FROM role_feature_audit ORDER BY id DESC LIMIT 50'))).mappings().all()
