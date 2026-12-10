"use strict";
const selector = document.querySelector("#question");
const form = document.querySelector("#query-form");
const status = document.querySelector("#status");
const results = document.querySelector("#results");
const chart = document.querySelector("#chart");
const number = new Intl.NumberFormat("en-IN");
const exampleSelect = document.querySelector("#example");
const runButton = document.querySelector("#run");
const modelButton = document.querySelector("#model");
let database, questions, current, engine;

async function getFile(path, format) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response[format]();
}

function renderTable(columns, values) {
  const table = document.querySelector("table");
  table.replaceChildren();
  const header = table.createTHead().insertRow();
  for (const name of columns) {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = name.replaceAll("_", " ");
    header.append(cell);
  }
  const body = table.createTBody();
  for (const row of values) {
    const line = body.insertRow();
    for (const value of row) {
      line.insertCell().textContent = typeof value === "number" ? number.format(value) : value ?? "";
    }
  }
}

function renderChart(values) {
  chart.replaceChildren();
  if (!values.length || values.some(row => typeof row[1] !== "number" || row[1] < 0)) return;
  const max = Math.max(1, ...values.map(row => row[1]));
  for (const [label, value] of values) {
    const line = document.createElement("div");
    line.className = "bar-row";
    const caption = document.createElement("span");
    caption.textContent = label;
    const bar = document.createElement("progress");
    bar.className = "bar";
    bar.max = max;
    bar.value = value;
    line.append(caption, bar);
    chart.append(line);
  }
}

async function modelQuery(question) {
  const schema = database.exec("SELECT sql FROM sqlite_master WHERE type = 'table'")[0]
    .values.flat().join("\n");
  const response = await engine.chat.completions.create({
    messages: [
      {role:"system", content:`Write one SQLite SELECT or WITH query for the supplied store question. Return only SQL, or UNSUPPORTED if the schema cannot answer. Amounts are in INR. Only completed orders count as revenue. Payments exist only for completed orders. The sample data covers January to June 2026. Schema:\n${schema}`},
      {role:"user", content:question}
    ],
    temperature:0,
    max_tokens:350,
  });
  const raw = response.choices[0]?.message.content?.trim() ?? "";
  const match = raw.match(/^```(?:sql)?\s*([\s\S]*?)\s*```$/i);
  const sql = (match?.[1] ?? raw).replace(/;\s*$/, "");
  if (!/^(SELECT|WITH)\b/i.test(sql)) throw new Error("The browser model could not answer this question with the available store data.");
  return sql;
}

async function run() {
  runButton.disabled = true;
  exampleSelect.disabled = true;
  results.hidden = true;
  status.textContent = "Running analysis…";
  try {
    const question = selector.value.trim();
    if (!question) throw new Error("Enter a question about the store.");
    let sql = builtInQuery(question, questions);
    if (!sql && !engine) throw new Error("Try a question about sales, orders, customers, or payments, or load the browser model for custom queries.");
    if (!sql) sql = await modelQuery(question);
    const query = database.prepare(`SELECT * FROM (\n${sql}\n) LIMIT 251`);
    try {
      const columns = query.getColumnNames();
      const values = [];
      while (query.step() && values.length < 251) values.push(query.get());
      current = {columns, values:values.slice(0,250)};
      status.textContent = values.length > 250 ? "Showing the first 250 rows." : `${values.length} ${values.length === 1 ? "row" : "rows"} returned.`;
    } finally {
      query.free();
    }
    renderTable(current.columns, current.values);
    renderChart(current.values);
    document.querySelector("#sql").textContent = sql;
    results.hidden = false;
  } catch (error) {
    status.textContent = error.message;
  } finally {
    runButton.disabled = false;
    exampleSelect.disabled = false;
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  run();
});

exampleSelect.addEventListener("change", () => {
  if (exampleSelect.value !== "") selector.value = questions[Number(exampleSelect.value)].question;
});

modelButton.addEventListener("click", async () => {
  if (!navigator.gpu) {
    status.textContent = "WebGPU is unavailable in this browser. Built-in questions still work.";
    return;
  }
  modelButton.disabled = true;
  status.textContent = "Loading the browser model…";
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      status.textContent = "No WebGPU adapter was found. Built-in questions still work.";
      modelButton.disabled = false;
      return;
    }
    const precision = adapter.features.has("shader-f16") ? "q4f16" : "q4f32";
    const {CreateMLCEngine} = await import("https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.80/lib/index.js");
    engine = await CreateMLCEngine(`Qwen2.5-Coder-1.5B-Instruct-${precision}_1-MLC`, {
      initProgressCallback: update => {
        status.textContent = `Loading the browser model… ${Math.round(update.progress * 100)}%`;
      },
    });
    modelButton.textContent = "Browser model loaded";
    status.textContent = "Browser model ready. Enter a question about the store.";
  } catch (error) {
    console.warn("Browser model initialization failed:", error);
    modelButton.disabled = false;
    status.textContent = "The browser model could not load. Check your browser’s GPU support and network connection.";
  }
});

document.querySelector("#csv").addEventListener("click", () => {
  const {columns, values} = current;
  const csv = [columns, ...values].map(row =>
    row.map(value => '"' + String(value ?? "").replaceAll('"', '""') + '"').join(",")
  ).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], {type:"text/csv;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = "retail_results.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

async function start() {
  try {
    const [SQL, bytes, examples] = await Promise.all([
      initSqlJs({locateFile: file => `https://cdn.jsdelivr.net/npm/sql.js@1.13.0/dist/${file}`}),
      getFile("store.db", "arrayBuffer"),
      getFile("questions.json", "json"),
    ]);
    database = new SQL.Database(new Uint8Array(bytes));
    questions = examples;
    database.run("PRAGMA query_only=ON");
    questions.forEach(({question}, index) => exampleSelect.add(new Option(question, index)));
    selector.disabled = runButton.disabled = exampleSelect.disabled = modelButton.disabled = false;
    selector.value = questions[0].question;
    run();
  } catch (error) {
    status.textContent = "The sample database could not load. Check your connection and serve the site over HTTP.";
  }
}
start();
