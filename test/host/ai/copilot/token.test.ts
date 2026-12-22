import assert from "node:assert/strict";
import { test } from "node:test";

import { copilotTokenSchema, encodeCommand, msalRuntimeCandidates } from "#src/host/ai/copilot/token.ts";

test("an encoded command is UTF-16 little endian in base64", () => {
  assert.equal(encodeCommand("a"), "YQA=");
  assert.equal(encodeCommand("ab"), "YQBiAA==");
  assert.equal(encodeCommand("abc"), "YQBiAGMA");
});

test("msalruntime.dll is looked for in Git for Windows, the newer ucrt64 layout first", () => {
  assert.deepEqual(
    msalRuntimeCandidates({
      ProgramFiles: "C:\\Program Files",
      LOCALAPPDATA: "C:\\Users\\a\\AppData\\Local"
    }),
    [
      "C:\\Program Files\\Git\\ucrt64\\bin\\msalruntime.dll",
      "C:\\Program Files\\Git\\mingw64\\bin\\msalruntime.dll",
      "C:\\Users\\a\\AppData\\Local\\Programs\\Git\\ucrt64\\bin\\msalruntime.dll",
      "C:\\Users\\a\\AppData\\Local\\Programs\\Git\\mingw64\\bin\\msalruntime.dll"
    ]
  );
});

test("the variable that names msalruntime.dll wins", () => {
  assert.deepEqual(
    msalRuntimeCandidates({
      MSALRUNTIME_DLL: "D:\\msal.dll",
      ProgramFiles: "C:\\Program Files"
    }),
    ["D:\\msal.dll"]
  );
});

test("a token is what the helper printed, trimmed; blank or spaced output is no token", () => {
  assert.equal(copilotTokenSchema.safeParse("  EwB4A.abc-_=\r\n").data, "EwB4A.abc-_=");
  for (const printed of ["", "  \r\n", "two words"]) {
    assert.equal(copilotTokenSchema.safeParse(printed).success, false);
  }
});
