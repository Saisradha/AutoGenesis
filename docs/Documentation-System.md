# Automated Documentation Engine

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Git Integration](file:///c:/Mini-project_/AutoGenesis/docs/Git-Integration.md)

---

The **Automated Documentation Engine** (`backend/ai/docEngine.js`) synthesizes comprehensive, human-readable SaaS documentation for every generated codebase.

---

## 1. Documentation Engine Architecture

```mermaid
graph TD
    Codebase[Generated Project Files] --> ASTParser[AST Parser & Route Extractor]
    
    ASTParser -->|Extracted Endpoints & Types| PromptForm[Prompt Formatter]
    PromptForm -->|LLM Request| OpenRouter[OpenRouter API]
    
    OpenRouter -->|Markdown Payload| DocCompiler[Doc Compiler]
    DocCompiler -->|Write Output Files| DocsDir[docs/ Directory]
    
    DocsDir --> IndexGen[Index & Link Generator]
```

---

## 2. Doc Synthesis Pipeline

### Step 1: Code Base Analysis
- Scans `src/app/api/` and `src/components/` to discover exposed API endpoints, React components, and data structures.
- Parses `package.json` for external dependencies and scripts.

### Step 2: Markdown Generation
Synthesizes standard documentation artifacts:
- `README.md`: Project summary, setup commands, and feature overview.
- `API.md`: Detailed endpoint definitions with sample HTTP request/response payloads.
- `ARCHITECTURE.md`: Component relationship graphs and architectural summaries.

### Step 3: Indexing & Cross-Linking
- Auto-injects relative markdown links between generated documents.
- Formats code snippets with standard GitHub Flavored Markdown (GFM) syntax highlighting.

---

[Next: UI Design ➔](file:///c:/Mini-project_/AutoGenesis/docs/UI-Design.md)
