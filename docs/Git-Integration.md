# Git Integration & Version Control Strategy

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Project Generation](file:///c:/Mini-project_/AutoGenesis/docs/Project-Generation.md)

---

AutoGenesis features built-in Git version control synchronization, enabling automated commits, branch creation, and repository syncing directly from the workspace toolbar or API.

---

## Git Workflow Architecture

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant WorkspaceUI as Workspace Toolbar
    participant GitAPI as Next.js /api/git/sync
    participant GitService as Backend gitService.js
    participant LocalRepo as Local Workspace Git Repository
    participant RemoteGitHub as Remote GitHub Repository

    User->>WorkspaceUI: Clicks "Sync & Commit to Git"
    WorkspaceUI->>GitAPI: POST /api/git/sync { projectId, commitMessage }
    GitAPI->>GitService: Trigger executeGitSync(workspacePath, message)
    
    GitService->>LocalRepo: git init (if not initialized)
    GitService->>LocalRepo: git add .
    GitService->>LocalRepo: git commit -m "<conventional commit message>"
    
    opt Push to Remote Configured
        GitService->>LocalRepo: git push origin <branch>
        LocalRepo->>RemoteGitHub: Push Commits
    end
    
    GitService-->>GitAPI: Return Commit Details & Hash
    GitAPI-->>WorkspaceUI: Update Git Status Indicator to "Clean"
```

---

## 1. Commit Strategy & Conventions

AutoGenesis enforces **Conventional Commits** for all automated git operations:

- `feat:` New features or generated files (e.g. `feat(ui): add navbar component`)
- `fix:` Bug fixes or self-healed code (e.g. `fix(auth): correct token state refresh`)
- `refactor:` Incremental code updates via AI chat
- `docs:` Documentation updates generated via `docEngine.js`
- `style:` CSS or styling adjustments
- `chore:` Dependency or workspace configuration changes

---

## 2. Automated Git Sync API (`src/app/api/git/sync/route.ts`)

The backend service executes shell commands via `child_process.exec`:
```typescript
// Sample API handler
export async function POST(req: Request) {
  const { projectId, commitMessage } = await req.json();
  
  // 1. Verify workspace directory exists
  // 2. Stage changes (git add .)
  // 3. Commit with message
  // 4. Return commit metadata
}
```

---

## 3. Conflict & Branch Handling

- **Isolated Workspace Repositories**: Every project created in AutoGenesis has its own independent `.git` directory inside `backend/workspaces/<project_id>/`.
- **Automatic Staging**: Modified files are staged individually or in bulk prior to committing.
- **Ignore Rules**: `.gitignore` templates are automatically generated for each project to exclude `node_modules/`, `.env`, and build artifacts from version control.

---

[Next: Documentation System ➔](file:///c:/Mini-project_/AutoGenesis/docs/Documentation-System.md)
