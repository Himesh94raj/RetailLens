"use strict";
const selector = document.querySelector("#question");
const form = document.querySelector("#query-form");
const status = document.querySelector("#status");
const results = document.querySelector("#results");
const chart = document.querySelector("#chart");
const number = new Intl.NumberFormat("en-IN");
let database, questions, current;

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

function run() {
  try {
    const {sql} = questions[Number(selector.value)];
    current = database.exec(sql)[0];
    renderTable(current.columns, current.values);
    renderChart(current.values);
    document.querySelector("#sql").textContent = sql;
    status.textContent = `${current.values.length} rows returned.`;
    results.hidden = false;
  } catch (error) {
    results.hidden = true;
    status.textContent = error.message;
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  run();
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
    questions.forEach(({question}, index) => selector.add(new Option(question, index)));
    selector.disabled = document.querySelector("#run").disabled = false;
    run();
  } catch (error) {
    status.textContent = "The sample database could not load. Check your connection and serve the site over HTTP.";
  }
}
start();
