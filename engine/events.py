
from dataclasses import dataclass, field
from typing import Any


@dataclass
class ExecutionEvent:
    """Represent one event during program execution."""

    event_type: str
    line: int
    details: dict[str, Any] = field(default_factory=dict)


class EventRecorder:
    """Record and retrieve program execution events."""

    def __init__(self):
        self.events = []

    def record(self, event_type: str, line: int, **details):
        """Add a new event to the event history."""

        event = ExecutionEvent(
            event_type=event_type,
            line=line,
            details=details
        )

        self.events.append(event)

    def get_events(self):
        """Return all recorded events as dictionaries."""

        return [
            {
                "event_type": event.event_type,
                "line": event.line,
                "details": event.details
            }
            for event in self.events
        ]

    def reset(self):
        """Clear all recorded events."""

        self.events.clear()
