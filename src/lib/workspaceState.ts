/**
 * Workspace State Persistence
 *
 * Saves and restores the IDE workspace layout, open tabs, cursor positions,
 * collapsed folders, panel sizes, editor theme, and more — keyed per project.
 */

export interface CursorPosition {
  line: number;
  column: number;
}

export interface WorkspaceState {
  // Tabs & files
  openFilePaths: string[];
  activeFilePath: string | null;
  pinnedTabs: string[];

  // Cursor & scroll
  cursorPositions: Record<string, CursorPosition>;
  scrollPositions: Record<string, number>;

  // Layout
  sidebarWidth: number;
  rightPanelWidth: number;
  terminalHeight: number;
  isSidebarOpen: boolean;
  isTerminalOpen: boolean;
  activeActivity: string;

  // Explorer
  expandedDirs: string[];

  // Editor
  navigationExpanded?: boolean;
  fontSize?: number;
  tabSize?: number;
  autoSave?: boolean;
  autoCommit?: boolean;
  formatOnPaste?: boolean;
  editorTheme: string;
  minimapEnabled: boolean;
  wordWrap: boolean;

  // Terminal
  terminalTab: string;

  // Timestamp
  savedAt: number;
}

const STORAGE_PREFIX = "autogenesis-workspace-";

function getKey(projectId: string): string {
  return `${STORAGE_PREFIX}${projectId}`;
}

export function saveWorkspaceState(
  projectId: string,
  state: Partial<WorkspaceState>
): void {
  try {
    const key = getKey(projectId);
    const existing = loadWorkspaceState(projectId);
    const merged: WorkspaceState = {
      ...getDefaultState(),
      ...existing,
      ...state,
      savedAt: Date.now(),
    };
    localStorage.setItem(key, JSON.stringify(merged));
  } catch {
    // localStorage may be unavailable or full — fail silently
  }
}

export function loadWorkspaceState(
  projectId: string
): WorkspaceState | null {
  try {
    const key = getKey(projectId);
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as WorkspaceState;
  } catch {
    return null;
  }
}

export function clearWorkspaceState(projectId: string): void {
  try {
    localStorage.removeItem(getKey(projectId));
  } catch {
    // noop
  }
}

export function getDefaultState(): WorkspaceState {
  return {
    openFilePaths: [],
    activeFilePath: null,
    pinnedTabs: [],
    cursorPositions: {},
    scrollPositions: {},
    sidebarWidth: 260,
    rightPanelWidth: 380,
    terminalHeight: 220,
    isSidebarOpen: true,
    isTerminalOpen: true,
    activeActivity: "explorer",
    expandedDirs: [],
    editorTheme: "autogenesis-dark",
    minimapEnabled: true,
    wordWrap: true,
    terminalTab: "terminal",
    savedAt: Date.now(),
  };
}

/**
 * Creates a debounced save function that batches rapid state changes.
 */
export function createDebouncedSaver(projectId: string, delayMs = 500) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pendingState: Partial<WorkspaceState> = {};

  return (partial: Partial<WorkspaceState>) => {
    pendingState = { ...pendingState, ...partial };
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      saveWorkspaceState(projectId, pendingState);
      pendingState = {};
      timer = null;
    }, delayMs);
  };
}
