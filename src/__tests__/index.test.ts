import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

import { getInput, setFailed } from "@actions/core";
import { getOctokit } from "@actions/github";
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

jest.mock("@actions/github", () => ({
  context: {
    repo: { owner: "owner", repo: "repo" },
  },
  getOctokit: jest.fn(),
}));

describe("run", () => {
  let mockOctokit: any;

  beforeEach(() => {
    mockOctokit = {
      rest: {
        repos: { get: jest.fn() as any },
        actions: {
          listRepoVariables: jest.fn() as any,
          listEnvironmentVariables: jest.fn() as any,
          listOrgVariables: jest.fn() as any,
        },
      },
    };

    jest.clearAllMocks();
    (getOctokit as jest.Mock).mockReturnValue(mockOctokit);
    mockOctokit.rest.repos.get.mockResolvedValue({ data: { id: 123 } });
    mockOctokit.rest.actions.listRepoVariables.mockResolvedValue({
      data: { variables: [] },
    });
    (readdirSync as jest.Mock).mockReturnValue(["file.txt"]);
    (statSync as jest.Mock).mockReturnValue({ isDirectory: () => false });
  });

  afterEach(() => {
    delete process.env.VAR1;
    delete process.env.VAR2;
  });

  function setInputs(inputs: string[]) {
    (getInput as jest.Mock).mockImplementation(() => inputs.shift() ?? "");
  }

  it("replaces tokens with environment variables", async () => {
    process.env.VAR1 = "value1";
    process.env.VAR2 = "value2";
    setInputs([
      "token",
      "",
      "",
      "path/to/files",
      "file.txt",
      "#{",
      "}",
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

  it("replaces tokens with repository variables", async () => {
    setInputs([
      "token",
      "",
      "",
      "path/to/files",
      "file.txt",
      "#{",
      "}",
    ]);
    mockOctokit.rest.actions.listRepoVariables.mockResolvedValue({
      data: {
        variables: [
          { name: "ADD_VAR1", value: "add_value1" },
          { name: "ADD_VAR2", value: "add_value2" },
        ],
      },
    });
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
});
