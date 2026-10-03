import { describe, it, expect } from "vitest";
import { TransactionalGenerationWorkspace } from "./transactionalWorkspace";

describe("Transactional Generation Workspace & Quality Gate", () => {
  const context = {
    projectId: "proj-order-1",
    generationId: "gen-tx-001",
    userId: "user-1",
    prompt: "Build an interactive restaurant food ordering application with menu and cart",
  };

  it("stages files and successfully promotes when all quality gates pass", () => {
    const ws = new TransactionalGenerationWorkspace(context);
    ws.stageFiles([
      { path: "index.html", content: "<!DOCTYPE html><html><body><h1>Restaurant Menu</h1><div id='cart'></div></body></html>" },
      { path: "style.css", content: "body { font-family: sans-serif; }" },
      { path: "script.js", content: "function orderFood(dish) { console.log(dish); }" },
    ]);

    const result = ws.verifyAndPromote();
    expect(result.passed).toBe(true);
    expect(result.promotedFiles).toHaveLength(3);
    expect(result.provenance.projectId).toBe(context.projectId);
    expect(result.provenance.generationId).toBe(context.generationId);
  });

  it("discards files and rejects promotion if empty", () => {
    const ws = new TransactionalGenerationWorkspace(context);
    const result = ws.verifyAndPromote();
    expect(result.passed).toBe(false);
    expect(result.stageFailed).toBe("contract");
  });

  it("discards files and rejects promotion on path traversal", () => {
    const ws = new TransactionalGenerationWorkspace(context);
    ws.stageFiles([
      { path: "../malicious.js", content: "alert('pwned')" },
    ]);

    const result = ws.verifyAndPromote();
    expect(result.passed).toBe(false);
    expect(result.stageFailed).toBe("contract");
  });

  it("discards files and rejects promotion on technology mismatch (Python requested but only HTML given)", () => {
    const pyContext = {
      ...context,
      prompt: "Build a Python FastAPI microservice for orders",
    };
    const ws = new TransactionalGenerationWorkspace(pyContext);
    ws.stageFiles([
      { path: "index.html", content: "<h1>HTML only</h1>" },
    ]);

    const result = ws.verifyAndPromote();
    expect(result.passed).toBe(false);
    expect(result.error).toContain("Python");
  });
});
