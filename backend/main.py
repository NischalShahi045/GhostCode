
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from engine.runner import ExecutionEngine


app = FastAPI(
    title="GHOSTCODE API",
    description="Python Execution Visualizer API",
    version="0.2.0"
)

# Shared engine for the current single-user step session
step_engine = ExecutionEngine()


class CodeRequest(BaseModel):
    code: str
    breakpoints: list[int] = Field(default_factory=list)


@app.get("/")
def health_check():
    return {
        "status": "online",
        "message": "GHOSTCODE API is running"
    }


@app.post("/run")
def run_code(request: CodeRequest):
    engine = ExecutionEngine()
    return engine.run(request.code)


@app.post("/step/start")
def start_step_execution(request: CodeRequest):
    return step_engine.prepare(
    request.code,
    request.breakpoints
)


@app.post("/step/next")
def execute_next_step():
    return step_engine.step()
@app.post("/step/continue")
def continue_execution():
    return step_engine.continue_execution()


app.mount(
    "/app",
    StaticFiles(directory="frontend", html=True),
    name="frontend"
)
