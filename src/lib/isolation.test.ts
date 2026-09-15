import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { listFiles, batchUpsertFiles, upsertFile, getFile } from "./files";
import { listChats, addChat, clearChats } from "./chats";
import { generateAutonomousFallback, deriveProjectIdentity } from "./autonomousFallback";

describe("Cross-User and Cross-Project Isolation", () => {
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

  // Offline mock client triggering local storage fallback
  const mockOfflineSupabase = {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          order: vi.fn().mockRejectedValue(new Error("Offline DB")),
          maybeSingle: vi.fn().mockRejectedValue(new Error("Offline DB")),
        })),
      })),
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn().mockRejectedValue(new Error("Offline DB")),
        })),
      })),
      upsert: vi.fn(() => ({
        select: vi.fn().mockRejectedValue(new Error("Offline DB")),
      })),
      delete: vi.fn(() => ({
        eq: vi.fn().mockRejectedValue(new Error("Offline DB")),
      })),
    })),
  } as any;

  describe("File Storage Isolation", () => {
    it("isolates workspace files between User A and User B for the same project ID", async () => {
      const projectId = "shared-proj-123";
      const userA = "user-alpha-111";
      const userB = "user-beta-222";

      // User A creates files
      await batchUpsertFiles(
        mockOfflineSupabase,
        projectId,
        [
          { path: "index.html", content: "<h1>User A App</h1>" },
          { path: "src/app.ts", content: "console.log('Alpha');" },
        ],
        userA
      );

      // User B creates files for their own workspace on same machine/browser
      await batchUpsertFiles(
        mockOfflineSupabase,
        projectId,
        [
          { path: "index.html", content: "<h1>User B App</h1>" },
          { path: "src/main.py", content: "print('Beta')" },
        ],
        userB
      );

      // Verify User A files
      const userAFiles = await listFiles(mockOfflineSupabase, projectId, userA);
      expect(userAFiles).toHaveLength(2);
      expect(userAFiles.find((f) => f.path === "index.html")?.content).toBe("<h1>User A App</h1>");
      expect(userAFiles.find((f) => f.path === "src/app.ts")).toBeDefined();
      expect(userAFiles.find((f) => f.path === "src/main.py")).toBeUndefined();

      // Verify User B files
      const userBFiles = await listFiles(mockOfflineSupabase, projectId, userB);
      expect(userBFiles).toHaveLength(2);
      expect(userBFiles.find((f) => f.path === "index.html")?.content).toBe("<h1>User B App</h1>");
      expect(userBFiles.find((f) => f.path === "src/main.py")).toBeDefined();
      expect(userBFiles.find((f) => f.path === "src/app.ts")).toBeUndefined();
    });

    it("isolates single file upsert and getFile queries by user ID", async () => {
      const projectId = "isolated-proj-456";
      const userA = "user-alice";
      const userB = "user-bob";

      await upsertFile(mockOfflineSupabase, projectId, "config.json", '{"theme":"dark"}', "json", userA);
      await upsertFile(mockOfflineSupabase, projectId, "config.json", '{"theme":"light"}', "json", userB);

      const fileA = await getFile(mockOfflineSupabase, projectId, "config.json", userA);
      const fileB = await getFile(mockOfflineSupabase, projectId, "config.json", userB);

      expect(fileA?.content).toBe('{"theme":"dark"}');
      expect(fileB?.content).toBe('{"theme":"light"}');
    });
  });

  describe("Chat History Isolation", () => {
    it("prevents chat messages from leaking between users", async () => {
      const projectId = "proj-chat-789";
      const userA = "user-carol";
      const userB = "user-dave";

      await addChat(mockOfflineSupabase, projectId, "user", "Hello from Carol", userA);
      await addChat(mockOfflineSupabase, projectId, "assistant", "Welcome Carol!", userA);

      await addChat(mockOfflineSupabase, projectId, "user", "Hello from Dave", userB);

      const chatsA = await listChats(mockOfflineSupabase, projectId, userA);
      const chatsB = await listChats(mockOfflineSupabase, projectId, userB);

      expect(chatsA).toHaveLength(2);
      expect(chatsA[0].content).toBe("Hello from Carol");
      expect(chatsA[1].content).toBe("Welcome Carol!");

      expect(chatsB).toHaveLength(1);
      expect(chatsB[0].content).toBe("Hello from Dave");

      // Clearing User A's chat should not affect User B
      await clearChats(mockOfflineSupabase, projectId, userA);
      const chatsAAfter = await listChats(mockOfflineSupabase, projectId, userA);
      const chatsBAfter = await listChats(mockOfflineSupabase, projectId, userB);

      expect(chatsAAfter).toHaveLength(0);
      expect(chatsBAfter).toHaveLength(1);
      expect(chatsBAfter[0].content).toBe("Hello from Dave");
    });
  });

  describe("Dynamic Prompt Synthesis Diversity", () => {
    it("generates distinct, domain-tailored projects for different user prompts", () => {
      const ecommerceProject = generateAutonomousFallback("Build a minimalist e-commerce store with shopping cart for sneakers");
      const cryptoProject = generateAutonomousFallback("Create a crypto DeFi portfolio tracker with wallet balance");
      const saasProject = generateAutonomousFallback("Build a SaaS telemetry metrics analytics dashboard");
      const taskProject = generateAutonomousFallback("Create a Kanban task management board for sprint planning");
      const fitnessProject = generateAutonomousFallback("Design a daily workout routine and fitness tracker");
      const customProject = generateAutonomousFallback("Create an interactive solar system orbital simulator");

      // Verify each prompt receives a unique, domain-appropriate project name
      expect(ecommerceProject.projectName).toBe("Aura-Commerce-Studio");
      expect(cryptoProject.projectName).toBe("BlockVault-Finance-Terminal");
      expect(saasProject.projectName).toBe("PulseAnalytics-Platform");
      expect(taskProject.projectName).toBe("FlowTask-Workspace");
      expect(fitnessProject.projectName).toBe("FitPulse-Performance-Studio");
      expect(customProject.projectName).not.toBe("WonderPlay-Game-Land");
      expect(customProject.projectName).not.toBe("AutoGenesis-App");
      expect(customProject.projectName).toContain("Solar");

      // Verify unique descriptions
      const descriptions = [
        ecommerceProject.description,
        cryptoProject.description,
        saasProject.description,
        taskProject.description,
        fitnessProject.description,
        customProject.description,
      ];
      const uniqueDescriptions = new Set(descriptions);
      expect(uniqueDescriptions.size).toBe(descriptions.length);

      // Verify all generated projects have functional files
      [ecommerceProject, cryptoProject, saasProject, taskProject, fitnessProject, customProject].forEach((proj) => {
        expect(proj.files.length).toBeGreaterThanOrEqual(3);
        const html = proj.files.find((f) => f.path === "index.html");
        const css = proj.files.find((f) => f.path === "style.css");
        const js = proj.files.find((f) => f.path === "script.js");

        expect(html).toBeDefined();
        expect(css).toBeDefined();
        expect(js).toBeDefined();

        // Verify HTML is tailored
        expect(html?.content).toContain(proj.projectName);
        // Verify JS contains functional reactive logic (not a static dummy console.log)
        expect(js?.content).toContain("loadItems");
        expect(js?.content).toContain("renderItems");
      });
    });

    it("preserves specialized WonderPlay engine when prompt explicitly requests kids/daughter game", () => {
      const kidsProject = generateAutonomousFallback("make a simple game for my daughter when she is bored");
      expect(kidsProject.projectName).toBe("WonderPlay-Game-Land");
      expect(kidsProject.files.find((f) => f.path === "index.html")?.content).toContain("Balloon Pop");
    });

    it("preserves romantic experience when prompt requests romantic/miss you experience", () => {
      const romanticProject = generateAutonomousFallback("create a romantic website for my girlfriend because I miss you");
      expect(romanticProject.projectName).toBe("Forever-Miss-You");
      expect(romanticProject.files.find((f) => f.path === "index.html")?.content).toContain("Love Letter");
    });
  });

  describe("Project Identity Derivation", () => {
    it("correctly derives appropriate colors and badges across domains", () => {
      const storeIdentity = deriveProjectIdentity("e-commerce fashion boutique");
      expect(storeIdentity.accentColor).toBe("#f59e0b");
      expect(storeIdentity.domain).toContain("E-Commerce");

      const saasIdentity = deriveProjectIdentity("saas user analytics");
      expect(saasIdentity.accentColor).toBe("#6366f1");
      expect(saasIdentity.domain).toContain("SaaS");

      const cryptoIdentity = deriveProjectIdentity("crypto yield staking");
      expect(cryptoIdentity.accentColor).toBe("#10b981");
      expect(cryptoIdentity.domain).toContain("FinTech");
    });
  });
});
