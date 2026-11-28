export interface SeniorReviewReport {
  overallScore: number;
  isAccepted: boolean;
  passThreshold: number;
  categoryScores: {
    architecture: number;
    readability: number;
    maintainability: number;
    security: number;
    performance: number;
    accessibility: number;
    documentation: number;
    bestPractices: number;
    scalability: number;
    codeHygiene: number;
  };
  warnings: Array<{
    category: string;
    file: string;
    line?: number;
    severity: 'critical' | 'high' | 'medium' | 'low';
    message: string;
  }>;
  improvementSuggestions: Array<{
    title: string;
    targetFile: string;
    description: string;
    suggestedDiff?: string;
  }>;
  summary: string;
}

export interface InternalPullRequest {
  id: string;
  number: number;
  projectId: string;
  title: string;
  author: string;
  status: 'OPEN' | 'MERGED' | 'CLOSED';
  createdAt: string;
  mergedAt?: string;
  summary: string;
  changedFiles: Array<{ path: string; status: string }>;
  screenshots: Array<{ url: string; caption: string }>;
  architectureExplanation: string;
  risks: string;
  breakingChanges: string;
  testingStatus: {
    total: number;
    passed: number;
    failed: number;
    coveragePct: number;
  };
  reviewResults: {
    overallScore: number;
    isAccepted: boolean;
  };
  releaseNotes: string;
  comments: Array<{
    author: string;
    text: string;
    timestamp: string;
  }>;
}

export interface PlaywrightReport {
  projectId: string;
  executedAt: string;
  totalFlows: number;
  passedFlows: number;
  failedFlows: number;
  results: Array<{
    name: string;
    status: 'PASSED' | 'FAILED';
    durationMs: number;
    note?: string;
  }>;
  consoleErrors: Array<{ flow: string; text: string }>;
  networkLogs: Array<{ flow: string; url: string; status: string }>;
  screenshots: Array<{
    flowName: string;
    path: string;
    timestamp: number;
  }>;
  traceFile: string;
}

export interface VisualRegressionDiff {
  flow: string;
  mismatchPercentage: number;
  hasLayoutShift: boolean;
  hasColorChange: boolean;
  baselinePath: string;
  currentPath: string;
  diffPath: string;
  status: 'MATCH' | 'REVIEW_NEEDED';
}

export interface VisualRegressionReport {
  projectId: string;
  generatedAt: string;
  overallScore: number;
  totalComparisons: number;
  matchedCount: number;
  reviewNeededCount: number;
  diffs: VisualRegressionDiff[];
}

export interface ReleaseReadinessReport {
  projectId: string;
  releaseScorePct: number;
  readinessLevel: 'READY_TO_RELEASE' | 'NEEDS_ATTENTION' | 'BLOCKED';
  isApproved: boolean;
  breakdown: {
    codeQuality: number;
    testCoverage: number;
    security: number;
    performance: number;
    accessibility: number;
    dependencyHealth: number;
    documentation: number;
  };
  checklist: Array<{
    item: string;
    pass: boolean;
  }>;
  evaluatedAt: string;
}

export interface PipelineStageLog {
  stage: number;
  title: string;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  timestamp: string;
  [key: string]: unknown;
}
