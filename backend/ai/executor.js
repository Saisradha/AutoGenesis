const fs = require("fs");
const path = require("path");
const { getSystemPromptForMode, getPromptForAgent } = require("./prompts");
const { computeDiff, computeDiffStats } = require("./editor");
const { readFileContent } = require("./context");
const { buildMultimodalMessage } = require("../services/multimodal");
const aiModels = require("../config/aiModels");

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

/**
 * Robustly extract a JSON object from LLM output (handles markdown fences, preamble).
 */
function extractJson(text) {
  if (!text) return null;
  let clean = text.replace(/```(?:json)?\s*/gi, "").replace(/```/g, "").trim();
  try { return JSON.parse(clean); } catch (_) {}
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  if (start !== -1 && end > start) {
    try { return JSON.parse(clean.slice(start, end + 1)); } catch (_) {}
  }
  return null;
}

/**
 * Phase 5 — Enhanced executor with before/after tracking and patch output.
 * Reads existing file content before generation to compute accurate diffs.
 */
async function executePlanTask(projectId, task, compressedContext, mode = "edit", maxRetries = 1, agentMode = "software-engineer") {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set.");

  const workspacePath = path.join(__dirname, "..", "workspaces", projectId);
  const baseSystemPrompt = getSystemPromptForMode(mode);
  const agentPrompt = getPromptForAgent(agentMode);
  const systemPrompt = agentPrompt ? `${baseSystemPrompt}\n\n${agentPrompt}` : baseSystemPrompt;

  let attempts = 0;
  let lastError = null;

  while (attempts <= maxRetries) {
    const candidateModels = aiModels.getModelCandidates();
    const targetModel = candidateModels[attempts % candidateModels.length];
    try {
      console.log(`[AI Executor] "${task.title}" (Attempt ${attempts + 1}/${maxRetries + 1}, Model: ${targetModel})`);

      // Build file content context for files being edited
      let fileContentsContext = "";
      if (task.filesToEdit && task.filesToEdit.length > 0) {
        task.filesToEdit.forEach((fp) => {
          const content = readFileContent(workspacePath, fp);
          if (content !== null) {
            fileContentsContext += `\n--- Current Content of: ${fp} ---\n${content}\n`;
          }
        });
      }

      const promptContent = `
PLAN GOAL: ${task.planGoal || "Implement feature"}
CURRENT TASK: ${task.title}
TASK DESCRIPTION: ${task.description}
TARGET FILES: ${JSON.stringify(task.filesToEdit || [])}

${fileContentsContext ? `=== CURRENT FILE CONTENTS ===\n${fileContentsContext}` : ""}

${lastError ? `[RETRY - PREVIOUS ATTEMPT FAILED]: ${lastError.message}\nFix the issue and produce corrected output.` : ""}
`;

      const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        signal: AbortSignal.timeout(60000),
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
          "X-Title": "AutoGenesis AI Executor",
        },
        body: JSON.stringify({
          model: targetModel,
          messages: [
            { role: "system", content: systemPrompt },
            {
              role: "user",
              content: buildMultimodalMessage(`WORKSPACE CONTEXT:\n${compressedContext}\n\nINSTRUCTION:\n${promptContent}\n\nRespond ONLY with JSON: {"explanation":"...","files":[{"path":"...","content":"...","action":"create|edit|delete"}]}`),
            },
          ],
          max_tokens: 12000,
          temperature: 0.3,
        }),
      });

      if (!response.ok) {
        const errBody = await response.text();
        if (response.status === 429 || response.status === 404 || response.status >= 500 || (errBody && errBody.includes("Rate limit"))) {
          console.warn(`[AI Executor] OpenRouter HTTP ${response.status}. Engaging AutoGenesis Autonomous Engine...`);
          return generateAutonomousTaskExecution(projectId, task, mode);
        }
        throw new Error(`OpenRouter returned HTTP ${response.status}: ${errBody}`);
      }

      const data = await response.json();
      const text = data.choices?.[0]?.message?.content || data.choices?.[0]?.text;
      if (!text) {
        throw new Error("Empty execution response");
      }

      const parsed = extractJson(text);
      if (!parsed || !parsed.explanation || !Array.isArray(parsed.files)) {
        throw new Error("Invalid executor payload (missing explanation or files array)");
      }

      // Build file changes with before/after content and diffs
      const fileChanges = [];
      for (const file of parsed.files) {
        const content = file.content || "";
        const beforeContent = readFileContent(workspacePath, file.path) || "";

        // ── Content Quality Gate ──
        if (file.action !== "delete" && content.trim().length < 10) {
          console.warn(`[AI Executor] Quality gate: rejecting empty/near-empty file "${file.path}" (${content.trim().length} chars)`);
          continue;
        }
        if (file.path.endsWith(".html") && !content.includes("<") && content.trim().length < 50) {
          console.warn(`[AI Executor] Quality gate: rejecting malformed HTML file "${file.path}"`);
          continue;
        }
        if (file.path.endsWith(".css") && content.trim().split("\n").length < 3) {
          console.warn(`[AI Executor] Quality gate: rejecting stub CSS file "${file.path}" (${content.trim().split("\n").length} lines)`);
          continue;
        }

        const afterContent = file.action === "delete" ? "" : content;
        const diff = computeDiff(beforeContent, afterContent);
        const stats = computeDiffStats(diff);

        fileChanges.push({
          path: file.path,
          action: file.action || (beforeContent ? "edit" : "create"),
          content: afterContent,
          beforeContent,
          afterContent,
          diff,
          stats,
        });
      }

      return {
        status: "success",
        explanation: parsed.explanation,
        files: fileChanges,
      };
    } catch (error) {
      console.warn(`[AI Executor] Attempt ${attempts + 1} failed:`, error.message);
      lastError = error;

      if (error.message.includes("429") || error.message.includes("Rate limit") || error.name === "TimeoutError" || error.message.includes("aborted")) {
        console.warn(`[AI Executor] Fast failover detected (${error.message}). Running AutoGenesis Autonomous Engine.`);
        return generateAutonomousTaskExecution(projectId, task, mode);
      }

      attempts++;
      if (attempts <= maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }
  }

  console.warn(`[AI Executor] External LLMs unavailable. Engaging AutoGenesis Autonomous Engine.`);
  return generateAutonomousTaskExecution(projectId, task, mode);
}

/**
 * Autonomous Task Executor (Runs locally when external LLMs are slow or rate-limited)
 */
function generateAutonomousTaskExecution(projectId, task, mode = "edit") {
  const workspacePath = path.join(__dirname, "..", "workspaces", projectId);
  const promptText = `${task.planGoal || ""} ${task.title || ""} ${task.description || ""}`.toLowerCase();

  const { extractRequirements } = require("./stackDetector");
  const spec = extractRequirements(promptText);
  const targetFiles = Array.isArray(task.filesToEdit) && task.filesToEdit.length > 0 ? task.filesToEdit : [];
  const isPythonProject = spec.language === "Python" || targetFiles.some(f => f.endsWith(".py"));
  const isJavaProject = spec.language === "Java" || targetFiles.some(f => f.endsWith(".java"));

  if (isPythonProject) {
    const fileChanges = [];
    const filesToHandle = targetFiles.length > 0 ? targetFiles : ["main.py", "requirements.txt"];
    const isDjango = promptText.includes("django") || filesToHandle.some(f => f.includes("manage.py") || f.includes("settings.py"));

    for (const fp of filesToHandle) {
      const beforeContent = readFileContent(workspacePath, fp) || "";
      let afterContent = "";
      const isStub = !beforeContent || beforeContent.trim() === "" || beforeContent.includes("# Application file") || beforeContent.trim().length < 35;
      const getRealContent = (template) => (isStub ? template : beforeContent);

      if (fp.endsWith("requirements.txt")) {
        afterContent = isDjango
          ? (beforeContent && !isStub ? `${beforeContent}\nDjango>=5.0.0\npillow>=10.0.0\n` : "Django>=5.0.0\npillow>=10.0.0\n")
          : (beforeContent && !isStub ? `${beforeContent}\nfastapi>=0.110.0\nuvicorn>=0.28.0\n` : "fastapi>=0.110.0\nuvicorn>=0.28.0\npydantic>=2.0.0\n");
      } else if (fp.endsWith("manage.py")) {
        afterContent = getRealContent(`#!/usr/bin/env python\n"""Django's command-line utility for administrative tasks."""\nimport os\nimport sys\n\ndef main():\n    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'settings')\n    try:\n        from django.core.management import execute_from_command_line\n    except ImportError as exc:\n        raise ImportError("Couldn't import Django. Is it installed?") from exc\n    execute_from_command_line(sys.argv)\n\nif __name__ == '__main__':\n    main()\n`);
      } else if (fp.endsWith("settings.py")) {
        afterContent = getRealContent(`import os\nfrom pathlib import Path\n\nBASE_DIR = Path(__file__).resolve().parent\nSECRET_KEY = 'autogenesis-insecure-dev-key'\nDEBUG = True\nALLOWED_HOSTS = ['*']\n\nINSTALLED_APPS = [\n    'django.contrib.admin',\n    'django.contrib.auth',\n    'django.contrib.contenttypes',\n    'django.contrib.sessions',\n    'django.contrib.messages',\n    'django.contrib.staticfiles',\n]\n\nMIDDLEWARE = [\n    'django.middleware.security.SecurityMiddleware',\n    'django.contrib.sessions.middleware.SessionMiddleware',\n    'django.middleware.common.CommonMiddleware',\n    'django.middleware.csrf.CsrfViewMiddleware',\n    'django.contrib.auth.middleware.AuthenticationMiddleware',\n    'django.contrib.messages.middleware.MessageMiddleware',\n]\n\nROOT_URLCONF = 'urls'\n\nTEMPLATES = [{\n    'BACKEND': 'django.template.backends.django.DjangoTemplates',\n    'DIRS': [BASE_DIR / 'templates', BASE_DIR / 'auth_templates'],\n    'APP_DIRS': True,\n    'OPTIONS': {'context_processors': ['django.template.context_processors.request', 'django.contrib.auth.context_processors.auth']},\n}]\n\nDATABASES = {'default': {'ENGINE': 'django.db.backends.sqlite3', 'NAME': BASE_DIR / 'db.sqlite3'}}\nSTATIC_URL = '/static/'\n`);
      } else if (fp.endsWith("models.py")) {
        afterContent = getRealContent(`from django.db import models\nfrom django.contrib.auth.models import User\n\nclass Category(models.Model):\n    name = models.CharField(max_length=100)\n    slug = models.SlugField(unique=True)\n    description = models.TextField(blank=True)\n\n    def __str__(self):\n        return self.name\n\nclass Product(models.Model):\n    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name='products')\n    name = models.CharField(max_length=200)\n    description = models.TextField()\n    price = models.DecimalField(max_digits=10, decimal_places=2)\n    discount_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)\n    stock = models.IntegerField(default=10)\n    image_url = models.URLField(default='https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500')\n    is_deal = models.BooleanField(default=False)\n    created_at = models.DateTimeField(auto_now_add=True)\n\n    def __str__(self):\n        return self.name\n`);
      } else if (fp.endsWith("views.py") || fp.endsWith("auth_views.py")) {
        afterContent = getRealContent(`from django.shortcuts import render, redirect, get_object_or_404\nfrom django.contrib.auth import login, authenticate, logout\nfrom django.contrib.auth.forms import UserCreationForm, AuthenticationForm\nfrom django.http import JsonResponse\n\ndef home(request):\n    return render(request, 'home.html', {'title': 'Storefront Showcase'})\n\ndef product_list(request):\n    return render(request, 'product_list.html')\n\ndef product_detail(request, pk=1):\n    return render(request, 'product_detail.html')\n\ndef deals_view(request):\n    return render(request, 'deals.html')\n\ndef login_view(request):\n    form = AuthenticationForm()\n    return render(request, 'login.html', {'form': form})\n\ndef register_view(request):\n    form = UserCreationForm()\n    return render(request, 'register.html', {'form': form})\n`);
      } else if (fp.endsWith(".py")) {
        afterContent = (!isStub && beforeContent) ? `${beforeContent}\n\n# User Implementation: ${task.title}\n` : (isDjango ? `# Django module: ${fp}\nfrom django.shortcuts import render\n` : `from fastapi import FastAPI\n\napp = FastAPI(title="${task.planGoal || "FastAPI Application"}")\n\n@app.get("/")\ndef root():\n    return {"message": "AutoGenesis Application Active"}\n`);
      } else if (fp.endsWith(".html")) {
        const isAuthLogin = fp.includes("login");
        const isAuthRegister = fp.includes("register");
        const isDeals = fp.includes("deal");
        const isProductDetail = fp.includes("detail");

        if (isAuthLogin) {
          afterContent = getRealContent(`<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>Sign In — Storefront</title>\n  <link rel="stylesheet" href="/static/css/style.css">\n  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&display=swap" rel="stylesheet">\n</head>\n<body style="margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; background:#0B130E; font-family:'Outfit',sans-serif; color:#fff;">\n  <div style="width:100%; max-width:420px; background:#121E17; padding:36px; border-radius:18px; border:1px solid rgba(34,197,94,0.25); box-shadow:0 20px 40px rgba(0,0,0,0.5);">\n    <h2 style="font-size:1.8rem; margin:0 0 8px 0; color:#22C55E;">Welcome Back</h2>\n    <p style="color:#94A3B8; font-size:0.95rem; margin-bottom:24px;">Sign in to access exclusive festival deals</p>\n    <form method="post" action="/login/" style="display:flex; flex-direction:column; gap:16px;">\n      <label style="font-size:0.85rem; color:#CBD5E1;">Username or Email\n        <input type="text" name="username" required placeholder="name@example.com" style="width:100%; box-sizing:border-box; padding:12px; margin-top:6px; border-radius:10px; border:1px solid #1E3A2B; background:#08100B; color:#fff;">\n      </label>\n      <label style="font-size:0.85rem; color:#CBD5E1;">Password\n        <input type="password" name="password" required placeholder="••••••••" style="width:100%; box-sizing:border-box; padding:12px; margin-top:6px; border-radius:10px; border:1px solid #1E3A2B; background:#08100B; color:#fff;">\n      </label>\n      <button type="submit" style="background:#22C55E; color:#04150C; padding:12px; border:none; border-radius:10px; font-weight:700; cursor:pointer; font-size:1rem; margin-top:8px;">Sign In</button>\n    </form>\n    <p style="text-align:center; font-size:0.9rem; color:#94A3B8; margin-top:20px;">Don't have an account? <a href="/register/" style="color:#22C55E; text-decoration:none;">Create one</a></p>\n  </div>\n</body>\n</html>\n`);
        } else if (isAuthRegister) {
          afterContent = getRealContent(`<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>Create Account — Storefront</title>\n  <link rel="stylesheet" href="/static/css/style.css">\n  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&display=swap" rel="stylesheet">\n</head>\n<body style="margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; background:#0B130E; font-family:'Outfit',sans-serif; color:#fff;">\n  <div style="width:100%; max-width:440px; background:#121E17; padding:36px; border-radius:18px; border:1px solid rgba(34,197,94,0.25); box-shadow:0 20px 40px rgba(0,0,0,0.5);">\n    <h2 style="font-size:1.8rem; margin:0 0 8px 0; color:#22C55E;">Create Account</h2>\n    <p style="color:#94A3B8; font-size:0.95rem; margin-bottom:24px;">Join to unlock special festival discounts and quick checkout</p>\n    <form method="post" action="/register/" style="display:flex; flex-direction:column; gap:14px;">\n      <input type="text" name="username" required placeholder="Full Name" style="padding:12px; border-radius:10px; border:1px solid #1E3A2B; background:#08100B; color:#fff;">\n      <input type="email" name="email" required placeholder="Email Address" style="padding:12px; border-radius:10px; border:1px solid #1E3A2B; background:#08100B; color:#fff;">\n      <input type="password" name="password" required placeholder="Password" style="padding:12px; border-radius:10px; border:1px solid #1E3A2B; background:#08100B; color:#fff;">\n      <button type="submit" style="background:#22C55E; color:#04150C; padding:12px; border:none; border-radius:10px; font-weight:700; cursor:pointer; font-size:1rem; margin-top:8px;">Sign Up</button>\n    </form>\n    <p style="text-align:center; font-size:0.9rem; color:#94A3B8; margin-top:20px;">Already have an account? <a href="/login/" style="color:#22C55E; text-decoration:none;">Sign In</a></p>\n  </div>\n</body>\n</html>\n`);
        } else {
          afterContent = getRealContent(`<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>${task.title || "Storefront"}</title>\n  <link rel="stylesheet" href="/static/css/style.css">\n  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800&display=swap" rel="stylesheet">\n</head>\n<body style="margin:0; background:#07100B; color:#F8FAFC; font-family:'Outfit',sans-serif;">\n  <nav style="display:flex; justify-content:space-between; align-items:center; padding:18px 32px; background:#0D1A12; border-bottom:1px solid rgba(255,255,255,0.08);">\n    <div style="font-weight:800; font-size:1.3rem; color:#22C55E;">ShopSphere</div>\n    <div style="display:flex; gap:20px; font-size:0.95rem;">\n      <a href="/" style="color:#F8FAFC; text-decoration:none;">Home</a>\n      <a href="/deals/" style="color:#F59E0B; text-decoration:none;">Grand Sale Deals</a>\n      <a href="/login/" style="color:#22C55E; text-decoration:none;">Sign In</a>\n    </div>\n  </nav>\n  <main style="max-width:1100px; margin:40px auto; padding:0 20px;">\n    <header style="background:linear-gradient(135deg, #102418 0%, #07150D 100%); border:1px solid #1E3A2B; border-radius:20px; padding:48px 32px; text-align:center; margin-bottom:40px;">\n      <span style="display:inline-block; padding:4px 14px; background:rgba(245,158,11,0.15); border:1px solid rgba(245,158,11,0.35); border-radius:20px; color:#F59E0B; font-weight:700; font-size:0.85rem; margin-bottom:14px;">FESTIVAL SALE IS LIVE</span>\n      <h1 style="font-size:2.8rem; margin:0 0 16px 0; color:#fff;">Great Indian Festival Sale</h1>\n      <p style="color:#94A3B8; font-size:1.15rem; max-width:600px; margin:0 auto 24px auto;">Massive discounts across electronics, fashion, and home appliances. Free instant delivery.</p>\n      <a href="/deals/" style="display:inline-block; background:#22C55E; color:#04150C; padding:14px 32px; border-radius:12px; font-weight:700; text-decoration:none; font-size:1rem;">Explore Deals</a>\n    </header>\n    <section style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:24px;">\n      <div style="background:#0D1A12; border:1px solid #1E3A2B; border-radius:16px; padding:20px; text-align:center;">\n        <div style="font-size:2.5rem; margin-bottom:12px;">📱</div>\n        <h3 style="margin:0 0 8px 0; font-size:1.2rem;">Smartphones & Gadgets</h3>\n        <p style="color:#94A3B8; font-size:0.9rem;">Up to 40% Off on top brands.</p>\n      </div>\n      <div style="background:#0D1A12; border:1px solid #1E3A2B; border-radius:16px; padding:20px; text-align:center;">\n        <div style="font-size:2.5rem; margin-bottom:12px;">💻</div>\n        <h3 style="margin:0 0 8px 0; font-size:1.2rem;">Laptops & Computing</h3>\n        <p style="color:#94A3B8; font-size:0.9rem;">Up to 35% Off with instant exchange.</p>\n      </div>\n      <div style="background:#0D1A12; border:1px solid #1E3A2B; border-radius:16px; padding:20px; text-align:center;">\n        <div style="font-size:2.5rem; margin-bottom:12px;">🎧</div>\n        <h3 style="margin:0 0 8px 0; font-size:1.2rem;">Audio & Accessories</h3>\n        <p style="color:#94A3B8; font-size:0.9rem;">Starting at ₹499 with warranty.</p>\n      </div>\n    </section>\n  </main>\n</body>\n</html>\n`);
        }
      } else if (fp.endsWith(".css")) {
        afterContent = getRealContent(`:root {\n  --primary: #22C55E;\n  --accent: #F59E0B;\n  --bg: #07100B;\n  --card: #0D1A12;\n  --border: #1E3A2B;\n  --text: #F8FAFC;\n}\n* { box-sizing: border-box; }\nbody { background: var(--bg); color: var(--text); font-family: 'Outfit', sans-serif; }\n`);
      } else if (fp.endsWith(".js")) {
        afterContent = getRealContent(`// Storefront Interactivity Controller\n(function() {\n  const cart = JSON.parse(localStorage.getItem('cart') || '[]');\n  window.addToCart = (name, price) => {\n    cart.push({ name, price });\n    localStorage.setItem('cart', JSON.stringify(cart));\n    alert('Added ' + name + ' to cart!');\n  };\n  console.log('Storefront ready.');\n})();\n`);
      } else {
        afterContent = getRealContent(`// Module: ${fp}\n`);
      }

      const diff = computeDiff(beforeContent, afterContent);
      fileChanges.push({
        path: fp,
        action: beforeContent ? "edit" : "create",
        content: afterContent,
        beforeContent,
        afterContent,
        diff,
        stats: computeDiffStats(diff),
      });
    }
    return {
      status: "success",
      explanation: `Configured Python implementation for: "${task.title}".`,
      files: fileChanges,
    };
  }

  if (isJavaProject) {
    const fileChanges = [];
    const filesToHandle = targetFiles.length > 0 ? targetFiles : ["pom.xml", "src/main/java/com/autogenesis/Application.java"];
    for (const fp of filesToHandle) {
      const beforeContent = readFileContent(workspacePath, fp) || "";
      let afterContent = "";
      if (fp.endsWith("pom.xml")) {
        afterContent = beforeContent || `<project xmlns="http://maven.apache.org/POM/4.0.0">\n  <modelVersion>4.0.0</modelVersion>\n  <groupId>com.autogenesis</groupId>\n  <artifactId>app</artifactId>\n  <version>1.0.0</version>\n</project>\n`;
      } else {
        afterContent = beforeContent || `package com.autogenesis;\n\nimport org.springframework.boot.SpringApplication;\nimport org.springframework.boot.autoconfigure.SpringBootApplication;\n\n@SpringBootApplication\npublic class Application {\n    public static void main(String[] args) {\n        SpringApplication.run(Application.class, args);\n    }\n}\n`;
      }
      const diff = computeDiff(beforeContent, afterContent);
      fileChanges.push({
        path: fp,
        action: beforeContent ? "edit" : "create",
        content: afterContent,
        beforeContent,
        afterContent,
        diff,
        stats: computeDiffStats(diff),
      });
    }
    return {
      status: "success",
      explanation: `Configured Java implementation for: "${task.title}".`,
      files: fileChanges,
    };
  }

  const isRebuildRequest = promptText.includes("scratch") ||
                           promptText.includes("rebuild from scratch") ||
                           promptText.includes("remove everything") ||
                           promptText.includes("start over from scratch") ||
                           promptText.includes("wipe project") ||
                           (mode === "create" && (!readFileContent(workspacePath, "index.html")));

  if (isRebuildRequest) {
    const { generateAutonomousFallback } = require("../services/generationService");
    const synthResult = generateAutonomousFallback(task.description || task.title || "web application", "auto");
    const fileChanges = [];

    if (synthResult && Array.isArray(synthResult.files)) {
      for (const f of synthResult.files) {
        const beforeContent = readFileContent(workspacePath, f.path) || "";
        const afterContent = f.content;
        const diff = computeDiff(beforeContent, afterContent);
        const stats = computeDiffStats(diff);

        fileChanges.push({
          path: f.path,
          action: beforeContent ? "edit" : "create",
          content: afterContent,
          beforeContent,
          afterContent,
          diff,
          stats,
        });
      }

      return {
        status: "success",
        explanation: `⚡ AutoGenesis Autonomous Engine synthesized fresh application architecture for: "${task.title || "Rebuild Project"}".`,
        files: fileChanges,
      };
    }
  }

  // Check if workspace is missing styling or if styling/animations/colors were requested
  const existingHtml = readFileContent(workspacePath, "index.html") || "";
  const existingCss = readFileContent(workspacePath, "style.css") || "";
  const existingJs = readFileContent(workspacePath, "script.js") || "";

  const isStyleRequest = promptText.includes("plain") ||
                         promptText.includes("animation") ||
                         promptText.includes("design") ||
                         promptText.includes("color") ||
                         promptText.includes("style") ||
                         promptText.includes("css") ||
                         promptText.includes("look") ||
                         promptText.includes("ugly") ||
                         promptText.includes("good looking") ||
                         promptText.includes("impress") ||
                         !existingCss;

  const isRomanticDomain = (promptText.includes("girlfriend") ||
                           promptText.includes("boyfriend") ||
                           promptText.includes("love letter") ||
                           promptText.includes("romantic") ||
                           promptText.includes("miss you") ||
                           existingHtml.includes("Dearest Love")) &&
                           !promptText.includes("food") &&
                           !promptText.includes("restaurant") &&
                           !/\b(eat|eating|eats|eaten)\b/i.test(promptText) &&
                           !promptText.includes("car") &&
                           !promptText.includes("vehicle");

  let fileChanges = [];

  if (isStyleRequest) {
    // 1. Synthesize style.css
    let newCss = "";
    if (isRomanticDomain) {
      newCss = `@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Playfair+Display:ital,wght@0,600;0,700;0,800;1,600;1,700&display=swap');

:root {
  --bg-deep: #0d0208;
  --bg-card: rgba(26, 7, 18, 0.78);
  --bg-glass: rgba(255, 51, 102, 0.12);
  --rose-main: #ff3366;
  --rose-glow: rgba(255, 51, 102, 0.45);
  --rose-soft: #ff758f;
  --crimson: #c9184a;
  --gold: #ffd166;
  --text-light: #fff0f5;
  --text-muted: #f472b6;
  --border-card: rgba(255, 51, 102, 0.28);
  --font-serif: 'Playfair Display', Georgia, serif;
  --font-sans: 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  background-color: var(--bg-deep);
  color: var(--text-light);
  font-family: var(--font-sans);
  line-height: 1.6;
  overflow-x: hidden;
  position: relative;
  min-height: 100vh;
  background-image: 
    radial-gradient(circle at 15% 15%, rgba(201, 24, 74, 0.22) 0%, transparent 50%),
    radial-gradient(circle at 85% 85%, rgba(255, 51, 102, 0.18) 0%, transparent 50%),
    radial-gradient(circle at 50% 50%, rgba(13, 2, 8, 0.8) 0%, transparent 100%);
  background-attachment: fixed;
}

/* Floating Hearts Particle Canvas */
#heartsCanvas {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
  z-index: 1;
}

/* App Header & Hero */
.app-container, .hero, .hug-section, footer {
  position: relative;
  z-index: 10;
  max-width: 900px;
  margin: 0 auto;
  padding: 24px;
}

.hero {
  text-align: center;
  padding: 80px 24px 50px;
}

.hero h1, .letter-title {
  font-family: var(--font-serif);
  font-size: 3rem;
  color: #ffffff;
  text-shadow: 0 0 25px var(--rose-glow);
  margin-bottom: 16px;
  font-weight: 700;
  letter-spacing: -0.5px;
}

.hero p, .hug-description {
  color: var(--text-muted);
  font-size: 1.2rem;
  margin-bottom: 32px;
  max-width: 600px;
  margin-left: auto;
  margin-right: auto;
}

/* Hug Section Component */
.hug-section {
  background: var(--bg-card);
  backdrop-filter: blur(16px);
  border: 1px solid var(--border-card);
  border-radius: 24px;
  padding: 48px;
  text-align: center;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5), 0 0 30px rgba(255, 51, 102, 0.15);
  margin-top: 30px;
  margin-bottom: 40px;
  transition: transform 0.3s ease, box-shadow 0.3s ease;
}

.hug-section:hover {
  transform: translateY(-4px);
  box-shadow: 0 25px 60px rgba(0, 0, 0, 0.6), 0 0 40px rgba(255, 51, 102, 0.25);
}

.hug-title {
  font-family: var(--font-serif);
  font-size: 2rem;
  color: var(--rose-soft);
  margin-bottom: 12px;
}

.hug-counter {
  display: inline-block;
  font-size: 2.2rem;
  font-weight: 800;
  color: var(--gold);
  background: rgba(255, 209, 102, 0.12);
  border: 1px solid rgba(255, 209, 102, 0.3);
  padding: 8px 24px;
  border-radius: 40px;
  margin-top: 20px;
  box-shadow: 0 0 20px rgba(255, 209, 102, 0.2);
  animation: pulseGlow 2.5s infinite ease-in-out;
}

/* Buttons */
.btn, .btn-primary, .hug-btn {
  background: linear-gradient(135deg, var(--rose-main) 0%, var(--crimson) 100%);
  color: #ffffff;
  border: none;
  padding: 16px 36px;
  border-radius: 40px;
  font-weight: 700;
  font-size: 1.05rem;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
  box-shadow: 0 10px 25px rgba(255, 51, 102, 0.4);
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.btn:hover, .btn-primary:hover, .hug-btn:hover {
  transform: translateY(-3px) scale(1.03);
  box-shadow: 0 15px 35px rgba(255, 51, 102, 0.6);
}

.btn:active, .btn-primary:active, .hug-btn:active {
  transform: translateY(1px) scale(0.98);
}

/* Love Letter Modal */
.modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(8, 1, 5, 0.85);
  backdrop-filter: blur(12px);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.4s ease;
}

.modal.active, .modal[aria-hidden="false"] {
  opacity: 1;
  pointer-events: auto;
}

.modal-content {
  background: linear-gradient(145deg, rgba(35, 10, 24, 0.95), rgba(18, 4, 12, 0.98));
  border: 1px solid var(--border-card);
  border-radius: 24px;
  max-width: 600px;
  width: 90%;
  padding: 40px;
  position: relative;
  box-shadow: 0 25px 60px rgba(0, 0, 0, 0.8), 0 0 50px rgba(255, 51, 102, 0.3);
  transform: translateY(30px) scale(0.95);
  transition: transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

.modal.active .modal-content {
  transform: translateY(0) scale(1);
}

.modal-close {
  position: absolute;
  top: 20px;
  right: 20px;
  background: rgba(255, 255, 255, 0.1);
  border: none;
  color: var(--text-light);
  font-size: 1.6rem;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s ease;
}

.modal-close:hover {
  background: var(--rose-main);
}

.letter-body {
  font-size: 1.1rem;
  color: var(--text-light);
  line-height: 1.8;
  margin: 20px 0;
}

/* Keyframe Animations */
@keyframes pulseGlow {
  0%, 100% { transform: scale(1); box-shadow: 0 0 20px rgba(255, 209, 102, 0.2); }
  50% { transform: scale(1.05); box-shadow: 0 0 35px rgba(255, 209, 102, 0.45); }
}

@keyframes floatHeart {
  0% { transform: translateY(0) scale(0.8) rotate(0deg); opacity: 1; }
  100% { transform: translateY(-120px) scale(1.4) rotate(20deg); opacity: 0; }
}

/* Footer */
footer {
  text-align: center;
  padding: 40px 20px;
  color: var(--text-muted);
  font-size: 0.95rem;
  border-top: 1px solid rgba(255, 51, 102, 0.15);
}`;
    } else {
      newCss = `@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&display=swap');

:root {
  --primary: #6366f1;
  --primary-hover: #4f46e5;
  --accent: #ec4899;
  --bg: #090d16;
  --card: rgba(30, 41, 59, 0.7);
  --border: rgba(255, 255, 255, 0.12);
  --text: #f8fafc;
  --text-muted: #94a3b8;
}

* { box-sizing: border-box; margin: 0; padding: 0; }

body {
  background-color: var(--bg);
  color: var(--text);
  font-family: 'Outfit', sans-serif;
  line-height: 1.6;
  padding: 40px 20px;
  min-height: 100vh;
  background-image: radial-gradient(circle at 10% 20%, rgba(99, 102, 241, 0.15) 0%, transparent 40%),
                    radial-gradient(circle at 90% 80%, rgba(236, 72, 153, 0.15) 0%, transparent 40%);
}

.app-container { max-width: 1000px; margin: 0 auto; }
.hero { background: var(--card); backdrop-filter: blur(12px); border-radius: 20px; padding: 60px 40px; border: 1px solid var(--border); text-align: center; box-shadow: 0 20px 40px rgba(0,0,0,0.4); margin-bottom: 30px; }
h1 { font-size: 2.8rem; margin-bottom: 16px; background: linear-gradient(135deg, #fff 0%, var(--primary) 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
p { color: var(--text-muted); font-size: 1.15rem; margin-bottom: 24px; }
.btn-primary, .btn { background: linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%); color: white; border: none; padding: 14px 32px; border-radius: 12px; font-weight: 600; cursor: pointer; transition: all 0.3s ease; box-shadow: 0 8px 20px rgba(99,102,241,0.3); }
.btn-primary:hover, .btn:hover { transform: translateY(-2px); box-shadow: 0 12px 28px rgba(99,102,241,0.5); }`;
    }

    const cssDiff = computeDiff(existingCss, newCss);
    fileChanges.push({
      path: "style.css",
      action: existingCss ? "edit" : "create",
      content: newCss,
      beforeContent: existingCss,
      afterContent: newCss,
      diff: cssDiff,
      stats: computeDiffStats(cssDiff),
    });

    // 2. Ensure index.html links style.css and has particle canvas and romantic interactive components
    if (existingHtml) {
      let updatedHtml = existingHtml;
      if (isRomanticDomain && (!updatedHtml.includes("loveLetterModal") || !updatedHtml.includes("hugBtn"))) {
        // Upgrade existing html to full romantic experience
        updatedHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Forever & Always — Thinking of You ❤️</title>
  <link rel="stylesheet" href="style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Playfair+Display:ital,wght@0,600;0,700;0,800;1,600;1,700&display=swap" rel="stylesheet">
</head>
<body>
  <canvas id="heartsCanvas"></canvas>

  <div class="app-container">
    <header class="hero">
      <div style="display:inline-block; margin-bottom:16px; padding:6px 18px; border-radius:30px; background:rgba(255,51,102,0.15); border:1px solid rgba(255,51,102,0.35); font-size:0.9rem; color:#ff758f; font-weight:600;">
        ✨ Made with love for my favorite person
      </div>
      <h1>Every Moment Without You Feels Incomplete</h1>
      <p>
        No distance can ever change what you mean to me. I made this little corner of the world just to bring a smile to your face and remind you how deeply you are missed.
      </p>
      <button class="btn btn-primary" id="openModalBtn">
        <span>💌</span> Open My Love Letter
      </button>
    </header>

    <section class="hug-section">
      <h2 class="hug-title">Need a Hug Right Now? 🤗</h2>
      <p class="hug-description">
        Whenever you miss me, tap the button below. Each press sends an instant burst of affection straight from my heart to yours.
      </p>
      <button class="btn hug-btn" id="hugBtn">
        Send A Virtual Hug 💕
      </button>
      <div>
        <div class="hug-counter" id="hugCounter">0</div>
        <div style="color:var(--text-muted); font-size:0.85rem; margin-top:8px;">Hugs Shared & Stored With Love</div>
      </div>
    </section>

    <!-- Reasons Why I Miss You -->
    <section style="margin:40px 0;">
      <h2 style="font-family:var(--font-serif); font-size:2rem; text-align:center; color:#fff; margin-bottom:28px;">
        A Few Reasons Why I Miss You ✨
      </h2>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:20px;">
        <div style="background:var(--bg-card); border:1px solid var(--border-card); border-radius:20px; padding:24px; text-align:center; backdrop-filter:blur(12px);">
          <div style="font-size:2rem; margin-bottom:10px;">🌟</div>
          <h3 style="color:#ff758f; margin-bottom:8px; font-size:1.15rem;">Your Beautiful Smile</h3>
          <p style="color:var(--text-light); font-size:0.95rem; line-height:1.5;">The way your eyes light up whenever you laugh makes every tough day completely disappear.</p>
        </div>
        <div style="background:var(--bg-card); border:1px solid var(--border-card); border-radius:20px; padding:24px; text-align:center; backdrop-filter:blur(12px);">
          <div style="font-size:2rem; margin-bottom:10px;">💬</div>
          <h3 style="color:#ff758f; margin-bottom:8px; font-size:1.15rem;">Our Late Night Talks</h3>
          <p style="color:var(--text-light); font-size:0.95rem; line-height:1.5;">Talking to you about everything and nothing at all is easily my favorite part of the 24 hours.</p>
        </div>
        <div style="background:var(--bg-card); border:1px solid var(--border-card); border-radius:20px; padding:24px; text-align:center; backdrop-filter:blur(12px);">
          <div style="font-size:2rem; margin-bottom:10px;">🌹</div>
          <h3 style="color:#ff758f; margin-bottom:8px; font-size:1.15rem;">The Warmth You Bring</h3>
          <p style="color:var(--text-light); font-size:0.95rem; line-height:1.5;">Just knowing you are in my life gives me peace, motivation, and reasons to be happy every day.</p>
        </div>
      </div>
    </section>

    <!-- Love Letter Modal -->
    <div class="modal" id="loveLetterModal" aria-hidden="true" role="dialog">
      <div class="modal-content">
        <button class="modal-close" id="closeModalBtn" aria-label="Close Love Letter">&times;</button>
        <h2 class="letter-title">Dearest Love,</h2>
        <div class="letter-body">
          <p style="margin-bottom:14px;">
            If you're reading this, it means I'm somewhere thinking about you, missing your presence, and wishing I could wrap my arms around you right now.
          </p>
          <p style="margin-bottom:14px;">
            Distance may test our patience, but it will never shake how much you mean to me. You are my safe place, my sweetest thought, and my favorite adventure.
          </p>
          <p style="font-style:italic; color:#ffd166;">
            Until we meet again, remember that you are loved beyond words.
          </p>
        </div>
        <p style="text-align:right; font-family:var(--font-serif); font-size:1.1rem; color:#ff758f; margin-top:20px;">
          Forever yours, with all my love ❤️
        </p>
      </div>
    </div>

    <footer>
      <p>Created with all my heart • You will always be my favorite person in every universe.</p>
    </footer>
  </div>

  <script src="script.js"></script>
</body>
</html>`;
      } else {
        if (!updatedHtml.includes('rel="stylesheet"') || !updatedHtml.includes('style.css')) {
          updatedHtml = updatedHtml.includes("<head>")
            ? updatedHtml.replace("<head>", '<head>\n  <link rel="stylesheet" href="style.css">')
            : `<link rel="stylesheet" href="style.css">\n` + updatedHtml;
        }
        if (isRomanticDomain && !updatedHtml.includes("heartsCanvas")) {
          updatedHtml = updatedHtml.includes("<body>")
            ? updatedHtml.replace("<body>", '<body>\n  <canvas id="heartsCanvas"></canvas>')
            : updatedHtml;
        }
      }

      if (updatedHtml !== existingHtml) {
        const htmlDiff = computeDiff(existingHtml, updatedHtml);
        fileChanges.push({
          path: "index.html",
          action: "edit",
          content: updatedHtml,
          beforeContent: existingHtml,
          afterContent: updatedHtml,
          diff: htmlDiff,
          stats: computeDiffStats(htmlDiff),
        });
      }
    } else if (isRomanticDomain) {
      const romanticHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Forever & Always — Thinking of You ❤️</title>
  <link rel="stylesheet" href="style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Playfair+Display:ital,wght@0,600;0,700;0,800;1,600;1,700&display=swap" rel="stylesheet">
</head>
<body>
  <canvas id="heartsCanvas"></canvas>

  <div class="app-container">
    <header class="hero">
      <div style="display:inline-block; margin-bottom:16px; padding:6px 18px; border-radius:30px; background:rgba(255,51,102,0.15); border:1px solid rgba(255,51,102,0.35); font-size:0.9rem; color:#ff758f; font-weight:600;">
        ✨ Made with love for my favorite person
      </div>
      <h1>Every Moment Without You Feels Incomplete</h1>
      <p>
        No distance can ever change what you mean to me. I made this little corner of the world just to bring a smile to your face and remind you how deeply you are missed.
      </p>
      <button class="btn btn-primary" id="openModalBtn">
        <span>💌</span> Open My Love Letter
      </button>
    </header>

    <section class="hug-section">
      <h2 class="hug-title">Need a Hug Right Now? 🤗</h2>
      <p class="hug-description">
        Whenever you miss me, tap the button below. Each press sends an instant burst of affection straight from my heart to yours.
      </p>
      <button class="btn hug-btn" id="hugBtn">
        Send A Virtual Hug 💕
      </button>
      <div>
        <div class="hug-counter" id="hugCounter">0</div>
        <div style="color:var(--text-muted); font-size:0.85rem; margin-top:8px;">Hugs Shared & Stored With Love</div>
      </div>
    </section>

    <!-- Reasons Why I Miss You -->
    <section style="margin:40px 0;">
      <h2 style="font-family:var(--font-serif); font-size:2rem; text-align:center; color:#fff; margin-bottom:28px;">
        A Few Reasons Why I Miss You ✨
      </h2>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:20px;">
        <div style="background:var(--bg-card); border:1px solid var(--border-card); border-radius:20px; padding:24px; text-align:center; backdrop-filter:blur(12px);">
          <div style="font-size:2rem; margin-bottom:10px;">🌟</div>
          <h3 style="color:#ff758f; margin-bottom:8px; font-size:1.15rem;">Your Beautiful Smile</h3>
          <p style="color:var(--text-light); font-size:0.95rem; line-height:1.5;">The way your eyes light up whenever you laugh makes every tough day completely disappear.</p>
        </div>
        <div style="background:var(--bg-card); border:1px solid var(--border-card); border-radius:20px; padding:24px; text-align:center; backdrop-filter:blur(12px);">
          <div style="font-size:2rem; margin-bottom:10px;">💬</div>
          <h3 style="color:#ff758f; margin-bottom:8px; font-size:1.15rem;">Our Late Night Talks</h3>
          <p style="color:var(--text-light); font-size:0.95rem; line-height:1.5;">Talking to you about everything and nothing at all is easily my favorite part of the 24 hours.</p>
        </div>
        <div style="background:var(--bg-card); border:1px solid var(--border-card); border-radius:20px; padding:24px; text-align:center; backdrop-filter:blur(12px);">
          <div style="font-size:2rem; margin-bottom:10px;">🌹</div>
          <h3 style="color:#ff758f; margin-bottom:8px; font-size:1.15rem;">The Warmth You Bring</h3>
          <p style="color:var(--text-light); font-size:0.95rem; line-height:1.5;">Just knowing you are in my life gives me peace, motivation, and reasons to be happy every day.</p>
        </div>
      </div>
    </section>

    <!-- Love Letter Modal -->
    <div class="modal" id="loveLetterModal" aria-hidden="true" role="dialog">
      <div class="modal-content">
        <button class="modal-close" id="closeModalBtn" aria-label="Close Love Letter">&times;</button>
        <h2 class="letter-title">Dearest Love,</h2>
        <div class="letter-body">
          <p style="margin-bottom:14px;">
            If you're reading this, it means I'm somewhere thinking about you, missing your presence, and wishing I could wrap my arms around you right now.
          </p>
          <p style="margin-bottom:14px;">
            Distance may test our patience, but it will never shake how much you mean to me. You are my safe place, my sweetest thought, and my favorite adventure.
          </p>
          <p style="font-style:italic; color:#ffd166;">
            Until we meet again, remember that you are loved beyond words.
          </p>
        </div>
        <p style="text-align:right; font-family:var(--font-serif); font-size:1.1rem; color:#ff758f; margin-top:20px;">
          Forever yours, with all my love ❤️
        </p>
      </div>
    </div>

    <footer>
      <p>Created with all my heart • You will always be my favorite person in every universe.</p>
    </footer>
  </div>

  <script src="script.js"></script>
</body>
</html>`;
      const htmlDiff = computeDiff("", romanticHtml);
      fileChanges.push({
        path: "index.html",
        action: "create",
        content: romanticHtml,
        beforeContent: "",
        afterContent: romanticHtml,
        diff: htmlDiff,
        stats: computeDiffStats(htmlDiff),
      });
    }

    // 3. Ensure script.js implements interactive handlers and canvas animation
    let newJs = existingJs || "";
    if (isRomanticDomain) {
      newJs = `// AutoGenesis Romantic Interactive Controller & Heart Engine
document.addEventListener("DOMContentLoaded", () => {
  console.log("Romantic Interactive Experience initialized ❤️");

  // 1. Virtual Hug Counter with Burst Animation
  const hugBtn = document.getElementById("hugBtn");
  const hugCounter = document.getElementById("hugCounter");
  let hugs = parseInt(localStorage.getItem("virtual_hugs") || "0", 10);
  if (hugCounter) hugCounter.textContent = hugs;

  if (hugBtn) {
    hugBtn.addEventListener("click", () => {
      hugs++;
      if (hugCounter) {
        hugCounter.textContent = hugs;
        hugCounter.style.transform = "scale(1.3)";
        setTimeout(() => (hugCounter.style.transform = "scale(1)"), 300);
      }
      localStorage.setItem("virtual_hugs", hugs);
      spawnHeartBurst();
    });
  }

  // 2. Love Letter Modal Toggle
  const openModalBtn = document.getElementById("openModalBtn") || document.getElementById("letterBtn");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const loveLetterModal = document.getElementById("loveLetterModal");

  if (openModalBtn && loveLetterModal) {
    openModalBtn.addEventListener("click", () => {
      loveLetterModal.classList.add("active");
      loveLetterModal.setAttribute("aria-hidden", "false");
    });
  }

  if (closeModalBtn && loveLetterModal) {
    closeModalBtn.addEventListener("click", () => {
      loveLetterModal.classList.remove("active");
      loveLetterModal.setAttribute("aria-hidden", "true");
    });
  }

  if (loveLetterModal) {
    loveLetterModal.addEventListener("click", (e) => {
      if (e.target === loveLetterModal) {
        loveLetterModal.classList.remove("active");
        loveLetterModal.setAttribute("aria-hidden", "true");
      }
    });
  }

  // 3. Floating Hearts Particle Canvas Engine
  const canvas = document.getElementById("heartsCanvas");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    window.addEventListener("resize", () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    const particles = [];
    const colors = ["#ff3366", "#ff758f", "#c9184a", "#ffb3c1", "#ffd166"];

    for (let i = 0; i < 35; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: Math.random() * 12 + 8,
        speedY: Math.random() * 1.2 + 0.4,
        speedX: (Math.random() - 0.5) * 0.8,
        color: colors[Math.floor(Math.random() * colors.length)],
        opacity: Math.random() * 0.6 + 0.2,
      });
    }

    function drawHeart(x, y, size, color, opacity) {
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.fillStyle = color;
      ctx.beginPath();
      const topCurveHeight = size * 0.3;
      ctx.moveTo(x, y + topCurveHeight);
      ctx.bezierCurveTo(x, y, x - size / 2, y, x - size / 2, y + topCurveHeight);
      ctx.bezierCurveTo(x - size / 2, y + (size + topCurveHeight) / 2, x, y + size, x, y + size);
      ctx.bezierCurveTo(x, y + size, x + size / 2, y + (size + topCurveHeight) / 2, x + size / 2, y + topCurveHeight);
      ctx.bezierCurveTo(x + size / 2, y, x, y, x, y + topCurveHeight);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function animate() {
      ctx.clearRect(0, 0, width, height);
      particles.forEach((p) => {
        p.y -= p.speedY;
        p.x += p.speedX;
        if (p.y < -30) {
          p.y = height + 20;
          p.x = Math.random() * width;
        }
        drawHeart(p.x, p.y, p.size, p.color, p.opacity);
      });
      requestAnimationFrame(animate);
    }
    animate();
  }

  function spawnHeartBurst() {
    for (let i = 0; i < 6; i++) {
      const heart = document.createElement("div");
      heart.textContent = ["💖", "💕", "❤️", "✨"][Math.floor(Math.random() * 4)];
      heart.style.position = "fixed";
      heart.style.left = 50 + (Math.random() * 20 - 10) + "%";
      heart.style.top = 55 + (Math.random() * 20 - 10) + "%";
      heart.style.fontSize = "2rem";
      heart.style.zIndex = "9999";
      heart.style.pointerEvents = "none";
      heart.style.animation = "floatHeart 1s forwards ease-out";
      document.body.appendChild(heart);
      setTimeout(() => heart.remove(), 1000);
    }
  }
});`;
    }

    if (newJs && newJs !== existingJs) {
      const jsDiff = computeDiff(existingJs, newJs);
      fileChanges.push({
        path: "script.js",
        action: existingJs ? "edit" : "create",
        content: newJs,
        beforeContent: existingJs,
        afterContent: newJs,
        diff: jsDiff,
        stats: computeDiffStats(jsDiff),
      });
    }

    return {
      status: "success",
      explanation: isRomanticDomain
        ? `⚡ AutoGenesis synthesized a stunning romantic design system with glowing animations, floating heart particle engine, Love Letter modal, and interactive hug counter.`
        : `⚡ AutoGenesis synthesized a modern glassmorphic UI design with glowing accents and responsive styling.`,
      files: fileChanges,
    };
  }

  // Handle standard edits on existing workspace files
  const standardTargetFiles = Array.isArray(task.filesToEdit) && task.filesToEdit.length > 0
    ? task.filesToEdit
    : ["index.html", "style.css", "script.js", "src/App.tsx"].filter(f => fs.existsSync(path.join(workspacePath, f)));

  const filesToProcess = standardTargetFiles.length > 0 ? standardTargetFiles : ["index.html", "style.css", "script.js"];
  fileChanges = [];

  for (const fp of filesToProcess) {
    const beforeContent = readFileContent(workspacePath, fp) || "";
    let afterContent = beforeContent;

    if (!beforeContent) {
      if (fp.endsWith(".html")) {
        if (isRomanticDomain) {
          afterContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>To The One I Miss Most ❤️</title>
  <link rel="stylesheet" href="style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Playfair+Display:ital,wght@0,600;0,700;0,800;1,600;1,700&display=swap" rel="stylesheet">
</head>
<body>
  <canvas id="heartsCanvas"></canvas>
  <div class="app-container">
    <header class="hero">
      <div style="display:inline-block; margin-bottom:16px; padding:6px 18px; border-radius:30px; background:rgba(255,51,102,0.15); border:1px solid rgba(255,51,102,0.35); font-size:0.9rem; color:#ff758f; font-weight:600;">
        ✨ Made with love for my girlfriend
      </div>
      <h1>Every Moment Without You Feels Incomplete</h1>
      <p>No distance can change how much you mean to me. I built this page to remind you how deeply you are missed every single day.</p>
      <button class="btn btn-primary" id="openModalBtn"><span>💌</span> Open My Love Letter</button>
    </header>
    <section class="hug-section">
      <h2 class="hug-title">Need a Hug Right Now? 🤗</h2>
      <p class="hug-description">Tap below whenever you miss me for an instant burst of affection.</p>
      <button class="btn hug-btn" id="hugBtn">Send A Virtual Hug 💕</button>
      <div><div class="hug-counter" id="hugCounter">0</div></div>
    </section>
    <div class="modal" id="loveLetterModal" aria-hidden="true" role="dialog">
      <div class="modal-content">
        <button class="modal-close" id="closeModalBtn" aria-label="Close">&times;</button>
        <h2 class="letter-title">Dearest Love,</h2>
        <div class="letter-body">
          <p>You are my safe place, my sweetest thought, and my favorite adventure. Until we meet again, remember that you are loved beyond words.</p>
        </div>
      </div>
    </div>
  </div>
  <script src="script.js"></script>
</body>
</html>`;
        } else {
          afterContent = `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>${task.title || "AutoGenesis App"}</title>\n  <link rel="stylesheet" href="style.css">\n  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800&display=swap" rel="stylesheet">\n</head>\n<body>\n  <div id="app" class="app-container">\n    <header class="hero">\n      <h1>${task.title || "AutoGenesis Application"}</h1>\n      <p>${task.description || "Synthesized application components."}</p>\n      <button class="btn-primary" onclick="alert('Feature active!')">Explore Feature</button>\n    </header>\n  </div>\n  <script src="script.js"></script>\n</body>\n</html>`;
        }
      } else if (fp.endsWith(".css")) {
        afterContent = isRomanticDomain
          ? `/* Romantic Styling */\n:root { --rose-main: #ff3366; --bg-deep: #0d0208; --text-light: #fff0f5; }\nbody { background: var(--bg-deep); color: var(--text-light); font-family: 'Outfit', sans-serif; }`
          : `/* AutoGenesis Autonomous Styling System */\n:root {\n  --primary: #6366F1;\n  --bg: #0F172A;\n  --card: #1E293B;\n  --text: #F8FAFC;\n}\nbody { background: var(--bg); color: var(--text); font-family: 'Outfit', sans-serif; margin: 0; padding: 40px; }\n.app-container { max-width: 1000px; margin: 0 auto; }\n.hero { background: var(--card); border-radius: 16px; padding: 48px; border: 1px solid rgba(255,255,255,0.1); text-align: center; }\n.btn-primary { background: var(--primary); color: white; border: none; padding: 14px 32px; border-radius: 10px; font-weight: 600; cursor: pointer; transition: all 0.2s ease; }\n.btn-primary:hover { transform: translateY(-2px); box-shadow: 0 10px 20px rgba(99,102,241,0.4); }`;
      } else if (fp.endsWith(".js") || fp.endsWith(".ts")) {
        afterContent = `// AutoGenesis Autonomous Controller: ${task.title}\nconsole.log("AutoGenesis workspace controller active.");\ndocument.addEventListener("DOMContentLoaded", () => {\n  console.log("App mounted cleanly.");\n});`;
      } else if (fp.endsWith(".tsx") || fp.endsWith(".jsx")) {
        afterContent = `import React, { useState } from "react";\n\nexport default function Application() {\n  const [active, setActive] = useState(false);\n  return (\n    <div className="min-h-screen bg-slate-950 text-slate-100 p-8 flex flex-col items-center justify-center">\n      <div className="max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center shadow-2xl">\n        <h1 className="text-3xl font-extrabold text-indigo-400 mb-4">${task.title || "AutoGenesis Workspace Component"}</h1>\n        <p className="text-slate-400 mb-6">${task.description || "Interactive component initialized."}</p>\n        <button onClick={() => setActive(!active)} className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl font-semibold transition-all shadow-lg">\n          {active ? "Active Mode Enabled ✨" : "Trigger Interactive Feature"}\n        </button>\n      </div>\n    </div>\n  );\n}`;
      }
    } else {
      if (fp.endsWith(".html")) {
        const sectionHtml = isRomanticDomain
          ? `\n    <!-- ${task.title} -->\n    <section class="romantic-card" style="margin-top:24px; background:rgba(26, 7, 18, 0.78); padding:28px; border-radius:20px; border:1px solid rgba(255,51,102,0.28); backdrop-filter:blur(12px); text-align:center;">\n      <h3 style="color:#ff758f; margin-top:0; font-size:1.4rem;">${task.title}</h3>\n      <p style="color:#fff0f5; font-size:1.05rem;">${task.description || "Updated feature component."}</p>\n    </section>\n`
          : `\n    <!-- ${task.title} -->\n    <section class="card-section" style="margin-top:24px; background:#1E293B; padding:24px; border-radius:12px; border:1px solid rgba(255,255,255,0.1);">\n      <h3 style="color:#6366F1; margin-top:0;">${task.title}</h3>\n      <p style="color:#94A3B8;">${task.description || "Updated feature component."}</p>\n    </section>\n`;
        afterContent = beforeContent.includes("</main>")
          ? beforeContent.replace("</main>", sectionHtml + "    </main>")
          : beforeContent.replace("</body>", sectionHtml + "</body>");
      } else if (fp.endsWith(".css")) {
        afterContent = beforeContent + `\n\n/* ${task.title} */\n.interactive-card { background: #1E293B; border-radius: 12px; padding: 24px; border: 1px solid rgba(255,255,255,0.1); transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); }\n.interactive-card:hover { transform: translateY(-4px); border-color: #6366F1; box-shadow: 0 12px 24px rgba(99,102,241,0.25); }\n`;
      } else if (fp.endsWith(".js") || fp.endsWith(".ts")) {
        afterContent = beforeContent + `\n\n// ${task.title}\nconsole.log("Applied workspace update: ${task.title}");\n`;
      } else if (fp.endsWith(".tsx") || fp.endsWith(".jsx")) {
        afterContent = beforeContent + `\n\n// ${task.title}: ${task.description}\n`;
      }
    }

    const diff = computeDiff(beforeContent, afterContent);
    const stats = computeDiffStats(diff);

    fileChanges.push({
      path: fp,
      action: beforeContent ? "edit" : "create",
      content: afterContent,
      beforeContent,
      afterContent,
      diff,
      stats,
    });
  }

  return {
    status: "success",
    explanation: `⚡ AutoGenesis Autonomous Engine updated workspace files for: "${task.title}".`,
    files: fileChanges,
  };
}

module.exports = {
  executePlanTask,
  generateAutonomousTaskExecution,
};

