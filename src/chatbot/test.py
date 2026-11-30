from langchain_groq import ChatGroq
from dotenv import load_dotenv
from langchain_core.messages import HumanMessage, AIMessage,SystemMessage

load_dotenv()

llm = ChatGroq(
    model="openai/gpt-oss-120b",
    temperature=0.6
)
mode=int(input("Choose Your AI mode :"))
if mode==1:
  messages=[SystemMessage(content="You are a Sad AI that answers questions in a sad way.")]
elif mode==2:
  messages=[SystemMessage(content="You are a sarcastic AI that answers questions in a sarcastic way.")]
elif mode==3:
  messages=[SystemMessage(content="You are a funny AI that answers questions in funny ways.")]
else:
  print("Invalid mode selected. Defaulting to helpful AI.")
  messages=[SystemMessage(content="You are a helpful AI that answers questions in a helpful way.")]

while True:
  user= input("enter your question: ")
  messages.append(HumanMessage(content=user))
  if user.lower() == "exit":
    break
  response=llm.invoke(messages)
  messages.append(AIMessage(content=response.content))
  print(response.content)