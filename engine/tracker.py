
class VariableTracker:
    """Track variable values and their execution history."""

    def __init__(self):
        self.variables = {}
        self.history = []

    def update(self, name, value):
        """Update a variable and record its new value."""

        self.variables[name] = value

        self.history.append({
            "name": name,
            "value": value
        })

    def get_variables(self):
        """Return the current variable values."""

        return self.variables.copy()

    def get_history(self):
        """Return the complete variable history."""

        return self.history.copy()

    def reset(self):
        """Clear all tracked variables and history."""

        self.variables.clear()
        self.history.clear()
