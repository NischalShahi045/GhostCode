
const codeEditor = document.getElementById("codeEditor");
const runBtn = document.getElementById("runBtn");
const stepBtn = document.getElementById("stepBtn");
const variablesPanel = document.getElementById("variables");
const outputPanel = document.getElementById("output");

let steps = [];
let currentStep = 0;
let variables = {};
let output = [];

// Read and prepare Python code
function prepareExecution() {
    const code = codeEditor.value;

    steps = code
        .split("\n")
        .map(line => line.trim())
        .filter(line => line !== "");

    currentStep = 0;
    variables = {};
    output = [];

    renderVariables();
    outputPanel.textContent = "Execution started...";
}

// Execute one supported Python statement
function executeStep() {
    if (currentStep >= steps.length) {
        outputPanel.textContent = output.join("\n") || "Execution completed.";
        return;
    }

    const line = steps[currentStep];

    try {
        if (line.startsWith("print(") && line.endsWith(")")) {
            const expression = line.slice(6, -1).trim();

            const value = Object.hasOwn(variables, expression)
                ? variables[expression]
                : Number.isNaN(Number(expression))
                    ? expression.replace(/^["']|["']$/g, "")
                    : Number(expression);

            output.push(value);
        } else {
            const match = line.match(/^([a-zA-Z_]\w*)\s*=\s*(.+)$/);

            if (!match) {
                throw new Error("Unsupported statement");
            }

            const name = match[1];
            const expression = match[2];

            const calculation = expression.match(
                /^(-?\d+(?:\.\d+)?)\s*([+*/-])\s*(-?\d+(?:\.\d+)?)$/
            );

            if (calculation) {
                const a = Number(calculation[1]);
                const operator = calculation[2];
                const b = Number(calculation[3]);

                if (operator === "/" && b === 0) {
                    throw new Error("Division by zero");
                }

                variables[name] = {
                    "+": () => a + b,
                    "-": () => a - b,
                    "*": () => a * b,
                    "/": () => a / b
                }[operator]();
            } else if (Object.hasOwn(variables, expression)) {
                variables[name] = variables[expression];
            } else if (/^-?\d+(?:\.\d+)?$/.test(expression)) {
                variables[name] = Number(expression);
            } else {
                throw new Error("Unsupported expression");
            }
        }

        currentStep++;
        renderVariables();

        outputPanel.textContent = output.join("\n") || "No output yet.";

        if (currentStep >= steps.length) {
            outputPanel.textContent += "\n\nExecution completed.";
        }

    } catch (error) {
        outputPanel.textContent = "Error: " + error.message;
        currentStep = steps.length;
    }
}

// Display variables
function renderVariables() {
    variablesPanel.innerHTML = "";

    const entries = Object.entries(variables);

    if (entries.length === 0) {
        variablesPanel.textContent = "No variables yet.";
        return;
    }

    entries.forEach(([name, value]) => {
        const item = document.createElement("p");
        item.textContent = `${name} = ${value}`;
        variablesPanel.appendChild(item);
    });
}

// Run all steps
function runCode() {
    prepareExecution();

    while (currentStep < steps.length) {
        executeStep();
    }
}

// Run one step at a time
function stepCode() {
    if (currentStep >= steps.length) {
        prepareExecution();
    }

    executeStep();
}

runBtn.addEventListener("click", runCode);
stepBtn.addEventListener("click", stepCode);
