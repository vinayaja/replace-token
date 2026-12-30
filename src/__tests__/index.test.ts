import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

import { getInput, setFailed } from "@actions/core";
import { readFileSync, readdirSync, statSync, writeFileSync } from "fs";
import { run } from "../index";

jest.mock("@actions/core", () => ({
  getInput: jest.fn(),
  setFailed: jest.fn(),
}));

jest.mock("fs", () => ({
  readFileSync: jest.fn(),
  readdirSync: jest.fn(),
  statSync: jest.fn(),
  writeFileSync: jest.fn(),
}));

describe("run", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (readdirSync as jest.Mock).mockReturnValue(["file.txt"]);
    (statSync as jest.Mock).mockReturnValue({ isDirectory: () => false });
  });

  afterEach(() => {
    delete process.env.VAR1;
    delete process.env.VAR2;
    delete process.env.VARS_JSON;
  });

  function setInputs(inputs: string[]) {
    (getInput as jest.Mock).mockImplementation(() => inputs.shift() ?? "");
  }

  it("replaces tokens with environment variables", async () => {
    process.env.VAR1 = "value1";
    process.env.VAR2 = "value2";
    setInputs([
      "path/to/files",
      "file.txt",
      "#{",
      "}",
      "true",
    ]);
    (readFileSync as jest.Mock).mockReturnValue(
      "This is #{VAR1} and #{VAR2}.",
    );

    await run();

    expect(readFileSync).toHaveBeenCalledWith("path/to/files/file.txt", "utf-8");
    expect(writeFileSync).toHaveBeenCalledWith(
      "path/to/files/file.txt",
      "This is value1 and value2.",
    );
    expect(setFailed).not.toHaveBeenCalled();
  });

  it("replaces tokens with variables from VARS_JSON", async () => {
    process.env.VARS_JSON = JSON.stringify({
      ADD_VAR1: "add_value1",
      ADD_VAR2: "add_value2",
    });
    setInputs([
      "path/to/files",
      "file.txt",
      "#{",
      "}",
      "true",
    ]);
    (readFileSync as jest.Mock).mockReturnValue(
      "This is #{ADD_VAR1} and #{ADD_VAR2}.",
    );

    await run();

    expect(writeFileSync).toHaveBeenCalledWith(
      "path/to/files/file.txt",
      "This is add_value1 and add_value2.",
    );
    expect(setFailed).not.toHaveBeenCalled();
  });

  it("matches tokens case-insensitively when casesensitive is false", async () => {
    process.env.VARS_JSON = JSON.stringify({
      APP_NAME: "replacement",
    });
    setInputs([
      "path/to/files",
      "file.txt",
      "#{",
      "}#",
      "false",
    ]);
    (readFileSync as jest.Mock).mockReturnValue("This is #{app_name}#.");

    await run();

    expect(writeFileSync).toHaveBeenCalledWith(
      "path/to/files/file.txt",
      "This is replacement.",
    );
  });
});
