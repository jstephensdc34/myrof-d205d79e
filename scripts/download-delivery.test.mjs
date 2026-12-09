import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import AdmZip from "adm-zip";
import { tmpdir } from "node:os";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("seller packaging never exposes ZIP downloads in the app", () => {
  for (const script of ["build-handoff-zip.mjs", "build-source-zip.mjs"]) {
    execFileSync(process.execPath, [resolve(root, "scripts", script)], { cwd: root });
  }
  assert.deepEqual(readdirSync(resolve(root, "public")).filter(name => name.endsWith(".zip")), []);
});

test("buyer Welcome Kit still includes all three delivery files", () => {
  const zip = new AdmZip(resolve(tmpdir(), "myrof-handoff", "chiropractic-patient-report-generator-welcome-kit.zip"));
  assert.deepEqual(zip.getEntries().map(entry => entry.entryName).sort(), ["BUYER_SETUP.md", "LICENSE", "setup.sql"]);
  assert.equal(existsSync(resolve(root, "setup.sql")), true);
});

test("public installer matches the buyer installer and upgrades existing databases", () => {
  const setup = readFileSync(resolve(root, "setup.sql"), "utf8");
  const publicSetup = readFileSync(resolve(root, "public/setup.sql"), "utf8");

  assert.equal(publicSetup, setup);
  assert.match(setup, /ALTER TABLE public\.report_settings ADD COLUMN IF NOT EXISTS user_id uuid;/);
  assert.match(setup, /ADD COLUMN IF NOT EXISTS treatment_schedule jsonb NOT NULL DEFAULT '\{\}'::jsonb/);
  assert.match(setup, /ADD COLUMN IF NOT EXISTS exercise_info_link text NOT NULL DEFAULT ''/);
});