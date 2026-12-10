"use strict";

const months = ["january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december"];
const normalize = text => text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").trim().replace(/\s+/g, " ");

function builtInQuery(question, examples) {
  const text = normalize(question);
  const example = examples.find(item => normalize(item.question) === text);
  if (example) return example.sql;

  // Filters beyond the store terms handled here go to the browser model.
  const tokens = new Set(("what was is the are were how many much did we our total all show me list " +
    "give get find for in on by of per each and with revenue revenues sales earned income monthly month " +
    "top best selling most popular products product items status orders order completed pending cancelled " +
    "canceled customers customer city cities payment payments method methods category categories average " +
    "value aov number count placed 2026").split(" "));
  const words = text.split(" ");
  if (words.some(word => !tokens.has(word) && !months.includes(word) && !/^\d{1,2}$/.test(word))) return null;
  const has = pattern => pattern.test(text);
  const matchedMonths = months.filter(month => words.includes(month));
  if (matchedMonths.length > 1) return null;
  const month = matchedMonths.length ? String(months.indexOf(matchedMonths[0]) + 1).padStart(2, "0") : null;
  const dateFilter = month ? ` AND substr(o.ordered_on, 1, 7) = '2026-${month}'` : "";
  const limit = Math.min(25, Math.max(1, Number(text.match(/\b(?:top|best) (\d{1,2})\b/)?.[1] ?? 5)));
  const revenue = has(/\b(revenue|revenues|sales|earned|income)\b/);
  const orderStatus = text.match(/\b(completed|pending|cancelled|canceled)\b/g) ?? [];
  if (orderStatus.length > 1) return null;
  const status = orderStatus[0]?.replace(/^canceled$/, "cancelled");
  const statusFilter = status ? ` AND o.status = '${status}'` : "";
  if (status && status !== "completed" && (revenue || has(/\b(payments?|average|aov)\b/))) return null;

  if (has(/\b(payments?|methods?)\b/)) {
    if (has(/\b(products?|categor(?:y|ies)|city|cities|customers?|average|aov)\b/)) return null;
    return `SELECT p.method, COUNT(*) AS payments, SUM(p.amount_inr) AS revenue_inr
      FROM payments p JOIN orders o ON o.id = p.order_id WHERE 1=1${dateFilter}
      GROUP BY p.method ORDER BY payments DESC, p.method`;
  }
  if (has(/\b(average|aov)\b/) && has(/\b(orders?|aov)\b/)) {
    if (has(/\b(products?|categor(?:y|ies)|city|cities|customers?)\b/)) return null;
    return `SELECT ROUND(AVG(p.amount_inr), 2) AS average_order_value_inr
      FROM payments p JOIN orders o ON o.id = p.order_id WHERE 1=1${dateFilter}`;
  }
  if (has(/\b(products?|items?|categor(?:y|ies))\b/) && (revenue || has(/\b(top|best|popular)\b/))) {
    if (has(/\b(city|cities|customers?|monthly|per month|by month)\b/)) return null;
    const category = has(/\b(categor(?:y|ies))\b/);
    const grouping = category ? "c" : "p";
    const joins = category ? "JOIN categories c ON c.id = p.category_id" : "";
    const metric = revenue ? "SUM(i.quantity*i.unit_price_inr) AS revenue_inr" : "SUM(i.quantity) AS units_sold";
    const metricName = revenue ? "revenue_inr" : "units_sold";
    return `SELECT ${grouping}.name AS ${category ? "category" : "product"}, ${metric}
      FROM order_items i JOIN products p ON p.id = i.product_id
      JOIN orders o ON o.id = i.order_id ${joins} WHERE o.status = 'completed'${dateFilter}
      GROUP BY ${grouping}.id ORDER BY ${metricName} DESC, ${grouping}.name LIMIT ${category ? 25 : limit}`;
  }
  if (revenue) {
    if (has(/\b(customers?|status|average|aov)\b/)) return null;
    const base = `FROM payments p JOIN orders o ON o.id = p.order_id`;
    if (has(/\b(city|cities)\b/)) return `SELECT c.city, SUM(p.amount_inr) AS revenue_inr
      ${base} JOIN customers c ON c.id = o.customer_id WHERE 1=1${dateFilter}
      GROUP BY c.city ORDER BY revenue_inr DESC, c.city`;
    if (has(/\b(monthly|per month|by month)\b/)) return `SELECT substr(o.ordered_on,1,7) AS month,
      SUM(p.amount_inr) AS revenue_inr ${base} WHERE 1=1${dateFilter} GROUP BY month ORDER BY month`;
    return `SELECT COALESCE(SUM(p.amount_inr), 0) AS revenue_inr ${base} WHERE 1=1${dateFilter}`;
  }
  if (has(/\bcustomers?\b/) && !has(/\borders?\b/) && !month) {
    return has(/\b(city|cities)\b/) ? examples[3].sql : "SELECT COUNT(*) AS customers FROM customers";
  }
  if (has(/\borders?\b/) && !has(/\b(customers?|city|cities|products?|categor(?:y|ies))\b/)) {
    if (has(/\bstatus\b/)) return `SELECT o.status, COUNT(*) AS orders FROM orders o
      WHERE 1=1${dateFilter}${statusFilter} GROUP BY o.status ORDER BY orders DESC`;
    if (has(/\b(monthly|per month|by month)\b/)) return `SELECT substr(o.ordered_on,1,7) AS month,
      COUNT(*) AS orders FROM orders o WHERE 1=1${dateFilter}${statusFilter} GROUP BY month ORDER BY month`;
    return `SELECT COUNT(*) AS orders FROM orders o WHERE 1=1${dateFilter}${statusFilter}`;
  }
  return null;
}
