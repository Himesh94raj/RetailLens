"""Schema extraction, local language-model translation and bounded query execution."""
from contextlib import closing
import json
import re
import sqlite3
from time import monotonic

from seed import DATABASE

EXAMPLES = json.loads(DATABASE.with_name("questions.json").read_text(encoding="utf-8"))
READ_ACTIONS = {sqlite3.SQLITE_SELECT, sqlite3.SQLITE_READ, sqlite3.SQLITE_FUNCTION,
                sqlite3.SQLITE_RECURSIVE}
ROW_LIMIT = 250

def schema():
    with closing(sqlite3.connect(f"{DATABASE.as_uri()}?mode=ro", uri=True)) as db:
        rows = db.execute("SELECT sql FROM sqlite_master WHERE type='table' ORDER BY name")
        return "\n".join(sql for (sql,) in rows)

def run_query(sql):
    deadline = monotonic() + 3
    with closing(sqlite3.connect(f"{DATABASE.as_uri()}?mode=ro", uri=True)) as db:
        db.enable_load_extension(False)
        db.set_authorizer(lambda action, arg, name, *_: sqlite3.SQLITE_OK
                          if action in READ_ACTIONS and name != "load_extension"
                          else sqlite3.SQLITE_DENY)
        db.set_progress_handler(lambda: int(monotonic() >= deadline), 1000)
        result = db.execute(sql)
        rows = result.fetchmany(ROW_LIMIT + 1)
        return [column[0] for column in result.description], rows[:ROW_LIMIT], len(rows) > ROW_LIMIT

def normalize(question):
    return " ".join(question.lower().strip().rstrip("?").split())

def translate(question, model=None):
    for example in EXAMPLES:
        if normalize(question) == normalize(example["question"]):
            return example["sql"]
    if model is None:
        raise ValueError("Choose a sample question or enable Ollama for custom questions.")
    from langchain_core.prompts import ChatPromptTemplate
    from langchain_ollama import ChatOllama

    prompt = ChatPromptTemplate.from_messages([
        ("system", """Translate retail questions into one read-only SQLite SELECT statement.
Return only SQL, no commentary. Use only this schema:
{schema}
Completed orders represent realized sales. payments contains only completed orders.
For category and product revenue use order_items.quantity * unit_price_inr and completed orders.
Dates are ISO YYYY-MM-DD. Monetary values are in INR.
If the schema cannot answer the question, return UNSUPPORTED."""),
        ("human", "{question}"),
    ])
    llm = ChatOllama(model=model, temperature=0, client_kwargs={"timeout": 120})
    response = (prompt | llm).invoke({"question": question, "schema": schema()})
    answer = re.sub(r"<think>.*?</think>", "", response.content, flags=re.S).strip()
    fenced = re.fullmatch(r"```(?:sql)?\s*(.*?)\s*```", answer, re.S | re.I)
    sql = fenced[1].strip() if fenced else answer
    if not re.match(r"^(SELECT|WITH)\b", sql, re.I):
        raise ValueError("The model could not produce a supported SQL query.")
    return sql
