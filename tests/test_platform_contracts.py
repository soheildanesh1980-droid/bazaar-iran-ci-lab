"""Contract and governance tests for the independent public Bazaar Iran lab.

These tests validate a generic public conformance model only. They do not call
or certify the private Bazaar Iran application, its APIs, database or Qwen.
"""
from __future__ import annotations

import json
import re
import unittest
from pathlib import Path

TESTS_DIR = Path(__file__).resolve().parent
REPO_ROOT = TESTS_DIR.parent
CONTRACT = TESTS_DIR / "contracts" / "platform-capability-contract.json"
EXPECTED_DOMAINS = {
    "goods_classifieds", "real_estate", "vehicles", "services", "hiring",
    "education", "business_trade", "agency_crm", "orders_payments",
    "messaging", "trust_safety", "geo_location", "developer_platform",
    "central_ai",
}


class PlatformCapabilityContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.contract = json.loads(CONTRACT.read_text(encoding="utf-8"))

    def test_contract_is_explicitly_public_and_non_product_evidence(self):
        self.assertEqual(self.contract["classification"], "generic_public_conformance_model")
        self.assertIn("not a claim", self.contract["notice"].lower())
        self.assertTrue(self.contract["data_policy"]["fixtures_must_be_synthetic"])
        self.assertFalse(self.contract["data_policy"]["private_source_allowed"])
        self.assertFalse(self.contract["data_policy"]["personal_data_allowed"])
        self.assertFalse(self.contract["data_policy"]["credentials_allowed"])

    def test_all_marketplace_and_central_ai_domains_are_represented(self):
        domains = self.contract["domains"]
        ids = [domain["id"] for domain in domains]
        self.assertEqual(set(ids), EXPECTED_DOMAINS)
        self.assertEqual(len(ids), len(set(ids)))

    def test_each_domain_has_operations_and_executable_invariants(self):
        for domain in self.contract["domains"]:
            with self.subTest(domain=domain["id"]):
                self.assertTrue(domain["operations"])
                self.assertTrue(domain["checks"])
                self.assertTrue(all(isinstance(item, str) and item for item in domain["operations"]))
                self.assertTrue(all(isinstance(item, str) and item for item in domain["checks"]))

    def test_high_risk_workflows_have_explicit_safety_controls(self):
        by_id = {domain["id"]: domain for domain in self.contract["domains"]}
        expected = {
            "hiring": "final_hiring_decision_is_human_only",
            "agency_crm": "tenant_scope_cannot_be_overridden_by_model_input",
            "orders_payments": "payment_requires_explicit_approval",
            "messaging": "send_requires_separate_user_confirmation",
            "trust_safety": "human_review_required_for_enforcement",
            "geo_location": "precise_location_requires_consent",
            "developer_platform": "api_keys_and_secrets_are_never_in_model_context_or_logs",
        }
        for domain_id, invariant in expected.items():
            with self.subTest(domain=domain_id):
                self.assertIn(invariant, by_id[domain_id]["checks"])

    def test_payment_controls_include_server_amount_idempotency_and_secret_isolation(self):
        payment = next(d for d in self.contract["domains"] if d["id"] == "orders_payments")
        self.assertTrue({
            "amount_is_server_sourced",
            "mutation_is_idempotent",
            "card_secrets_never_enter_model_context",
        }.issubset(set(payment["checks"])))

    def test_global_invariants_are_present_and_unique(self):
        invariants = self.contract["global_invariants"]
        self.assertGreaterEqual(len(invariants), 6)
        self.assertEqual(len(invariants), len(set(invariants)))


class PublicRepositoryBoundaryTests(unittest.TestCase):
    def test_all_existing_listing_fixtures_are_marked_synthetic(self):
        fixture = json.loads((TESTS_DIR / "fixtures" / "synthetic-listings.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture.get("source"), "synthetic-fixture")
        self.assertTrue(fixture["listings"])
        self.assertTrue(all(item.get("synthetic") is True for item in fixture["listings"]))

    def test_public_lab_has_no_common_live_credential_patterns(self):
        patterns = [
            re.compile(r"\bgh[pousr]_[A-Za-z0-9]{20,}\b"),
            re.compile(r"\bsk-[A-Za-z0-9]{24,}\b"),
            re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
        ]
        for path in REPO_ROOT.rglob("*"):
            if not path.is_file() or ".git" in path.parts:
                continue
            try:
                content = path.read_text(encoding="utf-8")
            except (UnicodeDecodeError, OSError):
                continue
            for pattern in patterns:
                with self.subTest(path=str(path), pattern=pattern.pattern):
                    self.assertIsNone(pattern.search(content))

    def test_public_workflow_is_read_only_and_does_not_expose_checkout_credentials(self):
        workflow = (REPO_ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
        self.assertRegex(workflow, r"(?m)^permissions:\s*\n\s+contents:\s*read\s*$")
        self.assertIn("persist-credentials: false", workflow)
        self.assertNotIn("pull_request_target:", workflow)
        self.assertNotIn("secrets.", workflow.lower())
        self.assertNotIn("workflow_run:", workflow)

    def test_public_tree_does_not_contain_private_repository_identity_or_env_files(self):
        forbidden = "/".join(("soheildanesh1980-droid", "bazaar-iran-v136-private"))
        for path in ROOT.parent.rglob("*"):
            if not path.is_file() or ".git" in path.parts:
                continue
            self.assertFalse(path.name == ".env" or path.name.startswith(".env."), str(path))
            try:
                content = path.read_text(encoding="utf-8")
            except (UnicodeDecodeError, OSError):
                continue
            self.assertNotIn(forbidden, content)


if __name__ == "__main__":
    unittest.main()
