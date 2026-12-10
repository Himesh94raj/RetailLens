# RetailLens

RetailLens is an e-commerce text-to-SQL project for Himesh94raj. It analyzes a synthetic store with 80 customers and 240 orders across six related SQLite tables. Completed orders count toward revenue, which is reported in INR.

| Mode | Features |
| --- | --- |
| GitHub Pages demo | Choose from six sample questions. SQLite runs in the browser via sql.js. View the SQL, chart and result table, or export CSV. |
| Local Streamlit app | Run the same examples and enable LangChain with Ollama to generate SQLite from custom questions. |

## Run locally

Use Python 3.11 or later. Open a terminal in this folder.

```sh
python -m venv .venv
```

Activate with `.venv\Scripts\activate` on Windows Command Prompt or `source .venv/bin/activate` on macOS and Linux.

```sh
python -m pip install -r requirements.txt
python -m streamlit run app.py
```

To ask custom questions, install [Ollama](https://ollama.com/download), start it and run `ollama pull deepseek-r1:8b`. Choose **Local Ollama** in the app sidebar. You can also select a different installed model by entering its tag. Try asking “Which city generated the most revenue in March 2026?”

The local query runner uses a read-only connection, an SQLite authorizer, a three-second execution deadline and a 250-row display limit. Generated SQL can contain analytical errors. Review it alongside the results.

## Publish the demo

Upload the project to a public GitHub repository named `RetailLens`. In the repository, open **Settings → Pages**, choose **Deploy from a branch**, then select **main** and **/docs**. GitHub Pages hosts the sample-question demo. Ollama and Streamlit run locally.

To preview the Pages version before publishing, run `python -m http.server 8000 --directory docs` and open `http://localhost:8000`. The demo loads sql.js from jsDelivr.

## Dataset and reference

`python seed.py` rebuilds the included sample database. The six tables are customers, categories, products, orders, order_items and payments.

Inspired by Yasmeen Mulla's [AI Data Analyst](https://github.com/yasmeenmulla270/AI_Data_Analyst). RetailLens uses its own implementation and synthetic dataset.
