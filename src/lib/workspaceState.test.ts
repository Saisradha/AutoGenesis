import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import {
  getDefaultState,
  saveWorkspaceState,
  loadWorkspaceState,
  clearWorkspaceState,
  createDebouncedSaver,
} from "./workspaceState";

describe("workspaceState", () => {
  let storage: Record<string, string> = {};

  beforeEach(() => {
    storage = {};
    const mockStorage = {
      getItem: vi.fn((key: string) => storage[key] ?? null),
      setItem: vi.fn((key: string, value: string) => {
        storage[key] = value;
      }),
      removeItem: vi.fn((key: string) => {
        delete storage[key];
      }),
      clear: vi.fn(() => {
        storage = {};
      }),
    };
    vi.stubGlobal("localStorage", mockStorage);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("returns the standard default workspace state", () => {
    const defaults = getDefaultState();
    expect(defaults.sidebarWidth).toBe(260);
    expect(defaults.rightPanelWidth).toBe(380);
    expect(defaults.terminalHeight).toBe(220);
    expect(defaults.isSidebarOpen).toBe(true);
    expect(defaults.isTerminalOpen).toBe(true);
    expect(defaults.editorTheme).toBe("autogenesis-dark");
    expect(defaults.openFilePaths).toEqual([]);
    expect(defaults.activeFilePath).toBeNull();
    expect(defaults.savedAt).toBeGreaterThan(0);
  });

  it("saves and loads workspace state for a project", () => {
    const projectId = "proj-alpha";
    saveWorkspaceState(projectId, {
      openFilePaths: ["src/index.ts", "package.json"],
      activeFilePath: "src/index.ts",
      sidebarWidth: 320,
    });

    const loaded = loadWorkspaceState(projectId);
    expect(loaded).not.toBeNull();
    expect(loaded?.openFilePaths).toEqual(["src/index.ts", "package.json"]);
    expect(loaded?.activeFilePath).toBe("src/index.ts");
    expect(loaded?.sidebarWidth).toBe(320);
    // Preserves defaults for unspecified fields
    expect(loaded?.editorTheme).toBe("autogenesis-dark");
    expect(loaded?.isTerminalOpen).toBe(true);
  });

  it("returns null when loading non-existent state", () => {
    const loaded = loadWorkspaceState("non-existent-id");
    expect(loaded).toBeNull();
  });

  it("clears workspace state for a specific project", () => {
    const projectId = "proj-to-clear";
    saveWorkspaceState(projectId, { sidebarWidth: 400 });
    expect(loadWorkspaceState(projectId)).not.toBeNull();

    clearWorkspaceState(projectId);
    expect(loadWorkspaceState(projectId)).toBeNull();
  });

  it("gracefully handles localStorage failures without throwing", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("QuotaExceededError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {
        throw new Error("SecurityError");
      },
    });

    expect(() => {
      saveWorkspaceState("proj-err", { sidebarWidth: 300 });
    }).not.toThrow();

    expect(() => {
      const state = loadWorkspaceState("proj-err");
      expect(state).toBeNull();
    }).not.toThrow();

    expect(() => {
      clearWorkspaceState("proj-err");
    }).not.toThrow();
  });

  it("batches rapid state changes via createDebouncedSaver", () => {
    const projectId = "proj-debounced";
    const debouncedSave = createDebouncedSaver(projectId, 300);

    debouncedSave({ sidebarWidth: 280 });
    debouncedSave({ rightPanelWidth: 420 });
    debouncedSave({ activeFilePath: "README.md" });

    // State shouldn't be saved immediately before delay
    expect(loadWorkspaceState(projectId)).toBeNull();

    // Fast-forward timers past 300ms
    vi.advanceTimersByTime(350);

    const saved = loadWorkspaceState(projectId);
    expect(saved).not.toBeNull();
    expect(saved?.sidebarWidth).toBe(280);
    expect(saved?.rightPanelWidth).toBe(420);
    expect(saved?.activeFilePath).toBe("README.md");
  });
});
