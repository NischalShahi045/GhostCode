
import ast

from engine.parser import PythonParser
from engine.tracker import VariableTracker
from engine.events import EventRecorder

class BreakSignal(ValueError):
    pass
class ExecutionEngine:
    """Safely execute a limited subset of Python step by step."""

    def __init__(self):
        self.parser = PythonParser()
        self.tracker = VariableTracker()
        self.recorder = EventRecorder()
        self.output = []

        self.statements = []
        self.current_index = 0
        self.finished = True
        self.breakpoints = set()
        self.is_paused = False
        self.breakpoint_line = None

    def reset(self):
        """Reset the execution state."""

        self.tracker.reset()
        self.recorder.reset()
        self.output.clear()

        self.statements = []
        self.current_index = 0
        self.finished = True
        self.breakpoints = set()
        self.is_paused = False
        self.breakpoint_line = None

    def evaluate(self, node):
        """Evaluate only explicitly supported AST expressions."""

        if isinstance(node, ast.Constant):
            if type(node.value) in (int, float, str, bool):
                return node.value
            raise ValueError("Unsupported constant")

        if isinstance(node, ast.Name):
            variables = self.tracker.get_variables()

            if node.id not in variables:
                raise ValueError(f"Variable '{node.id}' is not defined")

            return variables[node.id]

        if isinstance(node, ast.BinOp):
            left = self.evaluate(node.left)
            right = self.evaluate(node.right)

            if type(left) not in (int, float):
                raise ValueError("Arithmetic requires numbers")

            if type(right) not in (int, float):
                raise ValueError("Arithmetic requires numbers")

            if isinstance(node.op, ast.Add):
                return left + right
            if isinstance(node.op, ast.Sub):
                return left - right
            if isinstance(node.op, ast.Mult):
                return left * right
            if isinstance(node.op, ast.Div):
                if right == 0:
                    raise ValueError("Division by zero")
                return left / right

            raise ValueError("Unsupported arithmetic operator")
        if isinstance(node, ast.BoolOp):
            if isinstance(node.op, ast.And):
                for value_node in node.values:
                    value = self.evaluate(value_node)
                    if type(value) is not bool:
                        raise ValueError("Logical conditions must be True or False")
                    if not value:
                        return False
                return True

            if isinstance(node.op, ast.Or):
                for value_node in node.values:
                    value = self.evaluate(value_node)
                    if type(value) is not bool:
                        raise ValueError("Logical conditions must be True or False")
                    if value:
                        return True
                return False

            raise ValueError("Unsupported logical operator")
        if isinstance(node, ast.Compare):
            if len(node.ops) != 1 or len(node.comparators) != 1:
                raise ValueError("Only one comparison at a time is supported")

            left = self.evaluate(node.left)
            right = self.evaluate(node.comparators[0])

            if type(left) not in (int, float) or type(right) not in (int, float):
                raise ValueError("Comparisons require numbers")

            operator = node.ops[0]

            if isinstance(operator, ast.Gt):
                return left > right
            if isinstance(operator, ast.Lt):
                return left < right
            if isinstance(operator, ast.GtE):
                return left >= right
            if isinstance(operator, ast.LtE):
                return left <= right
            if isinstance(operator, ast.Eq):
                return left == right
            if isinstance(operator, ast.NotEq):
                return left != right

            raise ValueError("Unsupported comparison operator")
        if isinstance(node, ast.UnaryOp):
            value = self.evaluate(node.operand)
            if isinstance(node.op, ast.Not):
                if type(value) is not bool:
                    raise ValueError("Logical not requires True or False")
                return not value
            if type(value) not in (int, float):
                raise ValueError("Unary operation requires a number")

            if isinstance(node.op, ast.USub):
                return -value
            if isinstance(node.op, ast.UAdd):
                return value

            raise ValueError("Unsupported unary operator")

        raise ValueError(
            f"Unsupported expression: {type(node).__name__}"
        )

    def execute_statement(self, statement):
        """Execute one supported Python statement."""

        line = statement.lineno

        if isinstance(statement, ast.Assign):
            if len(statement.targets) != 1:
                raise ValueError("Only one assignment target is supported")

            target = statement.targets[0]

            if not isinstance(target, ast.Name):
                raise ValueError(
                    "Only simple variable assignments are supported"
                )

            name = target.id
            value = self.evaluate(statement.value)

            existed = name in self.tracker.get_variables()
            self.tracker.update(name, value)

            event_type = (
                "variable_updated" if existed else "variable_created"
            )

            self.recorder.record(
                event_type,
                line,
                name=name,
                value=value
            )

        elif isinstance(statement, ast.Expr):
            if not isinstance(statement.value, ast.Call):
                raise ValueError("Unsupported expression statement")

            call = statement.value

            if not (
                isinstance(call.func, ast.Name)
                and call.func.id == "print"
                and len(call.args) == 1
                and not call.keywords
            ):
                raise ValueError("Only print(value) is supported")

            value = self.evaluate(call.args[0])
            self.output.append(str(value))

            self.recorder.record(
                "output",
                line,
                value=value
            )
        elif isinstance(statement, ast.While):
            iterations = 0

            while True:
                condition = self.evaluate(statement.test)

                if type(condition) is not bool:
                    raise ValueError("A while condition must be True or False")

                self.recorder.record(
                    "condition_checked",
                    line,
                    result=condition
                )

                if not condition:
                    break

                if iterations >= 100:
                    raise ValueError("While loop exceeded 100 iterations")
                self.recorder.record(
                    "loop_iteration",
                    line,
                    iteration=iterations + 1
                )
                try:
                    for nested_statement in statement.body:
                        self.execute_statement(nested_statement)
                except BreakSignal:
                    break                

                iterations += 1
        elif isinstance(statement, ast.If):
            condition = self.evaluate(statement.test)

            if type(condition) is not bool:
                raise ValueError("An if condition must be True or False")

            self.recorder.record(
                "condition_checked",
                line,
                result=condition
            )

            branch = statement.body if condition else statement.orelse

            for nested_statement in branch:
                self.execute_statement(nested_statement)
        elif isinstance(statement, ast.For):
            if not isinstance(statement.target, ast.Name):
                raise ValueError("For loops need a simple variable")

            if not (
                isinstance(statement.iter, ast.Call)
                and isinstance(statement.iter.func, ast.Name)
                and statement.iter.func.id == "range"
                and not statement.iter.keywords
            ):
                raise ValueError("For loops must use range(...)")

            if statement.orelse:
                raise ValueError("For-else is not supported")

            if not 1 <= len(statement.iter.args) <= 3:
                raise ValueError("range() needs 1, 2, or 3 arguments")

            range_args = [
                self.evaluate(argument)
                for argument in statement.iter.args
            ]

            if any(type(value) is not int for value in range_args):
                raise ValueError("range() arguments must be whole numbers")

            variable_name = statement.target.id
            iterations = 0

            for value in range(*range_args):
                if iterations >= 100:
                    raise ValueError("For loop exceeded 100 iterations")

                existed = variable_name in self.tracker.get_variables()
                self.tracker.update(variable_name, value)

                event_type = (
                    "variable_updated" if existed else "variable_created"
                )
                self.recorder.record(
                    event_type,
                    line,
                    name=variable_name,
                    value=value
                )

                self.recorder.record(
                    "loop_iteration",
                    line,
                    iteration=iterations + 1,
                    value=value
                )
                
                try:
                    for nested_statement in statement.body:
                        self.execute_statement(nested_statement)
                except BreakSignal:
                    break 

                iterations += 1  
        elif isinstance(statement, ast.Break):
            raise BreakSignal("break can only be used inside a loop")      
        else:
            raise ValueError(
                f"Unsupported statement: {type(statement).__name__}"
            )

    def prepare(self, source_code, breakpoints=None):
        """Parse source code and prepare it for step execution."""

        self.reset()
        self.breakpoints = {
    line for line in (breakpoints or [])
    if type(line) is int and line > 0
}

        statements = self.parser.get_statements(source_code)

        if isinstance(statements, dict):
            self.recorder.record(
                "error",
                statements.get("line") or 0,
                message=statements["error"]
            )
            self.finished = True
            return self.get_results()

        self.statements = statements
        self.finished = len(self.statements) == 0

        return self.get_results()

    def step(self):
        """Execute exactly one statement."""

        if self.finished:
            return self.get_results()

        statement = self.statements[self.current_index]
            # Check whether execution should pause at a breakpoint
        if self.is_paused:
            # Continue past the breakpoint on the next Step click
            self.is_paused = False
            self.breakpoint_line = None

        elif statement.lineno in self.breakpoints:
            self.is_paused = True
            self.breakpoint_line = statement.lineno

            self.recorder.record(
            "breakpoint_hit",
            statement.lineno,
            message="Execution paused at breakpoint"
            )

            return self.get_results()
        try:
            self.execute_statement(statement)

        except (ValueError, TypeError, ZeroDivisionError) as error:
            self.recorder.record(
                "error",
                statement.lineno,
                message=str(error)
            )
            self.finished = True

        self.current_index += 1

        if self.current_index >= len(self.statements):
            self.finished = True

        return self.get_results()
    def continue_execution(self):
        """Execute until the next breakpoint or program completion."""

        snapshots = []

        while not self.finished:
            result = self.step()

            # Save every execution state for replay
            snapshots.append(result)

            # Stop when a breakpoint is reached
            if result["execution"]["is_paused"]:
                break

        return {
            "snapshots": snapshots,
            "result": self.get_results()
        }
    def run(self, source_code):
        """Execute all statements and return the results."""

        self.prepare(source_code)

        while not self.finished:
            self.step()

        return self.get_results()

    def get_results(self):
        """Return execution information."""

        return {
            "variables": self.tracker.get_variables(),
            "variable_details": [
    {
        "name": name,
        "value": value,
        "type": type(value).__name__
    }
    for name, value in self.tracker.get_variables().items()
],
            "history": self.tracker.get_history(),
            "events": self.recorder.get_events(),
            "output": self.output.copy(),
            "execution": {
                "completed_steps": self.current_index,
                "total_steps": len(self.statements),
                "is_finished": self.finished,
                "is_paused": self.is_paused,
                "breakpoint_line": self.breakpoint_line

            }
        }
