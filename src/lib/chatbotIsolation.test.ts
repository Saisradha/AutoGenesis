import { describe, it, expect } from "vitest";
import {
  classifyChatbotIntent,
  applyContextAwareEdit,
  validateModificationRelevance,
  computeFileHash,
} from "./chatbotIsolation";

describe("Chatbot Context Isolation & Targeted Code Modification", () => {
  const sampleCarShowcaseFiles = [
    {
      path: "index.html",
      content: `<!DOCTYPE html><html><head><title>Apex Motors</title></head><body><header>Apex Motors</header><main><div class="grid">Car Cards</div></main></body></html>`,
    },
    {
      path: "style.css",
      content: `:root { --color-primary: #e11d48; } body { background: #09090b; }`,
    },
    {
      path: "script.js",
      content: `console.log("Apex Motors loaded");`,
    },
  ];

  describe("Intent Classification", () => {
    it("classifies 'add a contact section' as targeted_edit, NOT rebuild", () => {
      const intent = classifyChatbotIntent("add a contact section to the page", sampleCarShowcaseFiles);
      expect(intent).toBe("targeted_edit");
    });

    it("classifies 'create a dark mode toggle button' as targeted_edit, NOT rebuild", () => {
      const intent = classifyChatbotIntent("create a dark mode toggle button", sampleCarShowcaseFiles);
      expect(intent).toBe("targeted_edit");
    });

    it("classifies questions as explain without modifying files", () => {
      const intent = classifyChatbotIntent("how does the vehicle filtering work?", sampleCarShowcaseFiles);
      expect(intent).toBe("explain");
    });

    it("classifies bug fix requests", () => {
      const intent = classifyChatbotIntent("fix the typo in the car title", sampleCarShowcaseFiles);
      expect(intent).toBe("bug_fix");
    });

    it("only classifies as rebuild when explicitly requested", () => {
      const intent = classifyChatbotIntent("rebuild from scratch please", sampleCarShowcaseFiles);
      expect(intent).toBe("rebuild");
    });
  });

  describe("Targeted Editing Without Contamination", () => {
    it("modifies style.css for dark mode without wiping project or adding kids game tokens", () => {
      const plan = applyContextAwareEdit("add dark mode styles", sampleCarShowcaseFiles);

      expect(plan.intent).toBe("targeted_edit");
      expect(plan.files.length).toBeGreaterThan(0);

      const modifiedCss = plan.files.find((f) => f.path === "style.css");
      expect(modifiedCss).toBeDefined();
      expect(modifiedCss?.content).toContain("/* Dark Mode Override */");
      // Must preserve existing code
      expect(modifiedCss?.content).toContain("--color-primary: #e11d48;");

      // Verify no contaminated code (e.g. Magic Surprise, bonus star, game-card, heartsCanvas)
      const allText = plan.files.map((f) => f.content).join("\n").toLowerCase();
      expect(allText).not.toContain("magic surprise");
      expect(allText).not.toContain("bonus star");
      expect(allText).not.toContain("hearts");
    });

    it("adds contact form to HTML while preserving all car cards and header", () => {
      const plan = applyContextAwareEdit("add a contact form", sampleCarShowcaseFiles);

      const modifiedHtml = plan.files.find((f) => f.path === "index.html");
      expect(modifiedHtml).toBeDefined();
      expect(modifiedHtml?.content).toContain("Apex Motors");
      expect(modifiedHtml?.content).toContain("Car Cards");
      expect(modifiedHtml?.content).toContain("id=\"contact\"");
    });
  });

  describe("Modification Relevance Validation", () => {
    it("approves clean targeted modifications", () => {
      const plan = applyContextAwareEdit("add a contact form", sampleCarShowcaseFiles);
      const validation = validateModificationRelevance("add a contact form", sampleCarShowcaseFiles, plan.files);

      expect(validation.valid).toBe(true);
      expect(validation.issues.length).toBe(0);
    });

    it("detects contamination if a rogue template introduces forbidden phrases", () => {
      const contaminatedFiles = [
        {
          path: "index.html",
          action: "modify" as const,
          content: "<h1>Magic Surprise!</h1>",
        },
      ];
      const validation = validateModificationRelevance("change color", sampleCarShowcaseFiles, contaminatedFiles);

      expect(validation.valid).toBe(false);
      expect(validation.issues.some((i) => i.includes("Contamination detected"))).toBe(true);
    });
  });

  describe("Content Hashing & Concurrency Detection", () => {
    it("generates consistent deterministic content hashes", () => {
      const hash1 = computeFileHash("content A");
      const hash2 = computeFileHash("content A");
      const hash3 = computeFileHash("content B");

      expect(hash1).toBe(hash2);
      expect(hash1).not.toBe(hash3);
    });
  });

  describe("Question Handling & Zero Unintended Modifications", () => {
    it("classifies 'how to run the file' as explain and provides execution instructions without modifying files", () => {
      const intent = classifyChatbotIntent("how to run the file", sampleCarShowcaseFiles);
      expect(intent).toBe("explain");

      const plan = applyContextAwareEdit("how to run the file", sampleCarShowcaseFiles);
      expect(plan.intent).toBe("explain");
      expect(plan.files.length).toBe(0);
      expect(plan.explanation).toContain("How to Run Your Application");
      expect(plan.explanation).toContain("Play (▶)");
    });

    it("classifies confused questions as explain and never injects dummy comment markers", () => {
      const intent = classifyChatbotIntent("???? what the hell are u doing", sampleCarShowcaseFiles);
      expect(intent).toBe("explain");

      const plan = applyContextAwareEdit("???? what the hell are u doing", sampleCarShowcaseFiles);
      expect(plan.intent).toBe("explain");
      expect(plan.files.length).toBe(0);

      // Verify no file has dummy <!-- Modified: ... --> comment injected
      const anyComments = plan.files.some(f => f.content.includes("<!-- Modified:"));
      expect(anyComments).toBe(false);
    });
  });

  describe("Stub Replacement & Full Code Generation", () => {
    const stubFiles = [
      { path: "shoposphere_project/auth_templates/login.html", content: "# Application file" },
      { path: "shoposphere_project/auth_templates/register.html", content: "# Application file" },
      { path: "shoposphere_project/frontend/app.js", content: "# Application file" },
    ];

    it("generates full working code for login.html and register.html when requested", () => {
      const plan = applyContextAwareEdit("Generate complete code for login.html and register.html", stubFiles);
      expect(plan.files.length).toBeGreaterThanOrEqual(2);

      const loginFile = plan.files.find(f => f.path.includes("login.html"));
      expect(loginFile).toBeDefined();
      expect(loginFile?.content).toContain("<!DOCTYPE html>");
      expect(loginFile?.content).toContain("Sign In");
      expect(loginFile?.content).not.toContain("# Application file");

      const registerFile = plan.files.find(f => f.path.includes("register.html"));
      expect(registerFile).toBeDefined();
      expect(registerFile?.content).toContain("Create Account");
      expect(registerFile?.content).not.toContain("# Application file");
    });

    it("generates complete code for all stub files when user asks 'Give complete code for all the files'", () => {
      const plan = applyContextAwareEdit("Give complete code for all the files", stubFiles);
      expect(plan.files.length).toBe(3);

      for (const file of plan.files) {
        expect(file.content.length).toBeGreaterThan(100);
        expect(file.content).not.toBe("# Application file");
      }
    });

    it("configures storefront-first shopping and checkout login barrier when instructed with attached image", () => {
      const promptWithImage = "Dont show the login page at start only, let the users able to shop first,while payment ask login (Attached 1 files)\n\n[Images Attached by User]:\n\n### Image: image.png\ndata:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...";
      const plan = applyContextAwareEdit(promptWithImage, stubFiles);

      expect(plan.files.length).toBeGreaterThan(0);
      expect(plan.explanation).toContain("Storefront");
      expect(plan.explanation).toContain("payment and checkout");

      const views = plan.files.find(f => f.path.includes("views.py"));
      expect(views).toBeDefined();
      expect(views?.content).toContain("login_required");
      expect(views?.content).toContain("def checkout_view");
      expect(views?.content).toContain("def home");

      const js = plan.files.find(f => f.path.endsWith("app.js"));
      expect(js).toBeDefined();
      expect(js?.content).toContain("proceedToCheckout");
      expect(js?.content).toContain("login");
    });
  });

  describe("File Deletion & Component Removal Handling", () => {
    const shopFiles = [
      {
        path: "shoposphere_project/auth_templates/login.html",
        content: `<!DOCTYPE html><html><body><h2>Sign In</h2><form method="post"><button type="submit">Login</button></form></body></html>`,
      },
      {
        path: "shoposphere_project/auth_templates/register.html",
        content: `<!DOCTYPE html><html><body><h2>Register</h2></body></html>`,
      },
      {
        path: "shoposphere_project/templates/home.html",
        content: `<!DOCTYPE html><html><body><nav><a href="/">Home</a><a href="/login/">Sign In</a></nav><main>Products</main></body></html>`,
      },
      {
        path: "shoposphere_project/frontend/app.js",
        content: `function checkout() { window.location.href = '/login/?next=/checkout/'; }`,
      },
      {
        path: "auth_views.py",
        content: `@login_required\ndef checkout_view(request):\n    return render(request, 'checkout.html')\ndef login_view(request):\n    return render(request, 'login.html')`,
      },
    ];

    it("removes login.html with action: 'delete' when instructed 'remove the login page'", () => {
      const plan = applyContextAwareEdit("remove the login page", shopFiles);

      expect(plan.intent).toBe("targeted_edit");
      expect(plan.files.length).toBeGreaterThan(0);

      // Verify login.html was marked for deletion
      const loginDeletion = plan.files.find(f => f.path.includes("login.html"));
      expect(loginDeletion).toBeDefined();
      expect(loginDeletion?.action).toBe("delete");
      expect(loginDeletion?.content).toBe("");

      // Verify home.html was modified to remove the sign-in link
      const homeUpdate = plan.files.find(f => f.path.includes("home.html"));
      expect(homeUpdate).toBeDefined();
      expect(homeUpdate?.action).toBe("modify");
      expect(homeUpdate?.content).not.toContain('href="/login/"');

      // Verify views.py was modified to remove login_required / login_view
      const viewsUpdate = plan.files.find(f => f.path.includes("views.py"));
      expect(viewsUpdate).toBeDefined();
      expect(viewsUpdate?.content).not.toContain("@login_required");
      expect(viewsUpdate?.content).not.toContain("def login_view");

      // Verify explanation explains the deletion
      expect(plan.explanation).toContain("Removed login page");
      expect(plan.explanation).not.toContain("No specific code modifications were required");
    });

    it("removes named file when instructed 'delete register.html'", () => {
      const plan = applyContextAwareEdit("delete register.html", shopFiles);

      expect(plan.files.length).toBeGreaterThan(0);
      const registerDeletion = plan.files.find(f => f.path.includes("register.html"));
      expect(registerDeletion).toBeDefined();
      expect(registerDeletion?.action).toBe("delete");
      expect(registerDeletion?.content).toBe("");
    });

    it("never returns 'No specific code modifications were required' for action requests", () => {
      const plan = applyContextAwareEdit("add a festive celebration banner at the top", shopFiles);

      expect(plan.files.length).toBeGreaterThan(0);
      expect(plan.explanation).not.toContain("No specific code modifications were required");
    });
  });
});

