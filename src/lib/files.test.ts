import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  getLanguageFromPath,
  listFiles,
  getFile,
  upsertFile,
  duplicateFile,
  moveFile,
  deleteAllProjectFiles,
} from "./files";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProjectFile } from "@/types/file";

function createMockSupabase(overrides: Record<string, any> = {}) {
  const queryBuilder: any = {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    upsert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({ data: [], error: null }),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
    maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    ...overrides,
  };

  const client = {
    from: vi.fn(() => queryBuilder),
  } as unknown as SupabaseClient;

  return { client, queryBuilder };
}

describe("files lib", () => {
  describe("getLanguageFromPath", () => {
    it("identifies TypeScript and React languages correctly", () => {
      expect(getLanguageFromPath("src/index.ts")).toBe("typescript");
      expect(getLanguageFromPath("src/App.tsx")).toBe("typescriptreact");
      expect(getLanguageFromPath("index.js")).toBe("javascript");
      expect(getLanguageFromPath("Component.jsx")).toBe("javascriptreact");
    });

    it("identifies web markup, style, and data formats", () => {
      expect(getLanguageFromPath("styles.css")).toBe("css");
      expect(getLanguageFromPath("theme.scss")).toBe("css");
      expect(getLanguageFromPath("index.html")).toBe("html");
      expect(getLanguageFromPath("package.json")).toBe("json");
      expect(getLanguageFromPath("README.md")).toBe("markdown");
      expect(getLanguageFromPath("icon.svg")).toBe("xml");
      expect(getLanguageFromPath("config.yaml")).toBe("yaml");
      expect(getLanguageFromPath("ci.yml")).toBe("yaml");
    });

    it("identifies backend languages and fallbacks to plaintext for unknown", () => {
      expect(getLanguageFromPath("main.py")).toBe("python");
      expect(getLanguageFromPath("Server.java")).toBe("java");
      expect(getLanguageFromPath("main.go")).toBe("go");
      expect(getLanguageFromPath("schema.sql")).toBe("sql");
      expect(getLanguageFromPath(".env")).toBe("plaintext");
      expect(getLanguageFromPath("notes.txt")).toBe("plaintext");
      expect(getLanguageFromPath("unknown.xyz")).toBe("plaintext");
    });
  });

  describe("file operations", () => {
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
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("lists files for a project ordered by path", async () => {
      const mockFiles: ProjectFile[] = [
        {
          id: "f1",
          project_id: "p1",
          path: "src/App.tsx",
          content: "export default () => null;",
          language: "typescriptreact",
          created_at: "2026-09-10T00:00:00Z",
          updated_at: "2026-09-10T00:00:00Z",
        },
      ];

      const { client, queryBuilder } = createMockSupabase();
      queryBuilder.order.mockResolvedValue({ data: mockFiles, error: null });

      const result = await listFiles(client, "p1");
      expect(client.from).toHaveBeenCalledWith("files");
      expect(queryBuilder.select).toHaveBeenCalledWith("*");
      expect(queryBuilder.eq).toHaveBeenCalledWith("project_id", "p1");
      expect(result).toEqual(mockFiles);
    });

    it("falls back to localStorage when listFiles query fails", async () => {
      const localFiles: ProjectFile[] = [
        {
          id: "local-f1",
          project_id: "p1",
          path: "index.html",
          content: "<h1>Offline</h1>",
          language: "html",
          created_at: "2026-09-10T00:00:00Z",
          updated_at: "2026-09-10T00:00:00Z",
        },
      ];
      storage["autogenesis_files_p1"] = JSON.stringify(localFiles);

      const { client, queryBuilder } = createMockSupabase();
      queryBuilder.order.mockResolvedValue({ data: null, error: new Error("DB error") });

      const result = await listFiles(client, "p1");
      expect(result).toEqual(localFiles);
    });

    it("fetches single file by project ID and path", async () => {
      const mockFile: ProjectFile = {
        id: "f1",
        project_id: "p1",
        path: "package.json",
        content: "{}",
        language: "json",
        created_at: "2026-09-10T00:00:00Z",
        updated_at: "2026-09-10T00:00:00Z",
      };

      const { client, queryBuilder } = createMockSupabase();
      queryBuilder.maybeSingle.mockResolvedValue({ data: mockFile, error: null });

      const result = await getFile(client, "p1", "package.json");
      expect(client.from).toHaveBeenCalledWith("files");
      expect(queryBuilder.eq).toHaveBeenCalledWith("project_id", "p1");
      expect(queryBuilder.eq).toHaveBeenCalledWith("path", "package.json");
      expect(result).toEqual(mockFile);
    });

    it("upserts file and auto-detects language from path if omitted", async () => {
      const upserted: ProjectFile = {
        id: "f-upsert",
        project_id: "p1",
        path: "src/style.css",
        content: "body { margin: 0; }",
        language: "css",
        created_at: "2026-09-10T00:00:00Z",
        updated_at: "2026-09-10T00:00:00Z",
      };

      const { client, queryBuilder } = createMockSupabase();
      queryBuilder.upsert.mockReturnValue(queryBuilder);
      queryBuilder.select.mockReturnValue(queryBuilder);
      queryBuilder.single.mockResolvedValue({ data: upserted, error: null });

      const result = await upsertFile(client, "p1", "src/style.css", "body { margin: 0; }");

      expect(client.from).toHaveBeenCalledWith("files");
      expect(queryBuilder.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          project_id: "p1",
          path: "src/style.css",
          language: "css",
        }),
        { onConflict: "project_id,path" }
      );
      expect(result).toEqual(upserted);
    });

    it("duplicates file with (copy) appended before extension", async () => {
      const source: ProjectFile = {
        id: "f-orig",
        project_id: "p1",
        path: "src/button.tsx",
        content: "export const Btn = () => <button />;",
        language: "typescriptreact",
        created_at: "2026-09-10T00:00:00Z",
        updated_at: "2026-09-10T00:00:00Z",
      };

      const copied: ProjectFile = {
        ...source,
        id: "f-copy",
        path: "src/button (copy).tsx",
      };

      const { client, queryBuilder } = createMockSupabase();
      queryBuilder.upsert.mockReturnValue(queryBuilder);
      queryBuilder.select.mockReturnValue(queryBuilder);
      queryBuilder.single.mockResolvedValue({ data: copied, error: null });

      const result = await duplicateFile(client, "p1", source);

      expect(queryBuilder.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          path: "src/button (copy).tsx",
        }),
        expect.any(Object)
      );
      expect(result.path).toBe("src/button (copy).tsx");
    });

    it("moves file and updates path and language", async () => {
      const { client, queryBuilder } = createMockSupabase();
      queryBuilder.eq.mockResolvedValue({ error: null });

      await moveFile(client, "f-id-123", "src/components/Header.tsx");

      expect(client.from).toHaveBeenCalledWith("files");
      expect(queryBuilder.update).toHaveBeenCalledWith({
        path: "src/components/Header.tsx",
        language: "typescriptreact",
      });
      expect(queryBuilder.eq).toHaveBeenCalledWith("id", "f-id-123");
    });

    it("deletes all project files", async () => {
      const { client, queryBuilder } = createMockSupabase();
      queryBuilder.eq.mockResolvedValue({ error: null });

      await deleteAllProjectFiles(client, "p-all");

      expect(client.from).toHaveBeenCalledWith("files");
      expect(queryBuilder.delete).toHaveBeenCalled();
      expect(queryBuilder.eq).toHaveBeenCalledWith("project_id", "p-all");
    });
  });
});
