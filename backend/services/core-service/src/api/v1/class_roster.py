from uuid import UUID
from fastapi import APIRouter,Depends,HTTPException,Response
from sqlalchemy import select
from src.core.database import get_db
from src.core.security import require_role
from src.models.entities import Classroom,ClassroomStudent,User
from src.services.school import owned_class
from src.services.roster_excel import workbook
router=APIRouter(prefix='/teacher/classrooms',tags=['Class roster'])
async def roster(db,user,classroom_id):
    room=await db.get(Classroom,classroom_id) if user.role=='ADMIN' else await owned_class(db,user,classroom_id)
    if room is None:raise HTTPException(404,'Không tìm thấy lớp')
    rows=(await db.execute(select(User,ClassroomStudent.joined_at).join(ClassroomStudent,ClassroomStudent.student_id==User.id).where(ClassroomStudent.classroom_id==room.id,ClassroomStudent.is_active.is_(True),User.role=='STUDENT').order_by(User.full_name,User.username,User.id))).all()
    return room,[{'id':u.id,'full_name':u.full_name,'username':u.username,'email':u.email,'joined_at':joined,'status':'ACTIVE'} for u,joined in rows]
@router.get('/{classroom_id}/students')
async def students(classroom_id:UUID,user=Depends(require_role(['TEACHER','ADMIN'])),db=Depends(get_db)):
    room,items=await roster(db,user,classroom_id)
    return {'classroom_id':room.id,'class_name':room.name,'school_year':room.school_year,'students':items,'total':len(items)}
@router.get('/{classroom_id}/students/export')
async def export(classroom_id:UUID,user=Depends(require_role(['TEACHER','ADMIN'])),db=Depends(get_db)):
    room,items=await roster(db,user,classroom_id)
    return Response(workbook(room,items),media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',headers={'Content-Disposition':'attachment; filename="danh-sach-lop.xlsx"','Cache-Control':'private, no-store'})
