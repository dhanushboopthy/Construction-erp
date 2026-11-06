"""Projects (SPEC rule B19): a customer's job at one of their sites, with a contract value."""

from datetime import date

from sqlalchemy import CheckConstraint, Date, ForeignKey, Index, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import ActorMixin, Audited, Base, IntPK, Money, TenantMixin, TimestampMixin


class Project(Base, TenantMixin, TimestampMixin, ActorMixin, Audited):
    __tablename__ = "project"
    __table_args__ = (
        UniqueConstraint("tenant_id", "name"),
        CheckConstraint("contract_value >= 0", name="contract_not_negative"),
        CheckConstraint("end_date IS NULL OR end_date >= start_date", name="dates_in_order"),
        Index("ix_project_party", "party_id"),
    )

    id: Mapped[IntPK]
    name: Mapped[str] = mapped_column(String(150))
    party_id: Mapped[int] = mapped_column(ForeignKey("party.id", ondelete="RESTRICT"))
    # The site the project's bills go to: billed value is counted from the bills to this site.
    site_id: Mapped[int] = mapped_column(ForeignKey("site.id", ondelete="RESTRICT"))
    contract_value: Mapped[Money] = mapped_column()
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date | None] = mapped_column(Date)
    on_hold: Mapped[bool] = mapped_column(default=False, server_default="false")
    completed_on: Mapped[date | None] = mapped_column(Date)
    notes: Mapped[str | None] = mapped_column(Text)

    __audit_exclude__ = frozenset({"updated_at"})
