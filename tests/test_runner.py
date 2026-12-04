
from engine.runner import ExecutionEngine


def test_runner_calculates_variables():
    engine = ExecutionEngine()

    result = engine.run("""
x = 10
y = 20
total = x + y
print(total)
""")

    assert result["variables"]["total"] == 30
    assert result["output"] == ["30"]


def test_runner_tracks_variable_updates():
    engine = ExecutionEngine()

    result = engine.run("""
x = 10
x = 20
""")

    assert result["variables"]["x"] == 20
    assert len(result["history"]) == 2


def test_runner_detects_division_by_zero():
    engine = ExecutionEngine()

    result = engine.run("""
x = 10
y = 0
z = x / y
""")

    assert result["events"][-1]["event_type"] == "error"
    assert result["events"][-1]["details"]["message"] == "Division by zero"


def test_runner_rejects_unsupported_code():
    engine = ExecutionEngine()

    result = engine.run("import os")

    assert result["events"][-1]["event_type"] == "error"


def test_runner_pauses_at_breakpoint():
    engine = ExecutionEngine()

    engine.prepare(
        "x = 10\ny = 20\ntotal = x + y",
        breakpoints=[2]
    )

    engine.step()

    result = engine.step()

    assert result["execution"]["is_paused"] is True
    assert result["execution"]["breakpoint_line"] == 2
    assert result["variables"] == {"x": 10}

def test_runner_resumes_after_breakpoint():
    engine = ExecutionEngine()

    engine.prepare(
        "x = 10\ny = 20",
        breakpoints=[2]
    )

    engine.step()

    paused_result = engine.step()

    assert paused_result["execution"]["is_paused"] is True
    assert paused_result["variables"] == {"x": 10}

    result = engine.step()

    assert result["execution"]["is_paused"] is False
    assert result["variables"] == {
        "x": 10,
        "y": 20
    }
def test_runner_handles_multiple_breakpoints():
    engine = ExecutionEngine()

    engine.prepare(
        "a = 1\nb = 2\nc = 3\nd = 4",
        breakpoints=[2, 4]
    )

    engine.step()

    first_pause = engine.step()

    assert first_pause["execution"]["is_paused"] is True
    assert first_pause["execution"]["breakpoint_line"] == 2

    engine.step()
    engine.step()

    second_pause = engine.step()

    assert second_pause["execution"]["is_paused"] is True
    assert second_pause["execution"]["breakpoint_line"] == 4

    result = engine.step()

    assert result["execution"]["is_paused"] is False
    assert result["variables"] == {
        "a": 1,
        "b": 2,
        "c": 3,
        "d": 4
    }
def test_continue_execution_stops_at_multiple_breakpoints():
    engine = ExecutionEngine()

    engine.prepare(
        "a = 1\nb = 2\nc = 3\nd = 4",
        breakpoints=[2, 4]
    )

    # Continue to first breakpoint
    first = engine.continue_execution()

    assert first["result"]["execution"]["is_paused"] is True
    assert first["result"]["execution"]["breakpoint_line"] == 2
    assert first["result"]["variables"] == {"a": 1}
    assert len(first["snapshots"]) == 2

    # Continue to second breakpoint
    second = engine.continue_execution()

    assert second["result"]["execution"]["is_paused"] is True
    assert second["result"]["execution"]["breakpoint_line"] == 4
    assert second["result"]["variables"] == {
        "a": 1,
        "b": 2,
        "c": 3
    }

    # Continue until program completion
    third = engine.continue_execution()

    assert third["result"]["execution"]["is_finished"] is True
    assert third["result"]["variables"] == {
        "a": 1,
        "b": 2,
        "c": 3,
        "d": 4
    }