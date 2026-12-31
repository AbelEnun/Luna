import { test } from "node:test";
import assert from "node:assert/strict";
import * as en from "../../src/locales/en.js";
import * as am from "../../src/locales/am.js";
import * as ti from "../../src/locales/ti.js";
import * as om from "../../src/locales/om.js";

const dict = (m) => m.default || Object.values(m)[0];

test("every English phrase exists in the other languages", () => {
  for (const [name, m] of Object.entries({ am, ti, om })) {
    const missing = Object.keys(dict(en)).filter((k) => !dict(m)[k]);
    assert.deepEqual(missing, [], name);
  }
});
