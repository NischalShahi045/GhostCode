
from engine.tracker import VariableTracker


def test_variable_update():
    tracker = VariableTracker()

    tracker.update("x", 10)

    assert tracker.get_variables() == {"x": 10}


def test_variable_history():
    tracker = VariableTracker()

    tracker.update("x", 10)
    tracker.update("x", 20)

    history = tracker.get_history()

    assert len(history) == 2
    assert history[0]["value"] == 10
    assert history[1]["value"] == 20


def test_tracker_reset():
    tracker = VariableTracker()

    tracker.update("x", 10)
    tracker.reset()

    assert tracker.get_variables() == {}
    assert tracker.get_history() == []
