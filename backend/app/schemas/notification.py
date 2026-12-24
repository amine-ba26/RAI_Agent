from datetime import datetime
from pydantic import BaseModel


class NotificationRead(BaseModel):
    id: str
    recipient_id: str
    actor_id: str | None = None
    application_id: str | None = None
    job_id: str | None = None
    notification_type: str
    title: str
    message: str
    read_at: datetime | None = None
    created_at: datetime
