from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from src.chatbot.core import ChatEngine

BASE = Path(__file__).parent


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.engine = ChatEngine()  # fails fast if the API key is missing
    yield


app = FastAPI(title="Moodbot", lifespan=lifespan)
app.mount("/static", StaticFiles(directory=BASE / "static"), name="static")


class ChatRequest(BaseModel):
    session_id: str = Field(min_length=8, max_length=64)
    mode: Literal["sad", "sarcastic", "funny", "helpful"]
    message: str = Field(min_length=1, max_length=2000)


class ChatResponse(BaseModel):
    reply: str


@app.get("/")
async def index():
    return FileResponse(BASE / "templates" / "index.html")


@app.post("/api/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    text = req.message.strip()
    if not text:
        raise HTTPException(422, "Message can't be empty.")
    try:
        reply = await app.state.engine.reply(req.session_id, req.mode, text)
    except Exception as exc:
        raise HTTPException(502, f"The model request failed: {exc}") from exc
    return ChatResponse(reply=reply)