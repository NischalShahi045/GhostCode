
import ast


class PythonParser:
    """Parse Python source code into an Abstract Syntax Tree."""

    def parse(self, source_code: str):
        try:
            tree = ast.parse(source_code)
            return tree

        except SyntaxError as error:
            return {
                "error": error.msg,
                "line": error.lineno,
                "column": error.offset,
            }

    def get_statements(self, source_code: str):
        """Return the top-level statements in the source code."""

        tree = self.parse(source_code)

        if isinstance(tree, dict):
            return tree

        return tree.body
