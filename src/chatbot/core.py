"""Chat logic, kept separate from the web layer so the CLI and the API share it."""
import os
from collections import OrderedDict

from dotenv import load_dotenv
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_groq import ChatGroq

load_dotenv()

MODES = {
    "sad": "You are a sad AI that answers questions in a sad way.",
    "sarcastic": "You are a sarcastic AI that answers questions in a sarcastic way.",
    "funny": "You are a funny AI that answers questions in funny ways.",
    "helpful": "You are a helpful AI that answers questions in a helpful way.",
}
MAX_MESSAGES = 30   # history kept per session (excluding the system prompt)
MAX_SESSIONS = 200  # oldest sessions are dropped beyond this


class ChatEngine:
    def __init__(self) -> None:
        if not os.getenv("GROQ_API_KEY"):
            raise RuntimeError("GROQ_API_KEY is missing. Add it to your .env file.")
        self.llm = ChatGroq(model="openai/gpt-oss-120b", temperature=0.6)
        self.sessions: OrderedDict[str, list] = OrderedDict()

    def _history(self, session_id: str, mode: str) -> list:
        if session_id not in self.sessions:
            self.sessions[session_id] = [SystemMessage(content=MODES[mode])]
            while len(self.sessions) > MAX_SESSIONS:
                self.sessions.popitem(last=False)
        self.sessions.move_to_end(session_id)
        return self.sessions[session_id]

    async def reply(self, session_id: str, mode: str, text: str) -> str:
        history = self._history(session_id, mode)
        history.append(HumanMessage(content=text))
        try:
            response = await self.llm.ainvoke(history)
        except Exception:
            history.pop()  # don't keep a question that never got an answer
            raise
        history.append(AIMessage(content=response.content))
        history[1:] = history[1:][-MAX_MESSAGES:]
        return response.content