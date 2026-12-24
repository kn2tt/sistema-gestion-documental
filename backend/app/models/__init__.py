from app.models.user import User
from app.models.client import Client
from app.models.project import Project
from app.models.site import Site
from app.models.document_type import DocumentType
from app.models.template import Template
from app.models.template_version import TemplateVersion
from app.models.photo_requirement import PhotoRequirement
from app.models.assignment import Assignment
from app.models.evidence import Evidence
from app.models.document import Document
from app.models.scope import Scope
from app.models.subproject import Subproject
from app.models.assignment_specification import AssignmentSpecification
from app.models.specification_activity import SpecificationActivity
from app.models.checklist_template import ChecklistTemplate
from app.models.checklist_template_item import ChecklistTemplateItem
from app.models.generated_checklist import GeneratedChecklist
from app.models.generated_checklist_item import GeneratedChecklistItem
from app.models.generated_checklist_draft import (
    GeneratedChecklistDraft,
    GeneratedChecklistDraftItem,
)
from app.models.user_session import UserSession
from app.models.document_operation import DocumentOperation
from app.models.document_checklist_progress import DocumentChecklistProgress
from app.models.auth_protection import AuthProtectionState
from app.models.notification import Notification
from app.models.mobile_session import MobileSession
from app.models.mobile_launch_code import MobileLaunchCode

# SISTEMA DE REGISTRO DE ACTIVIDADES
from app.models.activities import Personal
from app.models.activities import ActivitiesClient
from app.models.activities import ActivitiesProject
from app.models.activities import ActivitiesSite
from app.models.activities import ActivitiesType
from app.models.activities import ActivitiesEquipment
from app.models.activities import ActivitiesMaterial
from app.models.activities import ActivitiesRecord
from app.models.activities import ActivitiesRecordEvidence
from app.models.activities import ActivitiesRecordReview
from app.models.activities import ActivitiesRecordNormalization
from app.models.activities import ActivitiesRecordType
from app.models.activities import ActivitiesRecordEquipment
from app.models.activities import ActivitiesRecordMaterial