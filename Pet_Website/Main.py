"""Pet_Website API entry point.

Run from the project root:   uvicorn Main:app --reload
Interactive API docs:        http://127.0.0.1:8000/docs
"""
import asyncio
from contextlib import asynccontextmanager, suppress
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from Core.ai import rate_limiter
from Core.config import settings
from Core.errors import register_error_handlers
from Core.media import MEDIA_URL, pets_dir
from Core.notifications.appointment_reminders import run_appointment_reminder_worker
from Core.routers import (
    appointments,
    assistant,
    auth,
   care_tasks, history,
    messages,
    notifications,
    pets,
    users,
    veterinarians,
)

@asynccontextmanager
async def lifespan(_: FastAPI):
    reminder_task = asyncio.create_task(run_appointment_reminder_worker())
    try:
        yield
    finally:
        reminder_task.cancel()
        with suppress(asyncio.CancelledError):
            await reminder_task

app = FastAPI(title="Pet_Website API", version="1.0.0")

# Initialise the assistant rate limiters from config.
rate_limiter.init_limiters(
    user_max=settings.AI_RATE_USER_MAX,
    user_window=settings.AI_RATE_USER_WINDOW,
    ip_max=settings.AI_RATE_IP_MAX,
    ip_window=settings.AI_RATE_IP_WINDOW,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_methods=["*"],
    allow_headers=["*"],
)
register_error_handlers(app)

API_PREFIX = "/api/v1"
app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(users.router, prefix=API_PREFIX)
app.include_router(veterinarians.router, prefix=API_PREFIX)
app.include_router(pets.router, prefix=API_PREFIX)
app.include_router(care_tasks.router, prefix=API_PREFIX)
app.include_router(history.router, prefix=API_PREFIX)
app.include_router(messages.router, prefix=API_PREFIX)
app.include_router(notifications.router, prefix=API_PREFIX)
app.include_router(appointments.router, prefix=API_PREFIX)
app.include_router(assistant.router, prefix=API_PREFIX)

# Uploaded pet photos. Files get random names, and <img> tags can't send a login token,
# so these URLs are public to anyone who has the link.
pets_dir().mkdir(parents=True, exist_ok=True)
app.mount(MEDIA_URL, StaticFiles(directory=settings.media_path), name="media")

# Serve the HTML frontend from ./Public (put index.html there) at http://127.0.0.1:8000/
# This must stay LAST so it never shadows the API routes above.
PUBLIC_DIR = Path(__file__).parent / "Public"
if PUBLIC_DIR.is_dir():
    app.mount("/", StaticFiles(directory=PUBLIC_DIR, html=True), name="public")
