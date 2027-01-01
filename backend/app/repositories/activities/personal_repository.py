from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activities.personal import Personal


class PersonalRepository:

    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, personal_id: int) -> Personal | None:
        statement = select(Personal).where(
            Personal.id == personal_id
        )

        return self.db.execute(statement).scalar_one_or_none()

    def get_all(self) -> list[Personal]:
        statement = select(Personal).order_by(
            Personal.apellidos,
            Personal.nombres
        )

        return list(
            self.db.execute(statement).scalars().all()
        )

    def get_active(self) -> list[Personal]:
        statement = (
            select(Personal)
            .where(Personal.activo.is_(True))
            .order_by(
                Personal.apellidos,
                Personal.nombres
            )
        )

        return list(
            self.db.execute(statement).scalars().all()
        )

    def create(self, personal: Personal) -> Personal:
        self.db.add(personal)
        self.db.commit()
        self.db.refresh(personal)

        return personal

    def update(self, personal: Personal) -> Personal:
        self.db.commit()
        self.db.refresh(personal)

        return personal

    def delete(self, personal: Personal) -> None:
        self.db.delete(personal)
        self.db.commit()
