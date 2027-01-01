"""Synthetic deal-terms contract engine for the public lab.

Independent, standard-library-only harness. It models the public "شرایط
معامله" contract (cash / installment / leasing / swap / partnership /
presale / rent) with coherence rules so the lab can validate the *contract*
without any private repository code, keys, or data.
"""

from __future__ import annotations

from typing import Any

PERSIAN_DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹", "0123456789")
ARABIC_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
ARABIC_LETTERS = str.maketrans("ي ك", "ی ک")

KNOWN_DEAL_TYPES = {
    "cash", "installment", "leasing", "swap", "partnership",
    "presale", "rent_full", "rent_monthly", "rent_blend", "negotiable",
}
PAYMENT_MODES = {"cash", "installment", "leasing", "presale", "negotiable"}
GUARANTEES = {"cheque", "promissory_note", "surety", "collateral",
              "bank_guarantee", "negotiable", "none"}


def normalize_persian_number(value: str) -> str:
    """0-9 Persian/Arabic digits -> ASCII digits and drop group separators."""
    if not isinstance(value, str):
        return value
    return (value.translate(PERSIAN_DIGITS).translate(ARABIC_DIGITS)
            .replace("٬", "").replace(",", "").replace(" ", ""))


def parse_money(value: str | int | float | None) -> int | None:
    """Parse an amount like '۱۲٬۵۰۰٬۰۰۰' or 12500000 into an integer IRR."""
    if value is None or value == "":
        return None
    if isinstance(value, (int, float)):
        result = int(value)
        return result if result >= 0 else None
    cleaned = normalize_persian_number(str(value)).replace("٬", "").replace(",", "").replace(" ", "")
    try:
        result = int(cleaned)
    except ValueError:
        return None
    return result if result >= 0 else None


def validate_deal_terms(terms: dict[str, Any]) -> list[str]:
    """Return a list of human-readable contradictions (empty list == valid)."""
    errors: list[str] = []
    deal_type = terms.get("dealType")
    if deal_type not in KNOWN_DEAL_TYPES:
        errors.append(f"unknown dealType: {deal_type!r}")
        return errors

    down_payment = parse_money(terms.get("downPayment"))
    total = parse_money(terms.get("totalPrice"))
    installment_count = terms.get("installmentsCount")
    rent_deposit = parse_money(terms.get("rentDeposit"))
    rent_monthly = parse_money(terms.get("rentMonthly"))

    if installment_count is not None:
        try:
            installment_count = int(installment_count)
        except (TypeError, ValueError):
            errors.append("installmentsCount must be an integer")
            installment_count = None
        else:
            if installment_count <= 0:
                errors.append("installmentsCount must be positive")
            elif installment_count != 1 and terms.get("paymentMode") == "cash":
                errors.append("cash deals cannot carry installments")
    if total is None and deal_type in {"cash", "installment", "presale"}:
        errors.append(f"{deal_type} requires totalPrice")
    if down_payment is not None and total is not None and down_payment > total:
        errors.append("downPayment cannot exceed totalPrice")
    if down_payment is not None and down_payment < 0:
        errors.append("downPayment cannot be negative")

    if deal_type == "leasing":
        if installment_count is None:
            errors.append("leasing requires installmentsCount")
        if total is None:
            errors.append("leasing requires totalPrice")
        if rent_monthly is not None:
            errors.append("leasing cannot mix rentMonthly fields")
    if deal_type not in {"rent_full", "rent_monthly", "rent_blend"}:
        if rent_deposit is not None or rent_monthly is not None:
            errors.append("rent-specific fields (rentDeposit/rentMonthly) are only valid for rent deals")
    if deal_type in {"rent_full", "rent_monthly", "rent_blend"}:
        if rent_deposit is None and deal_type in {"rent_full", "rent_blend"}:
            errors.append("rent requires rentDeposit (وديعه)")
        if rent_monthly is None:
            errors.append("rent requires rentMonthly (اجاره ماهانه)")
        if down_payment is not None:
            errors.append("rent must use rentDeposit, not downPayment")
        if installment_count is not None:
            errors.append("rent does not use installmentsCount")
    if deal_type == "swap":
        if total is not None and down_payment is None:
            errors.append("swap without a price difference must not set totalPrice")
    if deal_type == "presale" and total is None:
        errors.append("presale requires totalPrice")
    if deal_type == "partnership" and terms.get("partnershipShare") not in (None, "", "نصف", "50%"):
        # any numeric share is fine; a bogus one is not.
        if parse_money(terms.get("partnershipShare")) is None:
            errors.append("partnershipShare must look like a share")
    return errors


def combined_terms(payment_mode: str, down_payment_mode: str,
                   guarantees: list[str], *, instalments: list[str] | None = None) -> dict[str, Any]:
    """Build one terms payload for the "خرید اقساطی بدون پیش‌پرداخت، با سفته و بدون ضامن" family."""
    mode_to_type = {
        "cash": "cash",
        "installment": "installment",
        "leasing": "leasing",
        "swap": "swap",
        "partnership": "partnership",
        "presale": "presale",
        "rent": "rent_blend",
    }
    terms: dict[str, Any] = {
        "dealType": mode_to_type.get(payment_mode, "negotiable"),
        "paymentMode": payment_mode,
        "downPaymentMode": down_payment_mode,
        "guarantees": list(guarantees),
        "totalPrice": "۱۲٬۰۰۰٬۰۰۰٬۰۰۰" if payment_mode not in {"swap"} else None,
    }
    if payment_mode == "installment" and instalments is not None:
        terms["installmentsCount"] = len(instalments) if instalments else 1
        terms["installmentAmount"] = instalments[0] if instalments else None
    if payment_mode == "leasing":
        terms["installmentsCount"] = "24"
        terms["rentDeposit"] = None
    if payment_mode == "rent":
        terms["rentDeposit"] = "۲٬۰۰۰٬۰۰۰٬۰۰۰"
        terms["rentMonthly"] = "۱۵۰٬۰۰۰٬۰۰۰"
    if payment_mode not in {"rent"}:
        if down_payment_mode == "no_down_payment":
            terms["downPayment"] = "0"
        elif down_payment_mode == "fixed_down_payment":
            terms["downPayment"] = "۳٬۰۰۰٬۰۰۰٬۰۰۰"
    return terms