"""Synthetic ad-moderation lifecycle state machine for the public lab.

Independent, standard-library-only. Models the public contract that an ad
must be reviewed before it may appear in the public feed, that the owner is
the only role that can publish, and that rejected/needs-changes ads are never
shown publicly until a valid resubmission is approved.
"""

from __future__ import annotations

from typing import Any

STATES = {"draft", "pending", "approved", "published", "rejected", "needs_changes", "held"}

ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "draft": {"pending", "deleted"},
    "pending": {"approved", "rejected", "needs_changes", "held"},
    "held": {"pending", "approved", "rejected"},
    "approved": {"published", "rejected"},
    "needs_changes": {"pending", "deleted"},
    "rejected": {"pending", "deleted"},
    "published": {"held", "deleted"},
}


class ModerationError(ValueError):
    pass


class AdLifecycle:
    def __init__(self, ad_id: str, *, owner_publish: bool = True) -> None:
        self.ad_id = ad_id
        self.state = "draft"
        self.owner_publish = owner_publish
        self.decisions: list[dict[str, str]] = []
        self._public_version: dict[str, Any] | None = None

    def transition(self, action: str, *, actor: str = "system") -> None:
        if action == "publish" and actor != "owner":
            raise ModerationError(f"{self.ad_id}: only the owner may publish")
        if action == "publish" and not self.owner_publish:
            raise ModerationError(f"{self.ad_id}: auto-publish is disabled by policy")
        next_state = {
            "submit": "pending",
            "approve": "approved",
            "publish": "published",
            "reject": "rejected",
            "request_changes": "needs_changes",
            "hold": "held",
            "release": "pending",
        }.get(action)
        if next_state is None:
            raise ModerationError(f"{self.ad_id}: unknown action {action!r}")
        if next_state not in ALLOWED_TRANSITIONS[self.state]:
            raise ModerationError(
                f"{self.ad_id}: cannot {action} from {self.state}")
        if action == "publish" and self.state != "approved":
            raise ModerationError(f"{self.ad_id}: publish requires an approved state")
        self.state = next_state
        self.decisions.append({"action": action, "actor": actor})

    def public_payload(self) -> dict[str, Any] | None:
        """An ad is public only after publish; drafts/pending/needs-changes are hidden."""
        if self.state != "published":
            return None
        if self._public_version is None:
            self._public_version = {"id": self.ad_id, "state": "published", "synthetic": True}
        return self._public_version


class Feed:
    def __init__(self) -> None:
        self.visible: list[dict[str, Any]] = []

    def publish(self, ad: AdLifecycle) -> None:
        payload = ad.public_payload()
        if payload is None:
            raise ModerationError(f"{ad.ad_id}: unpublished ad must not appear in the feed")
        self.visible.append(payload)


def run_full_cycle(ad_id: str, *, reject_first: bool = False) -> dict[str, Any]:
    """happy path and reject-then-resubmit cycles over the synthetic machine."""
    ad = AdLifecycle(ad_id)
    feed = Feed()
    log: list[str] = []
    ad.transition("submit")
    log.append("pending")
    if reject_first:
        ad.transition("reject", actor="moderator")
        log.append("rejected")
        ad.transition("submit")
        log.append("pending")
    ad.transition("approve", actor="moderator")
    log.append("approved")
    ad.transition("publish", actor="owner")
    log.append("published")
    feed.publish(ad)
    return {"log": log, "feed": feed.visible[0]["id"]}