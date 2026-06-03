import frappe
import json
from frappe.utils import flt
from erpnext.accounts.doctype.payment_entry.payment_entry import get_payment_entry


@frappe.whitelist()
def create_quick_payment(
    customer,
    mode_of_payment,
    allocations,
    reference_no=None
):

    allocations = json.loads(allocations)

    payment_entries = []

    for row in allocations:

        invoice = row.get("invoice")
        allocated_amount = flt(
            row.get("allocated_amount")
        )

        if allocated_amount <= 0:
            continue

        outstanding = frappe.db.get_value(
            "Sales Invoice",
            invoice,
            "outstanding_amount"
        )

        if not outstanding:
            continue

        if allocated_amount > flt(outstanding):
            frappe.throw(
                f"Allocated Amount cannot exceed Outstanding Amount for {invoice}"
            )

        pe = get_payment_entry(
            "Sales Invoice",
            invoice
        )

        pe.mode_of_payment = mode_of_payment

        if reference_no:
            pe.reference_no = reference_no

        pe.paid_amount = allocated_amount
        pe.received_amount = allocated_amount

        for ref in pe.references:
            ref.allocated_amount = allocated_amount

        pe.custom_remarks = 1

        pe.remarks = (
            f"Amount INR {allocated_amount:.2f} "
            f"against Sales Invoice {invoice}"
        )

        pe.insert(ignore_permissions=True)
        pe.submit()

        payment_entries.append(pe.name)

    if not payment_entries:
        frappe.throw(
            "No Payment Entries were created"
        )

    return {
        "payment_entries": payment_entries
    }