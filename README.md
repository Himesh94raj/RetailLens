# RetailLens

RetailLens is a small analytics app for an online store. Ask a question in plain English and see the SQLite query, its results, and a chart when the result can be plotted. You can download any result as CSV.

[Open the live demo](https://himesh94raj.github.io/RetailLens/)

## Shop desk

[Open the shop dashboard](https://himesh94raj.github.io/RetailLens/shop.html) in English or Hindi. The sample shop includes sales, stock, customer balances, closing figures, and supplier quotes.

Download a template for each sheet you want to replace, keep the column names, and import your Excel or CSV file. Each import replaces that section for the current tab. Dates use YYYY-MM-DD. Set each product’s reorder level to your desired stock quantity.

The dashboard calculates reorder quantities, collections due, expiry alerts, and differences between recorded and received payments. Download reorder and collection lists as Excel files. Review reminder text before sharing it with a customer. Refreshing the page clears imported data.

## Try a question

- What was the revenue in March?
- Show the top 3 products by revenue in May.
- How many cancelled orders were placed in February?
- Show revenue by city.
- What was the average order value in June?

Common store questions run immediately. For other questions, open **More question options** and choose **Load browser model**. This needs a WebGPU-capable browser and downloads model files on first use. Requests to the model and SQL execution happen on your device. The database can only answer questions covered by the sample data, and you can review the generated SQL under each result.

## Run the Python app

With Python 3.11 or later, clone the repo and create a virtual environment:

```bash
git clone https://github.com/Himesh94raj/RetailLens.git
cd RetailLens
python -m venv .venv
```

Activate with `.venv\Scripts\activate` in Windows Command Prompt or `source .venv/bin/activate` on macOS and Linux. Then run:

```bash
python -m pip install -r requirements.txt
python -m streamlit run app.py
```

The sample questions work immediately. To ask custom questions, install and start [Ollama](https://ollama.com/download), run `ollama pull deepseek-r1:8b`, and select **Local Ollama** in the Streamlit sidebar. You can enter the tag of another installed Ollama model there.

## Dataset

The synthetic dataset has 80 customers and 240 orders from January through June 2026. All amounts are in INR. Only completed orders count toward revenue.

| Table | Contains |
| --- | --- |
| `customers` | Customer names and cities |
| `categories` | Product categories |
| `products` | Product names, categories, and list prices |
| `orders` | Customers, order dates, and order statuses |
| `order_items` | Product quantities and prices at the time of purchase |
| `payments` | Payment method and amount for completed orders |

Run `python seed.py` to regenerate the sample database.

## Project layout

| Path | Purpose |
| --- | --- |
| `docs/` | GitHub Pages interface, browser query handling, and SQLite dataset |
| `app.py` | Streamlit interface |
| `analyst.py` | Schema lookup, Ollama integration, and read-only SQLite queries |
| `seed.py` | Reproducible demo data |

To preview the GitHub Pages interface locally, run `python -m http.server 8000 --directory docs` and open `http://localhost:8000`.
