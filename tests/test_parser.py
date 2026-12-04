
from engine.parser import PythonParser


def test_parser_reads_valid_python():
    parser = PythonParser()

    statements = parser.get_statements("x = 10")

    assert len(statements) == 1


def test_parser_detects_invalid_python():
    parser = PythonParser()

    result = parser.parse("x =")

    assert isinstance(result, dict)
    assert "error" in result
