// Non-functional test: response time and error rate of the deployed system.
// Read-only: 60 requests in 1 minute (website home page + trip list + active trips).
import http from "k6/http";
import { check } from "k6";
import exec from "k6/execution";

export const options = {
  scenarios: {
    performance: { executor: "constant-arrival-rate", rate: 1, timeUnit: "1s", duration: "60s", preAllocatedVUs: 5 },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],    // less than 1% errors
    http_req_duration: ["p(95)<3000"], // 95% of requests faster than 3 seconds
    checks: ["rate>0.99"],
  },
};

const SITE = (__ENV.SITE_URL || "").replace(/\/$/, "");
const SB = `${__ENV.SUPABASE_URL}/rest/v1`;
const HEADERS = { headers: { apikey: __ENV.SUPABASE_ANON_KEY }, timeout: "10s" };

export function setup() {
  if (!SITE || !__ENV.SUPABASE_URL || !__ENV.SUPABASE_ANON_KEY) {
    throw new Error("Missing SITE_URL, SUPABASE_URL or SUPABASE_ANON_KEY");
  }
}

export default function () {
  const n = exec.scenario.iterationInTest % 3;
  let res;
  if (n === 0) {
    res = http.get(SITE, { timeout: "10s", tags: { operation: "home_page" } });
  } else if (n === 1) {
    res = http.get(`${SB}/schedules?select=*&order=departure_date.asc,departure_time.asc`, { ...HEADERS, tags: { operation: "list_trips" } });
  } else {
    res = http.get(`${SB}/schedules?select=*&status=eq.ACTIVE&order=departure_datetime.asc`, { ...HEADERS, tags: { operation: "active_trips" } });
  }
  check(res, { "status is 200": (r) => r.status === 200 });
}

export function handleSummary(data) {
  const m = data.metrics;
  const ms = (v) => `${Math.round(v)} ms`;
  const ok = (name) => Object.values(m[name].thresholds || {}).every((t) => t.ok) ? "Pass" : "Fail";
  const md = [
    "### Non-functional test (k6 performance)",
    "",
    "| Measure | Value | Target | Result |",
    "|---|---|---|---|",
    `| Requests | ${m.http_reqs.values.count} | - | - |`,
    `| Error rate | ${(m.http_req_failed.values.rate * 100).toFixed(2)}% | < 1% | ${ok("http_req_failed")} |`,
    `| Response time p95 | ${ms(m.http_req_duration.values["p(95)"])} | < 3000 ms | ${ok("http_req_duration")} |`,
    `| Response time average | ${ms(m.http_req_duration.values.avg)} | - | - |`,
    `| Successful checks | ${(m.checks.values.rate * 100).toFixed(2)}% | > 99% | ${ok("checks")} |`,
    "",
  ].join("\n");
  return { stdout: md + "\n", "k6-summary.md": md, "k6-summary.json": JSON.stringify(data, null, 2) };
}
