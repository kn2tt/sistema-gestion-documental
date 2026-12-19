from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activities.registro import (
    ActivitiesRecord,
    ActivitiesRecordEvidence,
    ActivitiesRecordReview,
)


class ActivitiesRecordRepository:

    def __init__(self, db: Session):
        self.db = db

    # =====================================================
    # REGISTROS
    # =====================================================

    def get_by_id(
        self,
        record_id: int,
    ) -> ActivitiesRecord | None:

        statement = select(ActivitiesRecord).where(
            ActivitiesRecord.id == record_id
        )

        return self.db.execute(
            statement
        ).scalar_one_or_none()

    def get_all(
        self,
        estado: str | None = None,
    ) -> list[ActivitiesRecord]:

        statement = select(ActivitiesRecord)

        if estado:
            statement = statement.where(
                ActivitiesRecord.estado == estado
            )

        statement = statement.order_by(
            ActivitiesRecord.created_at.desc(),
            ActivitiesRecord.id.desc(),
        )

        return list(
            self.db.execute(statement).scalars().all()
        )

    def get_by_user(
        self,
        usuario_id: int,
        estado: str | None = None,
    ) -> list[ActivitiesRecord]:

        statement = select(ActivitiesRecord).where(
            ActivitiesRecord.usuario_id == usuario_id
        )

        if estado:
            statement = statement.where(
                ActivitiesRecord.estado == estado
            )

        statement = statement.order_by(
            ActivitiesRecord.created_at.desc(),
            ActivitiesRecord.id.desc(),
        )

        return list(
            self.db.execute(statement).scalars().all()
        )

    def get_by_status(
        self,
        estado: str,
    ) -> list[ActivitiesRecord]:

        statement = (
            select(ActivitiesRecord)
            .where(ActivitiesRecord.estado == estado)
            .order_by(
                ActivitiesRecord.created_at.asc(),
                ActivitiesRecord.id.asc(),
            )
        )

        return list(
            self.db.execute(statement).scalars().all()
        )

    def create(
        self,
        record: ActivitiesRecord,
    ) -> ActivitiesRecord:

        self.db.add(record)
        self.db.flush()
        self.db.refresh(record)

        return record

    def update(
        self,
        record: ActivitiesRecord,
    ) -> ActivitiesRecord:

        self.db.flush()
        self.db.refresh(record)

        return record

    # =====================================================
    # EVIDENCIAS
    # =====================================================

    def get_evidence_by_id(
        self,
        evidence_id: int,
    ) -> ActivitiesRecordEvidence | None:

        statement = select(
            ActivitiesRecordEvidence
        ).where(
            ActivitiesRecordEvidence.id == evidence_id
        )

        return self.db.execute(
            statement
        ).scalar_one_or_none()

    def get_evidences(
        self,
        record_id: int,
        incluir_inactivas: bool = False,
    ) -> list[ActivitiesRecordEvidence]:

        statement = select(
            ActivitiesRecordEvidence
        ).where(
            ActivitiesRecordEvidence.actividad_id == record_id
        )

        if not incluir_inactivas:
            statement = statement.where(
                ActivitiesRecordEvidence.activa.is_(True)
            )

        statement = statement.order_by(
            ActivitiesRecordEvidence.fecha_carga.asc(),
            ActivitiesRecordEvidence.id.asc(),
        )

        return list(
            self.db.execute(statement).scalars().all()
        )

    def create_evidence(
        self,
        evidence: ActivitiesRecordEvidence,
    ) -> ActivitiesRecordEvidence:

        self.db.add(evidence)
        self.db.flush()
        self.db.refresh(evidence)

        return evidence

    def deactivate_evidence(
        self,
        evidence: ActivitiesRecordEvidence,
    ) -> None:

        evidence.activa = False
        self.db.flush()

    # =====================================================
    # HISTORIAL DE REVISIONES
    # =====================================================

    def get_reviews(
        self,
        record_id: int,
    ) -> list[ActivitiesRecordReview]:

        statement = (
            select(ActivitiesRecordReview)
            .where(
                ActivitiesRecordReview.actividad_id == record_id
            )
            .order_by(
                ActivitiesRecordReview.fecha.asc(),
                ActivitiesRecordReview.id.asc(),
            )
        )

        return list(
            self.db.execute(statement).scalars().all()
        )

    def create_review(
        self,
        review: ActivitiesRecordReview,
    ) -> ActivitiesRecordReview:

        self.db.add(review)
        self.db.flush()
        self.db.refresh(review)

        return review

    # =====================================================
    # TRANSACCIONES
    # =====================================================

    def commit(self) -> None:
        self.db.commit()

    def rollback(self) -> None:
        self.db.rollback()
