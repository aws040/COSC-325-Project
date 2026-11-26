from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from Core.database import get_db
from Core.errors import AppError
from Core.models import CareTask, User
from Core.routers.pets import _owned_pet
from Core.schemas import CareTaskCreate, CareTaskOut, CareTaskPage, CareTaskUpdate
from Core.security import get_current_user

router = APIRouter(prefix="/pets/{pet_id}/care-tasks", tags=["care-tasks"])


def _task(db: Session, pet_id: int, task_id: int) -> CareTask:
    task = db.scalar(select(CareTask).where(
        CareTask.id == task_id, CareTask.pet_id == pet_id))
    if task is None:
        raise AppError(404, "NOT_FOUND", "Care task not found")
    return task


@router.get("", response_model=CareTaskPage)
def list_care_tasks(pet_id: int, completed: Optional[bool] = None,
                    page: int = Query(1, ge=1), limit: int = Query(20, ge=1, le=100),
                    user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _owned_pet(db, user, pet_id)
    stmt = select(CareTask).where(CareTask.pet_id == pet_id)
    if completed is not None:
        stmt = stmt.where(CareTask.completed_at.is_not(None) if completed
                          else CareTask.completed_at.is_(None))
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    # Open tasks first, earliest due date first, and undated tasks last.
    rows = db.scalars(stmt.order_by(
        CareTask.completed_at.is_not(None), CareTask.due_date.is_(None),
        CareTask.due_date, CareTask.id).offset((page - 1) * limit).limit(limit)).all()
    return CareTaskPage(data=[CareTaskOut.model_validate(task) for task in rows],
                        page=page, limit=limit, total=total or 0)


@router.post("", response_model=CareTaskOut, status_code=201)
def create_care_task(pet_id: int, body: CareTaskCreate,
                     user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _owned_pet(db, user, pet_id)
    task = CareTask(pet_id=pet_id, **body.model_dump())
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.patch("/{task_id}", response_model=CareTaskOut)
def update_care_task(pet_id: int, task_id: int, body: CareTaskUpdate,
                     user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _owned_pet(db, user, pet_id)
    task = _task(db, pet_id, task_id)
    changes = body.model_dump(exclude_unset=True)
    if changes:
        for key, value in changes.items():
            setattr(task, key, value)
        task.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
        db.commit()
        db.refresh(task)
    return task


@router.post("/{task_id}/complete", response_model=CareTaskOut)
def complete_care_task(pet_id: int, task_id: int,
                       user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _owned_pet(db, user, pet_id)
    task = _task(db, pet_id, task_id)
    # One atomic update preserves the original completion time on retries.
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    db.query(CareTask).filter(CareTask.id == task.id, CareTask.completed_at.is_(None)).update(
        {CareTask.completed_at: now, CareTask.updated_at: now}, synchronize_session=False)
    db.commit()
    db.refresh(task)
    return task


@router.delete("/{task_id}", status_code=204)
def delete_care_task(pet_id: int, task_id: int,
                     user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _owned_pet(db, user, pet_id)
    db.delete(_task(db, pet_id, task_id))
    db.commit()
    return Response(status_code=204)
