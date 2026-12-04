
const codeEditor = document.getElementById("codeEditor");
const runBtn = document.getElementById("runBtn");
const stepBtn = document.getElementById("stepBtn");
const resetBtn = document.getElementById("resetBtn");
const previousBtn = document.getElementById("previousBtn");
const nextBtn = document.getElementById("nextBtn");
const replayStatus = document.getElementById("replayStatus");
const replayProgressFill = document.getElementById("replayProgressFill");
const breakpointLinesInput = document.getElementById("breakpointLines");
const applyBreakpointsBtn = document.getElementById("applyBreakpointsBtn");
const breakpointStatus = document.getElementById("breakpointStatus");
const continueBtn = document.getElementById("continueBtn");


const variablesPanel = document.getElementById("variables");
const outputPanel = document.getElementById("output");
const timelinePanel = document.getElementById("timeline");
const variableHistoryPanel = document.getElementById("variableHistory");
const errorExplorerPanel = document.getElementById("errorExplorer");
const watchVariableInput = document.getElementById("watchVariableInput");
const addWatchBtn = document.getElementById("addWatchBtn");
const watchListPanel = document.getElementById("watchList");
let stepStarted = false;
let stepSource = "";
let replaySnapshots = [];
let replayIndex = 0;
let breakpoints = [];
let previousVariableValues = {};
let watchedVariables = [];
let latestExecutionResult = null;


// Send requests to the Python backend
async function sendRequest(endpoint, code = null, extraData = {}) {

    const options = {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        }
    };

    if (code !== null) {
        options.body = JSON.stringify({
            code,
            ...extraData
        });
    }

    const response = await fetch(endpoint, options);

    if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
    }

    return await response.json();
}

function renderResults(result) {
    latestExecutionResult = result;
    // Display output
    outputPanel.textContent = result.output.length
        ? result.output.join("\n")
        : "No output yet.";

// Display variables with Python data types
variablesPanel.innerHTML = "";

const entries = result.variable_details || [];

if (entries.length === 0) {
    variablesPanel.textContent = "No variables created.";
} else {
    entries.forEach(variable => {
        const item = document.createElement("div");
        item.className = "variable-item";

        const name = document.createElement("strong");
        name.className = "variable-name";
        name.textContent = variable.name;

        const value = document.createElement("span");
        value.className = "variable-value";
        value.textContent = String(variable.value);

        const type = document.createElement("span");
        type.className = "variable-type";
        type.textContent = variable.type;

        item.appendChild(name);
        item.appendChild(value);
        item.appendChild(type);

        variablesPanel.appendChild(item);
    });
}
// Refresh the Variable Watchlist
renderWatchList(result);
// Display variable history
variableHistoryPanel.innerHTML = "";

if (!result.history || result.history.length === 0) {
    variableHistoryPanel.textContent = "No variable changes yet.";
} else {
    const seenVariables = new Set();

    result.history.forEach((change, index) => {
        const item = document.createElement("div");
        item.className = "history-event";

        const title = document.createElement("strong");
        title.textContent = `${change.name} = ${change.value}`;

        const detail = document.createElement("p");

        const action = seenVariables.has(change.name)
            ? "Updated"
            : "Created";

        seenVariables.add(change.name);

        detail.textContent = `${action} · Change ${index + 1}`;

        item.appendChild(title);
        item.appendChild(detail);

        variableHistoryPanel.appendChild(item);
    });
}
    // Display execution timeline
    timelinePanel.innerHTML = "";

    result.events.forEach(event => {
        const item = document.createElement("div");
        item.className = "timeline-event";

        const title = document.createElement("strong");
        title.textContent = event.event_type
            .replaceAll("_", " ")
            .toUpperCase();

        const details = document.createElement("p");
        details.textContent =
            `Line ${event.line}: ${JSON.stringify(event.details)}`;

        item.appendChild(title);
        item.appendChild(details);

        timelinePanel.appendChild(item);
    });

    if (result.events.length === 0) {
        timelinePanel.textContent = "No execution events yet.";
    }

    // Display execution progress
    if (result.execution) {
        const progress = document.createElement("p");

        progress.textContent =
            `Steps: ${result.execution.completed_steps} / ` +
            `${result.execution.total_steps}`;

        timelinePanel.prepend(progress);
    }

    // Display errors
    const errors = result.events.filter(
        event => event.event_type === "error"
    );

    errorExplorerPanel.innerHTML = "";

    if (errors.length === 0) {
        errorExplorerPanel.textContent = "No errors detected.";
    } else {
        errors.forEach(error => {
            const item = document.createElement("div");
            item.className = "error-event";
            item.style.cursor = "pointer";
item.title = "Click to select this line in the editor";

item.addEventListener("click", () => {
    const lines = codeEditor.value.split("\n");
    const lineIndex = error.line - 1;

    if (lineIndex < 0 || lineIndex >= lines.length) {
        return;
    }

    const start =
        lines.slice(0, lineIndex).join("\n").length +
        (lineIndex > 0 ? 1 : 0);
    const end = start + lines[lineIndex].length;

    codeEditor.focus();
    codeEditor.setSelectionRange(start, end);
});
            
        

            const title = document.createElement("strong");
            title.textContent = `Error on line ${error.line}`;

            const detail = document.createElement("p");
            detail.textContent = error.details.message;

            const suggestion = document.createElement("p");
            suggestion.className = "error-suggestion";
const message = error.details.message;

if (message.includes("is not defined")) {
    suggestion.textContent =
        "This variable has no value yet. Assign it a value before using it.";
} else if (message === "Division by zero") {
    suggestion.textContent =
        "The number after / is zero. Use a non-zero number.";
} else if (message.includes("Unsupported") || message.includes("Only ")) {
    suggestion.textContent =
        "Try a simple assignment or print(value); this part of Python is not supported yet.";
} else {
    suggestion.textContent =
        "Check this line for a typo or missing symbol.";
}

            item.appendChild(title);
            item.appendChild(detail);
            item.appendChild(suggestion);
            errorExplorerPanel.appendChild(item);
        });

        outputPanel.textContent += "\n\nExecution Error:\n" +
            errors.map(error =>
                `Line ${error.line}: ${error.details.message}`
            ).join("\n");
    }
}


async function runCode() {
    const code = codeEditor.value;

    outputPanel.textContent = "Executing Python code...";
    stepStarted = false;

    try {
        const result = await sendRequest("/run", code);
        renderResults(result);
        // Display breakpoint pause status
if (result.execution.is_paused) {
    breakpointStatus.textContent =
        `Paused at line ${result.execution.breakpoint_line}. Click Step to continue.`;

} else if (breakpoints.length > 0) {
    breakpointStatus.textContent =
        `Active breakpoints: ${breakpoints.join(", ")}`;
}

    } catch (error) {
        outputPanel.textContent =
            "Connection Error: " + error.message;
    }
}


// Execute Python code one statement at a time
async function stepCode() {
    const code = codeEditor.value;

    try {
        // Prepare a new execution session
        if (!stepStarted || stepSource !== code) {
            outputPanel.textContent = "Preparing execution...";

            const initialResult = await sendRequest("/step/start", code, {
    breakpoints: breakpoints
});

            stepStarted = true;
            stepSource = code;

            // Store the initial execution state
            replaySnapshots = [initialResult];
            replayIndex = 0;

            updateReplayView();
        }

        // Stop if execution has already finished
        const lastSnapshot = replaySnapshots[replaySnapshots.length - 1];

        if (lastSnapshot.execution.is_finished) {
            return;
        }

        // Execute one statement
        const result = await sendRequest("/step/next");

        // Save the new execution state
        replaySnapshots.push(result);

        replayIndex = replaySnapshots.length - 1;

        // Display the latest state
        updateReplayView();

        if (result.execution.is_finished) {
            outputPanel.textContent += "\n\nExecution completed.";
        }

    } catch (error) {
        outputPanel.textContent =
            "Connection Error: " + error.message;
    }
}

function resetResults() {
    outputPanel.textContent = "Waiting for execution...";
    variablesPanel.innerHTML =
        '<p class="empty">Variables will appear here.</p>';
    variableHistoryPanel.innerHTML =
        '<p class="empty">Variable changes will appear here.</p>';
    timelinePanel.innerHTML =
        '<p class="empty">Execution events will appear here.</p>';
    errorExplorerPanel.innerHTML =
        '<p class="empty">No errors detected.</p>';

    stepStarted = false;
    stepSource = "";
}
// Reset replay session
stepStarted = false;
stepSource = "";

replaySnapshots = [];
replayIndex = 0;

// Reset replay controls
replayStatus.textContent = "Step 0";

previousBtn.disabled = true;
nextBtn.disabled = true;
updateReplayView();
// Update the replay display
function updateReplayView() {

    if (replaySnapshots.length === 0) {
        replayStatus.textContent = "Step 0";

        replayProgressFill.style.width = "0%";

        previousBtn.disabled = true;
        nextBtn.disabled = true;

        return;
    }

    const currentSnapshot = replaySnapshots[replayIndex];

    renderResults(currentSnapshot);

    const totalSteps = currentSnapshot.execution.total_steps;
    const completedSteps = currentSnapshot.execution.completed_steps;

    // Calculate replay progress
    const progress = totalSteps > 0
        ? (completedSteps / totalSteps) * 100
        : 0;

    replayProgressFill.style.width = `${progress}%`;

    // Update replay counter
    replayStatus.textContent =
        `Step ${completedSteps} / ${totalSteps}`;

    // Update navigation buttons
    previousBtn.disabled = replayIndex === 0;

    nextBtn.disabled =
        replayIndex === replaySnapshots.length - 1;
}

// Move to the previous execution state
function showPreviousStep() {

    if (replayIndex > 0) {
        replayIndex--;
        updateReplayView();
    }
}


// Move to the next execution state
function showNextStep() {

    if (replayIndex < replaySnapshots.length - 1) {
        replayIndex++;
        updateReplayView();
    }
}
// Apply breakpoints
function applyBreakpoints() {

    const rawInput = breakpointLinesInput.value.trim();

    // Clear all breakpoints if input is empty
    if (rawInput === "") {
        breakpoints = [];

        breakpointStatus.textContent = "No breakpoints set.";

        stepStarted = false;
        stepSource = "";

        replaySnapshots = [];
        replayIndex = 0;

        updateReplayView();
        return;
    }

    // Split comma-separated line numbers
    const parts = rawInput.split(",");

    // Validate input
    const invalidParts = parts.filter(
        part => !/^\d+$/.test(part.trim())
    );

    if (invalidParts.length > 0) {
        breakpointStatus.textContent =
            "Invalid input. Enter line numbers like 2, 4, 7.";
        return;
    }

    const parsedLines = parts.map(Number);

    // Check whether line numbers exist in the editor
    const totalLines = codeEditor.value.split(/\r?\n/).length;

    const invalidLines = parsedLines.filter(
        line => line > totalLines
    );

    if (invalidLines.length > 0) {
        breakpointStatus.textContent =
            `Invalid line number. Your code has ${totalLines} lines.`;
        return;
    }

    // Remove duplicates and sort line numbers
    breakpoints = [...new Set(parsedLines)]
        .sort((a, b) => a - b);

    breakpointStatus.textContent =
        `Active breakpoints: ${breakpoints.join(", ")}`;

    // Start a fresh execution session
    stepStarted = false;
    stepSource = "";

    replaySnapshots = [];
    replayIndex = 0;

    updateReplayView();
}
// Continue Python execution until the next breakpoint
async function continueCode() {
    const code = codeEditor.value;

    try {
        // Prepare a new execution session if necessary
        if (!stepStarted || stepSource !== code) {
            outputPanel.textContent = "Preparing execution...";

            const initialResult = await sendRequest(
                "/step/start",
                code,
                { breakpoints: breakpoints }
            );

            stepStarted = true;
            stepSource = code;

            replaySnapshots = [initialResult];
            replayIndex = 0;

            updateReplayView();
        }

        // Check whether execution has already finished
        const lastSnapshot =
            replaySnapshots[replaySnapshots.length - 1];

        if (lastSnapshot.execution.is_finished) {
            return;
        }

        // Request continuous execution from the backend
        const response = await sendRequest("/step/continue");

        // Save every returned execution snapshot
        if (response.snapshots && response.snapshots.length > 0) {
            replaySnapshots.push(...response.snapshots);

            replayIndex = replaySnapshots.length - 1;

            updateReplayView();
        }

        const result = response.result;

        // Display breakpoint status
        if (result.execution.is_paused) {
            breakpointStatus.textContent =
                `Paused at line ${result.execution.breakpoint_line}. Click Step or Continue to continue.`;
        } else if (result.execution.is_finished) {
            outputPanel.textContent += "\n\nExecution completed.";
        }

    } catch (error) {
        outputPanel.textContent =
            "Connection Error: " + error.message;
    }
}
// Display watched variables
function renderWatchList(result = latestExecutionResult) {

    watchListPanel.innerHTML = "";

    if (watchedVariables.length === 0) {
        watchListPanel.textContent =
            "No variables being watched.";
        return;
    }

    const variables = result?.variables || {};

    const details = result?.variable_details || [];

    watchedVariables.forEach(name => {

        const item = document.createElement("div");
        item.className = "watch-item";

        const variableName = document.createElement("strong");
        variableName.textContent = name;

        const value = document.createElement("span");

        const exists = Object.prototype.hasOwnProperty.call(
            variables,
            name
        );

        if (exists) {
            value.textContent = String(variables[name]);

            const variable = details.find(
                entry => entry.name === name
            );

            const type = document.createElement("small");
            type.textContent = variable
                ? variable.type
                : "unknown";

            item.appendChild(type);

        } else {
            value.textContent = "Not created yet";
        }

        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.textContent = "Remove";

        removeBtn.addEventListener("click", () => {

            watchedVariables = watchedVariables.filter(
                variable => variable !== name
            );

            renderWatchList(latestExecutionResult);
        });

        item.appendChild(variableName);
        item.appendChild(value);
        item.appendChild(removeBtn);

        watchListPanel.appendChild(item);
    });
}


// Add a variable to the Watchlist
function addWatchedVariable() {

    const name = watchVariableInput.value.trim();

    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
        const message = document.createElement("p");
        message.textContent =
            "Enter a valid Python variable name.";
        message.className = "empty";

        watchListPanel.appendChild(message);
        return;
    }

    if (watchedVariables.includes(name)) {
        return;
    }

    watchedVariables.push(name);

    watchVariableInput.value = "";

    renderWatchList(latestExecutionResult);
}
// Button events
runBtn.addEventListener("click", runCode);
stepBtn.addEventListener("click", stepCode);
resetBtn.addEventListener("click", resetResults);
previousBtn.addEventListener("click", showPreviousStep);
nextBtn.addEventListener("click", showNextStep);
applyBreakpointsBtn.addEventListener("click", applyBreakpoints);
continueBtn.addEventListener("click", continueCode);
addWatchBtn.addEventListener("click", addWatchedVariable);


// Editing code starts a fresh step session next time
codeEditor.addEventListener("input", () => {
    stepStarted = false;
});
