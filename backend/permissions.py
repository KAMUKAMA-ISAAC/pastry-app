"""Central role-based access control for PASTRY QUIN.

Two access roles exist:
  * administrator - every permission (stored roles "owner" and "admin")
  * manager       - every non-financial permission (stored roles "manager" and legacy "staff")

A stored role that maps to neither gets no permissions at all (deny by default).
Everything here is derived from the user record in the database, never from the
client. Routes enforce it with `auth.require_permission(...)`.
"""

from fastapi import HTTPException


ADMINISTRATOR = "administrator"
MANAGER = "manager"

# Stored `users.role` values -> access role.
ROLE_ALIASES = {"owner": ADMINISTRATOR, "admin": ADMINISTRATOR, "manager": MANAGER, "staff": MANAGER}

# Roles an administrator may assign through the API (stored values).
ASSIGNABLE_ROLES = {"admin": "Administrator", "manager": "Manager"}

OPERATIONAL_PERMISSIONS = frozenset({
    "manageClients",
    "manageOrders",
    "deleteOrders",          # managers may delete unpaid orders; paid orders require administrator permissions
    "manageDesigns",
    "manageCatalog",       # flavors, cake types, sizes, fillings, frostings, design categories
    "manageFeedback",
    "manageSettings",
    "viewNotifications",
    "viewOperationalReports",
    "viewTeam",
    "createManagerAccounts",   # managers may add Manager accounts, never Administrators
})

FINANCIAL_PERMISSIONS = frozenset({
    "viewFinancials",          # prices, totals, balances and payment status on orders/clients/dashboard
    "managePrices",
    "viewPayments",
    "managePayments",
    "viewReceipts",
    "manageReceipts",
    "viewFinancialReports",
    "exportFinancialData",
})

MANAGER_ONLY_PERMISSIONS = frozenset({"manageSmallCakes", "manageSmallCakePrices"})

ADMIN_ONLY_PERMISSIONS = frozenset({"manageTeam", "assignRoles", "manageExpenses", "manageBankTransfers"})

ALL_PERMISSIONS = OPERATIONAL_PERMISSIONS | FINANCIAL_PERMISSIONS | ADMIN_ONLY_PERMISSIONS

ROLE_PERMISSIONS = {
    ADMINISTRATOR: ALL_PERMISSIONS,
    MANAGER: OPERATIONAL_PERMISSIONS | MANAGER_ONLY_PERMISSIONS,
}


def access_role(user: dict) -> str | None:
    return ROLE_ALIASES.get((user or {}).get("role"))


def permissions_for(user: dict) -> frozenset:
    return ROLE_PERMISSIONS.get(access_role(user), frozenset())


def can(user: dict, permission: str) -> bool:
    return permission in permissions_for(user)


def order_scope(user: dict, **query) -> dict:
    """Strip small cakes from shared queries for roles outside the manager dashboard."""
    if not can(user, "manageSmallCakes"):
        if query.get("category") == "normal":
            raise HTTPException(status_code=403, detail="Small Cakes access is restricted")
        query.setdefault("category", {"$ne": "normal"})
    return query


def shared_order_scope(user: dict, **query) -> dict:
    """Keep Small Cakes out of general views, even for managers."""
    query.setdefault("category", {"$ne": "normal"})
    return order_scope(user, **query)


async def hidden_small_cake_ids() -> list:
    from db import db
    return await db.orders.distinct("id", {"category": "normal"})


async def related_order_scope(user: dict, **query) -> dict:
    """Apply the same visibility to collections that store only the order ID."""
    hidden = await hidden_small_cake_ids()
    if not hidden:
        return query
    if "order_id" in query:
        if query["order_id"] in hidden:
            return {**query, "order_id": {"$in": []}}
        return query
    return {**query, "order_id": {"$nin": hidden}}


async def financial_allocation_scope(user: dict, **query) -> dict:
    hidden_orders = await hidden_small_cake_ids()
    if not hidden_orders:
        return query
    from db import db
    hidden_payments = await db.payments.distinct("id", {"order_id": {"$in": hidden_orders}})
    return {**query, "payment_id": {"$nin": hidden_payments}}


# ---- Financial redaction (applied server-side before data leaves the API) ----

ORDER_FINANCIAL_FIELDS = ("total_price", "total_paid", "payment_status", "balance")
# Audit log entries / notifications / reminders whose text or existence is financial.
FINANCIAL_AUDIT_ACTIONS = (
    "Payment recorded", "Payment deleted", "Order price changed", "Receipt emailed",
    "Expense recorded", "Expense corrected", "Expense reversed",
    "Bank deposit recorded", "Bank deposit corrected", "Bank deposit reversed",
    "Other fund use recorded", "Customer payment reconciled",
)
FINANCIAL_NOTIFICATION_TYPES = ("payment", "deposit", "finance", "receipt")
FINANCIAL_REMINDER_TYPES = ("deposit_due",)


def can_set_order_price(user: dict, category: str) -> bool:
    if category == "normal":
        return can(user, "manageSmallCakePrices")
    return can(user, "managePrices")


def redact_order(user: dict, order: dict, *, include_cake_price: bool = False) -> dict:
    """Remove money fields from an order unless the user may view financials."""
    if not can(user, "viewFinancials"):
        show_cake_price = (
            include_cake_price and order.get("category") == "normal"
            and can(user, "manageSmallCakePrices")
        )
        for field in ORDER_FINANCIAL_FIELDS:
            if field != "total_price" or not show_cake_price:
                order.pop(field, None)
    return order


def redact_orders(user: dict, orders: list) -> list:
    for o in orders:
        redact_order(user, o)
    return orders
