import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
const d = new PGlite();
await d.exec(
  "create role authenticated;create role anon;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;grant usage on schema auth to authenticated;insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002')",
);
await d.exec(fs.readFileSync("schema.sql", "utf8"));
await d.exec(
  "set role authenticated;set test.uid='00000000-0000-0000-0000-000000000001';insert into public.workspaces(data) values('{}')",
);
for (let i = 0; i < 41; i++)
  assert.equal(
    (await d.query("select public.take_credit() as ok")).rows[0].ok,
    i < 40,
  );
await d.exec("set test.uid='00000000-0000-0000-0000-000000000002'");
assert.equal((await d.query("select * from public.workspaces")).rows.length, 0);
assert.equal(
  (await d.query("select public.take_credit() as ok")).rows[0].ok,
  true,
);
console.log("SQL quota and RLS passed");
