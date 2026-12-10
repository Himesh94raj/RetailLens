"""Streamlit interface for RetailLens."""
import sqlite3

import pandas as pd
import streamlit as st

from analyst import EXAMPLES, run_query, schema, translate

st.set_page_config(page_title="RetailLens", page_icon="📊", layout="wide")
st.title("RetailLens")
st.caption("Text-to-SQL for an e-commerce store")
with st.sidebar:
    mode = st.radio("Query mode", ["Sample questions", "Local Ollama"])
    model = st.text_input("Ollama model", "deepseek-r1:8b") if mode == "Local Ollama" else None
    with st.expander("Database schema"):
        st.code(schema(), language="sql")

example = st.selectbox("Sample question", [item["question"] for item in EXAMPLES])
with st.form("question"):
    custom = st.text_input("Custom question", disabled=mode != "Local Ollama", max_chars=500)
    submitted = st.form_submit_button("Run analysis", type="primary")

if submitted:
    try:
        with st.spinner("Running analysis…"):
            sql = translate(custom.strip() or example, model)
            columns, rows, truncated = run_query(sql)
        frame = pd.DataFrame(rows, columns=columns)
        st.code(sql, language="sql")
        st.dataframe(frame, hide_index=True)
        if truncated:
            st.caption("Showing the first 250 rows.")
        if rows and frame.shape[1] == 2 and pd.api.types.is_numeric_dtype(frame.iloc[:, 1]):
            st.bar_chart(frame, x=columns[0], y=columns[1])
        st.download_button("Download CSV", frame.to_csv(index=False), "retail_results.csv", "text/csv")
    except (ValueError, sqlite3.Error) as error:
        st.error(str(error))
    except Exception as error:
        st.error(f"Ollama request failed. Check that Ollama is running and the model is installed. {error}")
