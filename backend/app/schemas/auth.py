import datetime as dt
import uuid

from pydantic import BaseModel, ConfigDict, EmailStr, computed_field, Field, field_validator

from app.permissions import permissions_of
from app.models.enums import Role
from app.schemas.employee import EmployeeRead


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)  # strength rules enforced in the service


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: str


class EmailRequest(BaseModel):
    email: EmailStr


class VerifyEmailRequest(BaseModel):
    email: EmailStr
    code: str = Field(min_length=6, max_length=20)  # the 6-digit code from the email; spaces/dashes are ignored


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str = Field(min_length=6, max_length=20)
    new_password: str = Field(min_length=1, max_length=128)


class LoginPending(BaseModel):
    """Returned instead of tokens (status 202) when login e-mail approval is on."""
    login_id: str
    message: str
    expires_in: int


class LoginClaimRequest(BaseModel):
    login_id: str = Field(min_length=20, max_length=200)


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    role: Role
    is_active: bool
    is_verified: bool
    employee_id: uuid.UUID | None


class AvatarUpdate(BaseModel):
    # A small square JPEG made by the browser; null removes the photo.
    avatar: str | None = Field(default=None, max_length=200_000, pattern=r"^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$")


class BirthdayUpdate(BaseModel):
    # "MM-DD"; null removes it.
    birthday: str | None = Field(default=None, pattern=r"^\d{2}-\d{2}$")

    @field_validator("birthday")
    @classmethod
    def real_day(cls, value):
        if value is not None:
            dt.date.fromisoformat(f"2000-{value}")  # a leap year, so 29 February is allowed
        return value


class AccountName(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)


class AccountRead(UserRead):
    full_name: str | None = None
    avatar: str | None = None


class MeResponse(UserRead):
    full_name: str | None = None
    avatar: str | None = None
    birthday: str | None = None
    employee: EmployeeRead | None = None

    @computed_field
    @property
    def permissions(self) -> list[str]:
        return permissions_of(self.role)


class RoleUpdate(BaseModel):
    role: Role


class ActiveUpdate(BaseModel):
    is_active: bool


class OAuthExchangeRequest(BaseModel):
    code: str = Field(min_length=20, max_length=200)


class AccountDeletionRequest(BaseModel):
    confirmation: str = Field(description="Must be exactly DELETE MY ACCOUNT.")


class LoginMfaPending(BaseModel):
    """Returned after the password/provider check when this account requires an authenticator code."""
    mfa_required: bool = True
    challenge_id: str
    message: str
    expires_in: int


class LoginMfaVerifyRequest(BaseModel):
    challenge_id: str = Field(min_length=20, max_length=200)
    code: str = Field(min_length=6, max_length=32)


class TotpPasswordRequest(BaseModel):
    password: str = Field(min_length=1, max_length=128)


class TotpVerifyRequest(BaseModel):
    code: str = Field(min_length=6, max_length=32)


class TotpDisableRequest(BaseModel):
    password: str = Field(min_length=1, max_length=128)
    code: str = Field(min_length=6, max_length=32)


class TotpStatusResponse(BaseModel):
    enabled: bool
    recovery_codes_remaining: int
    setup_pending: bool


class TotpSetupResponse(BaseModel):
    secret: str
    provisioning_uri: str
    issuer: str
    account: str
    expires_in: int


class TotpRecoveryCodesResponse(BaseModel):
    recovery_codes: list[str]
    recovery_codes_remaining: int
    warning: str
