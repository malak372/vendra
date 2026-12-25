export function reportCsv(metrics, values, ordersAsOf) {
  return [
    "Metric,Count,Currency,Amount,Scope,Order count as of (UTC)",
    ...metrics.map(({ key, label, count }) =>
      `${label},${count},,,Platform,${key === "orders" && Number.isFinite(Date.parse(ordersAsOf)) ? new Date(ordersAsOf).toISOString() : ""}`),
    ...(values?.rows ?? []).map(({ currency, amount, eligible }) =>
      `Eligible order value,${eligible},${currency},${amount},Up to ${values.size} highest order IDs (paid/fulfilled/shipped/delivered),`),
  ].join("\r\n") + "\r\n";
}
