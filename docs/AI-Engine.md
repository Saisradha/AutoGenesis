# AI Orchestration Engine

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: API](file:///c:/Mini-project_/AutoGenesis/docs/API.md)

---

The AutoGenesis AI Engine consists of decoupled sub-modules inside `backend/ai/` that coordinate prompt assembly, LLM model invocation, AST analysis, surgical code patching, and self-healing.

---

## AI Subsystem Architecture

```mermaid
graph TD
    UserPrompt[User Instruction / Prompt] --> PromptBuilder[PromptBuilder backend/ai/promptBuilder.js]
    PromptBuilder --> Planner[Planner backend/ai/planner.js]
    
    Planner -->|OpenRouter Payload| LLM[OpenRouter API: Gemini 2.0 Flash / Llama 4]
    LLM -->|JSON Architecture Blueprint| Editor[Editor backend/ai/editor.js]
    
    Editor -->|Per-File Code Request| LLM
    LLM -->|Stream File Content| WorkspaceFS[Disk Workspace]
    
    WorkspaceFS --> Analyzer[Analyzer backend/ai/analyzer.js]
    Analyzer -->|AST Syntax Errors Detected| Healer[Healer backend/ai/healer.js]
    Healer -->|Self-Corrected Code| WorkspaceFS
    
    MemoryService[Memory Service backend/ai/memory.js] <-->|Context Window| LLM
```

---

## 1. Submodule Breakdown

### `promptBuilder.js`
Constructs system prompts containing strict output formatting rules:
- Force JSON responses for architectural planning.
- Inject modern UI guidelines (Tailwind v4, React 19 hooks, glassmorphism design system).
- Restrict code outputs to valid TypeScript/JSX without conversational filler text.

### `planner.js`
Receives user prompts and outputs a JSON blueprint array specifying file paths and target descriptions:
```json
[
  { "path": "src/App.tsx", "description": "Main dashboard application container" },
  { "path": "src/components/Sidebar.tsx", "description": "Navigation sidebar component" },
  { "path": "src/index.css", "description": "Global CSS styles with Tailwind directives" }
]
```

### `editor.js`
Iterates over the generated file blueprint and prompts the AI model to output complete file contents for each file path.

### `patcher.js`
Handles incremental chat edits. Analyzes existing file content and user modification requests, outputting a precise diff replacement rather than regenerating the entire file.

### `analyzer.js` & `healer.js`
Scans output code for syntax errors or missing export statements. If an error is detected, `healer.js` sends the error traceback back to OpenRouter to obtain an auto-corrected version of the code.

---

## 2. Model Selection & OpenRouter Configuration

By default, AutoGenesis uses high-speed, zero-cost models via OpenRouter:
- **Primary Model**: `google/gemini-2.0-flash-exp:free` (Fast token throughput, large context window).
- **Secondary / Fallback Model**: `meta-llama/llama-4-maverick:free` (Strong code generation capabilities).

---

## 3. Streaming & Response Pipeline

1. **Client Connection**: Browser connects to Socket.io backend.
2. **Chunk Processing**: Socket.io streams file generation events as each file completes compilation.
3. **AST Validation**: Code is validated against AST parsers before triggering client iframe transpilation.

---

[Next: Project Generation ➔](file:///c:/Mini-project_/AutoGenesis/docs/Project-Generation.md)
