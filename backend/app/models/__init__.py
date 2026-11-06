"""Import every model here so Alembic autogenerate sees the full metadata."""

from app.models.approvals import Approval
from app.models.audit import AuditLog
from app.models.auth import AuthSession
from app.models.banking import BankAccount, BankStatement, BankStatementLine
from app.models.base import Base
from app.models.bill_templates import BillTemplate, BillTemplateAsset
from app.models.billing import Subscription, SubscriptionOrder, SubscriptionPayment
from app.models.cashbook import CashEntry, ExpenseCategory
from app.models.compliance import EInvoice, EwayBill
from app.models.documents import Attachment, DailyClosing, Gstr2bImport
from app.models.integrations import GstinCache, IntegrationCall, PlatformIntegration
from app.models.ledgers import PartyLedger, StockLedger
from app.models.masters import Item, ItemUnit, Party, Site
from app.models.numbering import CompanyCounter, DocumentSequence, DocumentSequenceEvent
from app.models.opening import OpeningBalance
from app.models.orders import (
    GoodsReceipt,
    GoodsReceiptLine,
    LostSale,
    PurchaseOrder,
    PurchaseOrderLine,
    SalesLineLot,
)
from app.models.platform import (
    PlatformAdmin,
    PlatformAppUpdate,
    PlatformAuditLog,
    PlatformBackup,
    PlatformBackupJob,
    PlatformBackupSchedule,
    PlatformMaintenance,
    PlatformPlan,
    PlatformPlanPrice,
    PlatformSession,
)
from app.models.projects import Project
from app.models.purchasing import CostComponent, Payment, Purchase, PurchaseCost, PurchaseLine
from app.models.rates import CustomerRate, ItemMargin, MarketRate
from app.models.receivables import BadDebtWriteoff
from app.models.returns import CreditNote, CreditNoteLine, DebitNote, DebitNoteLine
from app.models.sales import SalesInvoice, SalesLine, SalesQuote, SalesQuoteLine
from app.models.schemes import SupplierScheme
from app.models.setup import AppUser, Location, ShopSettings, UserLocation
from app.models.shortcuts import UserShortcut
from app.models.stock_ops import (
    StockAdjustment,
    StockAdjustmentLine,
    StockCount,
    StockCountLine,
    StockTransfer,
    StockTransferLine,
    StockWritedown,
    StockWritedownLine,
)
from app.models.support import SupportMessage, SupportTicket
from app.models.support_access import SupportAccessGrant, SupportSession, SupportSessionEvent
from app.models.tally import TallyLedger
from app.models.tenancy import Tenant
from app.models.transport import DropShipLink, Trip, Vehicle

__all__ = [
    "AppUser",
    "Approval",
    "Attachment",
    "AuditLog",
    "AuthSession",
    "BadDebtWriteoff",
    "BankAccount",
    "BankStatement",
    "BankStatementLine",
    "Base",
    "BillTemplate",
    "BillTemplateAsset",
    "CashEntry",
    "CompanyCounter",
    "CostComponent",
    "CreditNote",
    "CreditNoteLine",
    "CustomerRate",
    "DailyClosing",
    "DebitNote",
    "DebitNoteLine",
    "DocumentSequence",
    "DocumentSequenceEvent",
    "DropShipLink",
    "EInvoice",
    "EwayBill",
    "ExpenseCategory",
    "GoodsReceipt",
    "GoodsReceiptLine",
    "GstinCache",
    "Gstr2bImport",
    "IntegrationCall",
    "Item",
    "ItemMargin",
    "ItemUnit",
    "Location",
    "LostSale",
    "MarketRate",
    "OpeningBalance",
    "Party",
    "PartyLedger",
    "Payment",
    "PlatformAdmin",
    "PlatformAppUpdate",
    "PlatformAuditLog",
    "PlatformBackup",
    "PlatformBackupJob",
    "PlatformBackupSchedule",
    "PlatformIntegration",
    "PlatformMaintenance",
    "PlatformPlan",
    "PlatformPlanPrice",
    "PlatformSession",
    "Project",
    "Purchase",
    "PurchaseCost",
    "PurchaseLine",
    "PurchaseOrder",
    "PurchaseOrderLine",
    "SalesInvoice",
    "SalesLine",
    "SalesLineLot",
    "SalesQuote",
    "SalesQuoteLine",
    "ShopSettings",
    "Site",
    "StockAdjustment",
    "StockAdjustmentLine",
    "StockCount",
    "StockCountLine",
    "StockLedger",
    "StockTransfer",
    "StockTransferLine",
    "StockWritedown",
    "StockWritedownLine",
    "Subscription",
    "SubscriptionOrder",
    "SubscriptionPayment",
    "SupplierScheme",
    "SupportAccessGrant",
    "SupportMessage",
    "SupportSession",
    "SupportSessionEvent",
    "SupportTicket",
    "TallyLedger",
    "Tenant",
    "Trip",
    "UserLocation",
    "UserShortcut",
    "Vehicle",
]
