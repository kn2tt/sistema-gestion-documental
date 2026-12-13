from pydantic import BaseModel, HttpUrl, Field


class MobileLaunchCodeRequest(BaseModel):
    assignment_id: int = Field(gt=0)
    item_id: int = Field(gt=0)
    return_url: HttpUrl


class MobileLaunchCodeResponse(BaseModel):
    code: str
    expires_in: int = 120


class MobileConsumeCodeRequest(BaseModel):
    code: str = Field(min_length=20, max_length=200)
