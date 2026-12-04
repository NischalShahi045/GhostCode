
from engine.events import EventRecorder


def test_record_event():
    recorder = EventRecorder()

    recorder.record(
        "variable_created",
        1,
        name="x",
        value=10
    )

    events = recorder.get_events()

    assert len(events) == 1
    assert events[0]["event_type"] == "variable_created"
    assert events[0]["line"] == 1
    assert events[0]["details"]["value"] == 10


def test_record_multiple_events():
    recorder = EventRecorder()

    recorder.record("variable_created", 1, name="x", value=10)
    recorder.record("variable_updated", 2, name="x", value=20)

    assert len(recorder.get_events()) == 2


def test_reset_events():
    recorder = EventRecorder()

    recorder.record("output", 1, value=20)
    recorder.reset()

    assert recorder.get_events() == []
