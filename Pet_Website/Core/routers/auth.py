from fastapi import APIRouter, Depends, Response
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from Core.database import get_db
from Core.errors import AppError
from Core.models import User
from Core.schemas import AuthOut, LoginIn, RegisterIn, UserOut
from Core.security import (create_access_token, get_current_user, hash_password,
                           verify_password)

router = APIRouter(prefix="/auth", tags=["auth"])


def _auth_response(user: User) -> AuthOut:
    return AuthOut(token=create_access_token(user.id), user=UserOut.model_validate(user))


@router.post("/register", response_model=AuthOut, status_code=201)
def register(body: RegisterIn, db: Session = Depends(get_db)):
    email = body.email.lower()
    taken = AppError(409, "EMAIL_TAKEN", "Email already registered",
                     {"email": "already registered"})
    if db.scalar(select(User).where(User.email == email)):
        raise taken
    user = User(email=email, password_hash=hash_password(body.password),
                first_name=body.first_name, last_name=body.last_name, phone=body.phone)
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # two people registering the same email at once
        db.rollback()
        raise taken
    db.refresh(user)
    return _auth_response(user)


@router.post("/login", response_model=AuthOut)
def login(body: LoginIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    # Same message for "no such email" and "wrong password" on purpose.
    if user is None or not verify_password(body.password, user.password_hash):
        raise AppError(401, "INVALID_CREDENTIALS", "Incorrect email or password")
    return _auth_response(user)


@router.post("/logout", status_code=204)
def logout(_user: User = Depends(get_current_user)):
    # Tokens are stateless, so logging out means the browser deletes its copy.
    return Response(status_code=204)
