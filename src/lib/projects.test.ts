import { describe, it, expect, vi } from "vitest";
import {
  createProject,
  getProject,
  listProjects,
  updateProjectStatus,
  renameProject,
  starProject,
  archiveProject,
  softDeleteProject,
  restoreProject,
  updateProjectTags,
  duplicateProject,
  type NewProjectInput,
} from "./projects";
import type { SupabaseClient } from "@supabase/supabase-js";

function createMockSupabase(overrides: Record<string, any> = {}) {
  const queryBuilder: any = {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({ data: [], error: null }),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
    maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    limit: vi.fn().mockResolvedValue({ data: [], error: null }),
    ...overrides,
  };

  const client = {
    from: vi.fn(() => queryBuilder),
  } as unknown as SupabaseClient;

  return { client, queryBuilder };
}

describe("projects lib", () => {
  it("creates a new project with trimmed fields and default status", async () => {
    const mockCreated = {
      id: "proj-123",
      name: "My Next App",
      framework: "nextjs",
      prompt: "Create a SaaS dashboard",
      status: "planning",
    };

    const { client, queryBuilder } = createMockSupabase();
    queryBuilder.insert.mockReturnValue(queryBuilder);
    queryBuilder.select.mockReturnValue(queryBuilder);
    queryBuilder.single.mockResolvedValue({ data: mockCreated, error: null });

    const input: NewProjectInput = {
      name: "  My Next App  ",
      framework: "nextjs",
      prompt: "  Create a SaaS dashboard  ",
    };

    const result = await createProject(client, "user-456", input);

    expect(client.from).toHaveBeenCalledWith("projects");
    expect(queryBuilder.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user-456",
        name: "My Next App",
        framework: "nextjs",
        prompt: "Create a SaaS dashboard",
        status: "planning",
      })
    );
    expect(result).toEqual(mockCreated);
  });

  it("fetches a single project by id", async () => {
    const mockProject = { id: "proj-789", name: "Alpha Project" };
    const { client, queryBuilder } = createMockSupabase();
    queryBuilder.maybeSingle.mockResolvedValue({ data: mockProject, error: null });

    const result = await getProject(client, "proj-789");

    expect(client.from).toHaveBeenCalledWith("projects");
    expect(queryBuilder.select).toHaveBeenCalledWith("*");
    expect(queryBuilder.eq).toHaveBeenCalledWith("id", "proj-789");
    expect(result).toEqual(mockProject);
  });

  it("lists active projects filtering out deleted and archived items by default", async () => {
    const mockList = [{ id: "p1", name: "Active Proj", is_archived: false }];
    const { client, queryBuilder } = createMockSupabase();
    queryBuilder.order.mockResolvedValue({ data: mockList, error: null });

    const result = await listProjects(client);

    expect(client.from).toHaveBeenCalledWith("projects");
    expect(queryBuilder.is).toHaveBeenCalledWith("deleted_at", null);
    expect(queryBuilder.eq).toHaveBeenCalledWith("is_archived", false);
    expect(result).toEqual(mockList);
  });

  it("updates project status", async () => {
    const { client, queryBuilder } = createMockSupabase();
    queryBuilder.eq.mockResolvedValue({ error: null });

    await updateProjectStatus(client, "proj-123", "completed");

    expect(queryBuilder.update).toHaveBeenCalledWith({ status: "completed" });
    expect(queryBuilder.eq).toHaveBeenCalledWith("id", "proj-123");
  });

  it("renames a project and trims whitespace", async () => {
    const { client, queryBuilder } = createMockSupabase();
    queryBuilder.eq.mockResolvedValue({ error: null });

    await renameProject(client, "proj-123", "  New Name  ");

    expect(queryBuilder.update).toHaveBeenCalledWith({ name: "New Name" });
  });

  it("stars and archives a project", async () => {
    const { client, queryBuilder } = createMockSupabase();
    queryBuilder.eq.mockResolvedValue({ error: null });

    await starProject(client, "proj-1", true);
    expect(queryBuilder.update).toHaveBeenCalledWith({ is_starred: true });

    await archiveProject(client, "proj-1", true);
    expect(queryBuilder.update).toHaveBeenCalledWith({ is_archived: true });
  });

  it("soft deletes and restores a project", async () => {
    const { client, queryBuilder } = createMockSupabase();
    queryBuilder.eq.mockResolvedValue({ error: null });

    await softDeleteProject(client, "proj-1");
    expect(queryBuilder.update).toHaveBeenCalledWith(
      expect.objectContaining({ deleted_at: expect.any(String) })
    );

    await restoreProject(client, "proj-1");
    expect(queryBuilder.update).toHaveBeenCalledWith({ deleted_at: null });
  });

  it("updates project tags", async () => {
    const { client, queryBuilder } = createMockSupabase();
    queryBuilder.eq.mockResolvedValue({ error: null });

    await updateProjectTags(client, "proj-1", ["ai", "react"]);
    expect(queryBuilder.update).toHaveBeenCalledWith({ tags: ["ai", "react"] });
  });

  it("duplicates an existing project and its files", async () => {
    const sourceProject = {
      id: "src-1",
      name: "Portfolio",
      framework: "nextjs",
      prompt: "Build portfolio",
      description: "My portfolio",
      status: "completed",
    };

    const newProject = {
      id: "copy-1",
      name: "Portfolio (Copy)",
      framework: "nextjs",
      status: "completed",
    };

    const sourceFiles = [
      { path: "index.html", content: "<h1>Hello</h1>", language: "html" },
    ];

    const { client, queryBuilder } = createMockSupabase();

    // Mock getProject returning source
    queryBuilder.maybeSingle.mockResolvedValue({ data: sourceProject, error: null });
    // Mock insert returning new project
    queryBuilder.single.mockResolvedValue({ data: newProject, error: null });
    // Mock files query
    queryBuilder.eq.mockImplementation((field: string) => {
      if (field === "project_id") {
        return Promise.resolve({ data: sourceFiles, error: null });
      }
      return queryBuilder;
    });

    const result = await duplicateProject(client, "user-999", "src-1");

    expect(result).toEqual(newProject);
    expect(queryBuilder.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Portfolio (Copy)",
        user_id: "user-999",
      })
    );
  });
});
