# Future Scope & Product Roadmap

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Testing](file:///c:/Mini-project_/AutoGenesis/docs/Testing.md)

---

This roadmap categorizes implemented features alongside planned short-term enhancements and long-term product vision for AutoGenesis.

---

## Roadmap Feature Categorization

```mermaid
timeline
    title AutoGenesis Product Evolution
    section Phase 1 (Implemented)
        Multi-File AI Synthesis : Socket.io Websocket Streaming
        Sucrase Browser Preview : Monaco Editor Tabs
        Supabase SSR Auth : Local Git Sync & Commit API
        GitHub Pull Requests : Select a repository and target branch in the workspace
    section Phase 2 (Planned - Near Term)
        WebContainers Micro-VM Sandbox : Support full Node npm package installations inside iframe
        GitHub PR Management : Manage existing pull requests from the workspace
        Multi-Model Parallel Generation : Ensemble code output from Llama 4 and Gemini 2.0
    section Phase 3 (Future Vision)
        Collaborative Pair Coding : Multi-user CRDT cursor collaboration inside Monaco editor
        One-Click Cloud Deployment : Automated Vercel / Netlify deployment triggers directly from toolbar
        Voice-to-Code Input : Multimodal voice prompt instruction processing
```

---

## Detailed Roadmap Breakdowns

### 1. Implemented Features
- Full multi-file code generation and real-time streaming over Socket.io.
- Fast browser preview via Sucrase AST transpilation.
- Supabase SSR authentication, project persistence, and 11 PostgreSQL migrations.
- Monaco Code Editor integration with file tree navigation and diff viewers.
- Automated Git repository commit and sync services.
- To open a pull request, choose **Create Pull Request** in the workspace GitHub view. Select a connected repository to fill in its owner, name, and default base branch, or enter the repository manually. Enter a head branch that you have already pushed, confirm the base branch, add a title, and choose **Create PR**.
- On a connected repository card, choose **View open pull requests** to see up to ten open PRs, ordered by their latest update. Each entry shows its source and target branches and links to the PR on GitHub. Drafts are marked in the list.

### 2. Planned (Near Term)
- **WebContainers Support**: Replacing Sucrase AST preview with WebAssembly Micro-VM sandboxes to support native `npm install` packages inside browser previews.
- **GitHub PR Management**: Manage existing pull requests directly from the workspace, beginning with closing and reopening them.
- **Multi-Model Ensembles**: Running parallel prompts across OpenRouter models and merging optimal file choices automatically.

### 3. Long-Term Vision
- Multi-user collaborative pair-programming with real-time cursor presence.
- Automated 1-click cloud deployment pipelines.
- Voice-assisted multimodal prompt input.

---

[Next: Known Limitations ➔](file:///c:/Mini-project_/AutoGenesis/docs/Known-Limitations.md)
