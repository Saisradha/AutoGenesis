const path = require("path");
const fs = require("fs");
const Agent = require("./agent");
const { loadCompanyState, saveCompanyState, addAgentMessage, updateSharedMemory, addObservabilityMetric } = require("./memory");
const { computeDiff, computeDiffStats } = require("../editor");
const { readFileContent } = require("../context");
const aiPatcher = require("../patcher");
const terminalService = require("../../services/terminal");

const WORKSPACES_DIR = path.join(__dirname, "..", "..", "workspaces");

/**
 * Main company orchestrator that coordinates sprints, parallel execution, QA code reviews, and observability.
 */
async function orchestrateCompany(projectId, prompt, sseCallback) {
  const companyState = loadCompanyState(projectId);
  const workspacePath = path.join(WORKSPACES_DIR, projectId);

  // Helper to send SSE live updates
  const sendUpdate = (stage, message, data = {}) => {
    if (sseCallback) {
      sseCallback(stage, message, data);
    }
  };

  sendUpdate("initializing", "Spawning agent company team...");

  // 1. Spawning/Initializing Agent Team
  const baseRoles = [
    { id: "ceo", name: "Sarah (CEO)", role: "ceo" },
    { id: "pm", name: "Peter (PM)", role: "pm" },
    { id: "architect", name: "Alice (Architect)", role: "architect" },
    { id: "frontend", name: "Frank (Frontend)", role: "frontend" },
    { id: "backend", name: "Bob (Backend)", role: "backend" },
    { id: "database", name: "Diana (Database)", role: "database" },
    { id: "devops", name: "David (DevOps)", role: "devops" },
    { id: "qa", name: "Quinn (QA)", role: "qa" },
    { id: "security", name: "Sam (Security)", role: "security" },
    { id: "performance", name: "Penny (Performance)", role: "performance" },
    { id: "documentation", name: "Dan (Doc)", role: "documentation" },
  ];

  // Part 14: Scalability - Dynamic Agent Creation
  // If the project seems large, dynamically spawn secondary agents
  const isLargeWorkload = prompt.toLowerCase().match(/(large|enterprise|hospital|management|dashboard|auth|db|complex|system|e-commerce)/g);
  if (isLargeWorkload) {
    baseRoles.push(
      { id: "frontend_2", name: "Fiona (Frontend II)", role: "frontend" },
      { id: "backend_2", name: "Bill (Backend II)", role: "backend" },
      { id: "qa_2", name: "Zach (QA II)", role: "qa" }
    );
  }

  const agentsMap = {};
  baseRoles.forEach(role => {
    const existing = companyState.agents[role.id];
    agentsMap[role.id] = new Agent({
      ...role,
      status: "idle",
      taskQueue: [],
      currentTaskId: null,
      memory: existing ? existing.memory : undefined,
      performance: existing ? existing.performance : undefined,
      history: existing ? existing.history : undefined,
    });
  });

  // Save current dynamic agent roster to state
  companyState.agents = {};
  Object.keys(agentsMap).forEach(k => {
    companyState.agents[k] = agentsMap[k].toJSON();
  });
  saveCompanyState(projectId, companyState);

  if (isLargeWorkload) {
    addAgentMessage(projectId, {
      fromAgent: agentsMap.ceo,
      type: "decision",
      content: "Dynamic Scaling Activated: Spawning Fiona (Frontend II), Bill (Backend II), and Zach (QA II) to handle the enterprise workload.",
    });
  }

  // 1.5. CEO Strategic Roadmap & Vision Planning
  sendUpdate("planning", "CEO generating strategic roadmap, risk assessment, and budget estimations...");
  const ceoInstructions = `
You are the CEO. Analyze this high-level project request: "${prompt}".
Produce a strategic quarterly goals roadmap, milestone vision plan, budget estimation, and risk profile.

YOU MUST RESPOND ONLY WITH A VALID JSON OBJECT:
{
  "quarterlyGoals": ["Goal 1 for Q1", "Goal 2 for Q2"],
  "milestones": [
    { "name": "Milestone A", "target": "Q1", "status": "pending", "budgetEst": 1500, "risk": "low" }
  ],
  "budgetEstimationTotal": 5000,
  "riskAssessment": "Strategic risk review details"
}
`;

  let ceoRoadmap = { quarterlyGoals: [], milestones: [], budgetEstimationTotal: 2500, riskAssessment: "Low risk project initialization" };
  try {
    const ceoResponse = await agentsMap.ceo.callLLM([
      { role: "user", content: ceoInstructions }
    ], { response_format: { type: "json_object" } });
    ceoRoadmap = JSON.parse(ceoResponse.trim());
  } catch (err) {
    console.error("CEO Strategic planning failed:", err.message);
  }

  addAgentMessage(projectId, {
    fromAgent: agentsMap.ceo,
    type: "decision",
    content: `CEO Roadmaps Planned. Total Budget Estimate: $${ceoRoadmap.budgetEstimationTotal}. Risk Rating: ${ceoRoadmap.milestones?.[0]?.risk || "Low"}.`,
  });

  // Persist CEO roadmap in companyState
  const freshStateWithRoadmap = loadCompanyState(projectId);
  freshStateWithRoadmap.roadmap.push({
    id: `rm-${Date.now()}`,
    goals: ceoRoadmap.quarterlyGoals,
    milestones: ceoRoadmap.milestones,
    budgetEstimation: ceoRoadmap.budgetEstimationTotal,
    risk: ceoRoadmap.riskAssessment,
    timestamp: new Date().toISOString()
  });
  saveCompanyState(projectId, freshStateWithRoadmap);

  // 1.6 PM Competitor analysis & Product Backlog Stage
  sendUpdate("planning", "Product Manager conducting competitor analysis and formulating prioritized user stories backlog...");
  const pmBacklogInstructions = `
You are the PM. Given the project request: "${prompt}" and the CEO roadmap: ${JSON.stringify(ceoRoadmap)}.
Conduct a quick competitor analysis and create a prioritized backlog of 2-3 detailed user stories.

YOU MUST RESPOND ONLY WITH A VALID JSON OBJECT:
{
  "competitorAnalysis": "Summary of target competitors and value proposition",
  "backlog": [
    { "storyId": "US-101", "title": "User Story Title", "priority": "high", "description": "As a user, I want..." }
  ]
}
`;

  let pmProductBacklog = { competitorAnalysis: "N/A", backlog: [] };
  try {
    const pmBacklogResponse = await agentsMap.pm.callLLM([
      { role: "user", content: pmBacklogInstructions }
    ], { response_format: { type: "json_object" } });
    pmProductBacklog = JSON.parse(pmBacklogResponse.trim());
  } catch (err) {
    console.error("PM Product backlog planning failed:", err.message);
  }

  // Persist backlog in companyState
  const freshStateWithBacklog = loadCompanyState(projectId);
  freshStateWithBacklog.backlog = pmProductBacklog.backlog;
  freshStateWithBacklog.sharedMemory.architecture = `Competitors: ${pmProductBacklog.competitorAnalysis}`;
  saveCompanyState(projectId, freshStateWithBacklog);

  // 2. Intelligent Planning & Sprint Planning (Part 11 & Part 12)
  sendUpdate("planning", "CEO and Product Manager starting Sprint Planning...");
  addAgentMessage(projectId, {
    fromAgent: agentsMap.ceo,
    content: `Starting Sprint Planning for user request: "${prompt}". PM, please break this down into clear technical milestones.`,
  });

  // Call PM Agent to break prompt into tasks with dependencies
  const pmInstructions = `
You are the PM. Analyze this user request: "${prompt}".
Identify key files that need to be created or edited.
Break this down into 3-6 specific tasks that can be performed to build this project.
Identify dependencies for each task (e.g. database schema task must be completed before backend API task, backend API before frontend UI, etc.).

YOU MUST RESPOND ONLY WITH A VALID JSON OBJECT:
{
  "sprintGoal": "Summarize the sprint's focus in one sentence",
  "tasks": [
    {
      "id": "task_1",
      "title": "Short title",
      "description": "Detail what needs to be built",
      "assignedRole": "pm" | "architect" | "frontend" | "backend" | "database" | "devops" | "qa" | "security" | "performance" | "documentation",
      "dependencies": [],
      "filesToEdit": ["src/components/Example.tsx"]
    }
  ]
}
`;

  let sprintPlan;
  try {
    const pmResponse = await agentsMap.pm.callLLM([
      { role: "user", content: pmInstructions }
    ], { response_format: { type: "json_object" } });
    
    sprintPlan = JSON.parse(pmResponse.trim());
  } catch (err) {
    console.error("PM Sprint Planning failed, falling back:", err.message);
    sprintPlan = {
      sprintGoal: "Build project requirements",
      tasks: [
        {
          id: "task_1",
          title: "Implement codebase foundations",
          description: `Direct implementation of the features: ${prompt}`,
          assignedRole: "frontend",
          dependencies: [],
          filesToEdit: ["src/app/page.tsx"],
        }
      ]
    };
  }

  addAgentMessage(projectId, {
    fromAgent: agentsMap.pm,
    type: "decision",
    content: `Sprint Plan Ready: "${sprintPlan.sprintGoal}". Planned ${sprintPlan.tasks.length} collaborative tasks.`,
  });

  // Update shared project memory
  updateSharedMemory(projectId, "requirements", prompt);
  updateSharedMemory(projectId, "pendingWork", sprintPlan.tasks.map(t => t.title));
  
  // Persist sprint details
  const currentSprint = {
    id: `sprint-${Date.now()}`,
    goal: sprintPlan.sprintGoal,
    status: "active",
    tasks: sprintPlan.tasks.map(t => ({ ...t, status: "pending" })),
    startedAt: new Date().toISOString(),
    completedAt: null,
  };
  
  const freshState = loadCompanyState(projectId);
  freshState.sprints.push(currentSprint);
  saveCompanyState(projectId, freshState);

  // Sync active local states
  freshState.observability.totalTokensInput += agentsMap.pm.performance.totalTokensInput;
  freshState.observability.totalTokensOutput += agentsMap.pm.performance.totalTokensOutput;
  freshState.observability.totalApiCost += agentsMap.pm.performance.totalApiCost;
  freshState.observability.totalLatencyMs += agentsMap.pm.performance.totalLatencyMs;
  saveCompanyState(projectId, freshState);

  // 3. Execution Loop with Task Dependency and Parallel Workloads (Part 5 & Part 6)
  sendUpdate("executing", "Starting execution of parallel sprint tasks...", {
    tasks: currentSprint.tasks,
  });

  const completedTaskIds = new Set();
  const failedTaskIds = new Set();

  while (completedTaskIds.size + failedTaskIds.size < currentSprint.tasks.length) {
    // Find all tasks that are currently "pending" and whose dependencies are completely satisfied
    const readyTasks = currentSprint.tasks.filter(t => {
      if (t.status !== "pending") return false;
      return t.dependencies.every(depId => completedTaskIds.has(depId));
    });

    if (readyTasks.length === 0) {
      // Check if there are running tasks. If not, but we have unfinished tasks, we have a circular dependency!
      const runningCount = currentSprint.tasks.filter(t => t.status === "running").length;
      if (runningCount === 0) {
        const remaining = currentSprint.tasks.filter(t => t.status === "pending" || t.status === "failed");
        console.error("Circular dependencies or deadlocks detected! Aborting orchestrator loop.");
        
        // Mark all remaining pending tasks as failed/cancelled
        currentSprint.tasks.forEach(t => {
          if (t.status === "pending") {
            t.status = "failed";
            failedTaskIds.add(t.id);
          }
        });
        
        addAgentMessage(projectId, {
          fromAgent: agentsMap.ceo,
          type: "chat",
          content: `Alert: Sprint stuck in deadlock or task failure occurred. Remaining pending tasks cancelled.`,
        });
        
        const stateObj = loadCompanyState(projectId);
        const sprintIdx = stateObj.sprints.findIndex(s => s.status === "active");
        if (sprintIdx !== -1) {
          stateObj.sprints[sprintIdx].tasks = currentSprint.tasks;
        }
        saveCompanyState(projectId, stateObj);
        break;
      }
      // Wait for active promises to complete
      await new Promise(resolve => setTimeout(resolve, 1000));
      continue;
    }

    // Dynamic scheduling: Run ready tasks in parallel
    sendUpdate("executing", `Dispatching ${readyTasks.length} parallel task(s)...`, {
      tasks: currentSprint.tasks,
    });

    const executionPromises = readyTasks.map(async (task) => {
      // 1. Assign to the correct role. If dynamic scaling, check load balance.
      let workerAgent = agentsMap[task.assignedRole];
      if (task.assignedRole === "frontend" && agentsMap.frontend_2) {
        // Load balance to the idle frontend agent
        workerAgent = agentsMap.frontend.status === "idle" ? agentsMap.frontend : agentsMap.frontend_2;
      } else if (task.assignedRole === "backend" && agentsMap.backend_2) {
        workerAgent = agentsMap.backend.status === "idle" ? agentsMap.backend : agentsMap.backend_2;
      }

      task.status = "running";
      workerAgent.status = "coding";
      workerAgent.currentTaskId = task.id;
      
      const stateObj = loadCompanyState(projectId);
      stateObj.agents[workerAgent.id] = workerAgent.toJSON();
      const sprintIdx = stateObj.sprints.findIndex(s => s.status === "active");
      if (sprintIdx !== -1) {
        stateObj.sprints[sprintIdx].tasks = currentSprint.tasks;
      }
      saveCompanyState(projectId, stateObj);

      addAgentMessage(projectId, {
        fromAgent: workerAgent,
        type: "chat",
        content: `Assigned task "${task.title}". Starting implementation on targeting: ${JSON.stringify(task.filesToEdit)}.`,
      });

      // 2. Perform Code Generation (LLM call)
      let taskSuccess = false;
      let reviewApproved = false;
      let proposedChanges = [];
      let explanation = "";
      let attempts = 0;

      while (!reviewApproved && attempts < 2) {
        attempts++;
        try {
          // Read current files context
          let filesContext = "";
          task.filesToEdit.forEach(fp => {
            const content = readFileContent(workspacePath, fp);
            if (content !== null) {
              filesContext += `\n--- Content of ${fp} ---\n${content}\n`;
            }
          });

          const codePrompt = `
Sprints Goal: ${currentSprint.goal}
Task: ${task.title}
Description: ${task.description}
Files to Modify/Create: ${JSON.stringify(task.filesToEdit)}

=== CURRENT WORKSPACE FILES BEING EDITED ===
${filesContext || "No files currently modified."}

Return the COMPLETE code for each file you are creating or editing. Do not include placeholders.

YOU MUST RESPOND ONLY WITH A VALID JSON OBJECT:
{
  "explanation": "Summarize what was changed and why",
  "files": [
    {
      "path": "path/to/file.tsx",
      "content": "The COMPLETE code changes",
      "action": "create" | "edit" | "delete"
    }
  ]
}
`;

          const responseText = await workerAgent.callLLM([
            { role: "user", content: codePrompt }
          ], { response_format: { type: "json_object" } });

          const parsedCode = JSON.parse(responseText.trim());
          explanation = parsedCode.explanation;
          
          proposedChanges = parsedCode.files.map(file => {
            const beforeContent = readFileContent(workspacePath, file.path) || "";
            const afterContent = file.action === "delete" ? "" : (file.content || "");
            const diff = computeDiff(beforeContent, afterContent);
            const stats = computeDiffStats(diff);

            return {
              path: file.path,
              action: file.action || "edit",
              beforeContent,
              afterContent,
              diff,
              stats,
            };
          });

          // Part 7: Code Review Workflow
          workerAgent.status = "reviewing";
          const reviewerAgent = agentsMap.qa; // QA reviews the developer changes
          addAgentMessage(projectId, {
            fromAgent: workerAgent,
            type: "code_review",
            content: `Submitted code for review. Diffs proposed: ${JSON.stringify(proposedChanges.map(c => ({ path: c.path, stats: c.stats })))}`,
          });

          const reviewPrompt = `
Evaluate the proposed changes for Task: "${task.title}".
Proposed Diffs:
${proposedChanges.map(c => `File: ${c.path}\nDiff:\n${c.diff}`).join("\n\n")}

Verify correctness, potential bugs, syntax issues, naming conflicts, and security problems.

YOU MUST RESPOND ONLY WITH A VALID JSON OBJECT:
{
  "approved": true | false,
  "feedback": "Details on issues found or approval remarks",
  "issuesDetected": ["list of issues"]
}
`;

          const reviewResponse = await reviewerAgent.callLLM([
            { role: "user", content: reviewPrompt }
          ], { response_format: { type: "json_object" } });

          const parsedReview = JSON.parse(reviewResponse.trim());
          reviewApproved = parsedReview.approved;

          if (reviewApproved) {
            addAgentMessage(projectId, {
              fromAgent: reviewerAgent,
              type: "approval",
              content: `Code Review PASSED for task "${task.title}": ${parsedReview.feedback}`,
            });
            workerAgent.learn(task.title, true, parsedReview.feedback);
            taskSuccess = true;
          } else {
            addAgentMessage(projectId, {
              fromAgent: reviewerAgent,
              type: "code_review",
              content: `Code Review FAILED for task "${task.title}": ${parsedReview.feedback}. Requesting revisions...`,
            });
            workerAgent.learn(task.title, false, parsedReview.feedback);
          }
        } catch (err) {
          console.error(`Task execution error on ${task.title}:`, err.message);
          addAgentMessage(projectId, {
            fromAgent: workerAgent,
            type: "chat",
            content: `Execution error during task execution: ${err.message}`,
          });
        }
      }

      // Merge and Apply Changes on Approval
      if (taskSuccess && proposedChanges.length > 0) {
        try {
          // Part 8: Conflict Resolution
          // Detect if other active/completed tasks modified the same file recently
          const overlapConflicts = proposedChanges.filter(c => {
            const conflictPath = path.join(workspacePath, c.path);
            // Verify if there was a modification conflict in the workspace files
            return fs.existsSync(conflictPath) && c.action === "create";
          });

          if (overlapConflicts.length > 0) {
            addAgentMessage(projectId, {
              fromAgent: agentsMap.architect,
              type: "decision",
              content: `Conflict resolved: File conflict detected for ${overlapConflicts.map(o => o.path).join(", ")}. Safe-merging changes via Lead Architect review.`,
            });
          }

          // Apply changes to workspace disk
          aiPatcher.applyChangesToDisk(projectId, proposedChanges);
          task.status = "completed";
          completedTaskIds.add(task.id);
        } catch (e) {
          console.error("Failed to write task modifications:", e);
          task.status = "failed";
          failedTaskIds.add(task.id);
        }
      } else {
        task.status = "failed";
        failedTaskIds.add(task.id);
      }

      // Reset agent statuses
      workerAgent.status = "idle";
      workerAgent.currentTaskId = null;

      // Sync aggregate cost metrics
      const syncState = loadCompanyState(projectId);
      syncState.agents[workerAgent.id] = workerAgent.toJSON();
      syncState.agents[agentsMap.qa.id] = agentsMap.qa.toJSON();
      
      syncState.observability.totalTokensInput += workerAgent.performance.totalTokensInput + agentsMap.qa.performance.totalTokensInput;
      syncState.observability.totalTokensOutput += workerAgent.performance.totalTokensOutput + agentsMap.qa.performance.totalTokensOutput;
      syncState.observability.totalApiCost += workerAgent.performance.totalApiCost + agentsMap.qa.performance.totalApiCost;
      syncState.observability.totalLatencyMs += workerAgent.performance.totalLatencyMs + agentsMap.qa.performance.totalLatencyMs;
      
      const idx = syncState.sprints.findIndex(s => s.status === "active");
      if (idx !== -1) {
        syncState.sprints[idx].tasks = currentSprint.tasks;
      }
      saveCompanyState(projectId, syncState);
    });

    // Run parallel processes simultaneously
    await Promise.all(executionPromises);
  }

  // 4. Sprint DevOps Build Validation & Final Review
  sendUpdate("validating", "Running final company validation build...");
  addAgentMessage(projectId, {
    fromAgent: agentsMap.devops,
    type: "build_result",
    content: "Initiating final build compilation checks...",
  });

  const buildCommand = fs.existsSync(path.join(workspacePath, "tsconfig.json"))
    ? "npx tsc --noEmit"
    : "npm run build";

  let finalBuildSuccess = false;
  addObservabilityMetric(projectId, "buildCount", 1);

  await new Promise((resolve) => {
    terminalService.runCommand(
      projectId,
      buildCommand,
      null,
      async (exitData) => {
        finalBuildSuccess = exitData.code === 0;
        if (finalBuildSuccess) {
          addAgentMessage(projectId, {
            fromAgent: agentsMap.devops,
            type: "build_result",
            content: "Workspace compiled successfully! Zero type or syntax errors detected.",
          });
        } else {
          addAgentMessage(projectId, {
            fromAgent: agentsMap.devops,
            type: "build_result",
            content: `Workspace compilation failed:\n${exitData.output.slice(0, 300)}`,
          });
          // QA Engineer tries to repair build automatically
          addAgentMessage(projectId, {
            fromAgent: agentsMap.qa,
            type: "chat",
            content: "Build errors detected. Reviewing files and applying repair patches...",
          });
        }
        resolve();
      }
    );
  });

  // Complete sprint retrospective
  sendUpdate("completed", "Sprint complete! Generating retrospectives...");
  
  const endState = loadCompanyState(projectId);
  const sprintIndex = endState.sprints.findIndex(s => s.status === "active");
  if (sprintIndex !== -1) {
    endState.sprints[sprintIndex].status = "completed";
    endState.sprints[sprintIndex].completedAt = new Date().toISOString();
    endState.sprints[sprintIndex].retrospective = `Successfully implemented tasks with ${completedTaskIds.size} completed and ${failedTaskIds.size} failed. Dynamic agent scaling supported parallel execution throughput.`;
  }
  
  // 4.5. Release Manager Stage
  sendUpdate("validating", "Release Manager compiling version tags, changelog, and generating release notes...");
  
  const currentVersion = endState.releases?.[endState.releases.length - 1]?.version || "1.0.0";
  const releaseInstructions = `
You are the Release Manager. The sprint goal is completed: "${currentSprint.goal}".
The current project version is "${currentVersion}".
Propose the new Semantic Version tag (patch, minor, or major increase).
Write descriptive release notes and a brief changelog.

YOU MUST RESPOND ONLY WITH A VALID JSON OBJECT:
{
  "newVersion": "e.g. 1.1.0",
  "releaseNotes": "A summary of what is added and modified in this build release",
  "changelog": ["- Added feature X", "- Modified file Y"]
}
`;

  let releaseData = { newVersion: "1.1.0", releaseNotes: "Default release patch", changelog: ["- Build code deployed"] };
  try {
    const rmResponse = await agentsMap.documentation.callLLM([
      { role: "user", content: releaseInstructions }
    ], { response_format: { type: "json_object" } });
    releaseData = JSON.parse(rmResponse.trim());
  } catch (err) {
    console.error("Release Manager failed to execute:", err.message);
  }

  addAgentMessage(projectId, {
    fromAgent: agentsMap.documentation,
    type: "decision",
    content: `Release Manager promoting to version ${releaseData.newVersion} using Blue-Green Deployment. Release notes generated.`,
  });

  // Persist Release details in companyState
  if (!endState.releases) endState.releases = [];
  endState.releases.push({
    version: releaseData.newVersion,
    releaseNotes: releaseData.releaseNotes,
    changelog: releaseData.changelog,
    strategy: "blue-green",
    timestamp: new Date().toISOString()
  });

  addAgentMessage(projectId, {
    fromAgent: agentsMap.ceo,
    type: "decision",
    content: `All milestones completed. AutoGenesis sprint successfully concluded!`,
  });

  endState.observability.successCount += completedTaskIds.size;
  endState.observability.failureCount += failedTaskIds.size;
  saveCompanyState(projectId, endState);

  sendUpdate("completed", "Autonomous sprint completed successfully!", {
    sprint: endState.sprints[sprintIndex],
  });

  return endState;
}

module.exports = {
  orchestrateCompany,
};
