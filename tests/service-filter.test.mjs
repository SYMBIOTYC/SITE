import test from "node:test";
import assert from "node:assert/strict";
import { filterServices } from "../assets/app.mjs";

const services = [
  { title: "Cloud Compute", description: "On-demand compute workloads", category: "compute" },
  { title: "Cloud VPS", description: "Virtual private servers", category: "compute" },
  { title: "Linux Runners", description: "CI and browser automation", category: "developer" },
  { title: "Worker Registry", description: "Coordinate available workers", category: "automation" },
];

test("search matches names and descriptions without case sensitivity", () => {
  assert.deepEqual(filterServices(services, "VIRTUAL").map(x => x.title), ["Cloud VPS"]);
});
test("category filter returns only matching services", () => {
  assert.deepEqual(filterServices(services, "", "compute").map(x => x.title), ["Cloud Compute", "Cloud VPS"]);
});
test("search and category filters combine", () => {
  assert.deepEqual(filterServices(services, "browser", "developer").map(x => x.title), ["Linux Runners"]);
});
test("all services are returned for an empty search", () => {
  assert.equal(filterServices(services).length, services.length);
});
test("an unmatched search returns no services", () => {
  assert.equal(filterServices(services, "not-a-service").length, 0);
});
