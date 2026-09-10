const path = require("path");
const fs = require("fs");
const Agent = require("./agent");
const EventBus = require("./eventBus");
const { loadCompanyState, saveCompanyState, addAgentMessage, updateSharedMemory, addObservabilityMetric } = require("./memory");
const { computeDiff, computeDiffStats } = require("../editor");
const { readFileContent } = require("../context");
const aiPatcher = require("../patcher");
const terminalService = require("../../services/terminal");

const WORKSPACES_DIR = path.join(__dirname, "..", "..", "workspaces");

const EventEmitter = require("events");
const approvalEmitter = new EventEmitter();

/**
 * Helper to check if proposed changes or task require human approval.
 */
function checkApprovalRequirement(task, proposedChanges = []) {
  // 1. Check for file deletions
  const hasDelete = proposedChanges.some(c => c.action === "delete");
  if (hasDelete) {
    return { required: true, type: "delete_file", desc: "Deleting project files" };
  }

  // 2. Check for database migrations
  const hasMigration = proposedChanges.some(c => c.path.includes("supabase/migrations") || c.path.endsWith(".sql"));
  if (hasMigration) {
    return { required: true, type: "db_migration", desc: "Applying database schema migrations" };
  }

  // 3. Check for dependency upgrades
  const hasDepUpgrade = proposedChanges.some(c => c.path === "package.json");
  if (hasDepUpgrade) {
    return { required: true, type: "dependency_upgrade", desc: "Modifying project package dependencies" };
  }

  // 4. Check for production deployment
  const isProdDeploy = task.title.toLowerCase().includes("deploy") || task.description.toLowerCase().includes("production");
  if (isProdDeploy) {
    return { required: true, type: "production_deploy", desc: "Executing production deployment" };
  }

  // 5. Check for secret changes
  const isSecretChange = task.title.toLowerCase().includes("secret") || task.title.toLowerCase().includes("env") || task.description.toLowerCase().includes("credentials");
  if (isSecretChange) {
    return { required: true, type: "secret_change", desc: "Modifying environment variables or credentials" };
  }

  return { required: false };
}

/**
 * Notify waiting orchestration of approval decision.
 */
function notifyApproval(approvalId, decision) {
  approvalEmitter.emit(`approval:${approvalId}`, decision);
}

/**
 * Poll state for human approval decision with immediate event-driven resolution.
 */
async function waitForApproval(projectId, approvalId, bus) {
  return new Promise((resolve) => {
    let resolved = false;
    let fallbackPoll = null;

    const cleanup = () => {
      resolved = true;
      approvalEmitter.off(`approval:${approvalId}`, onDecision);
      if (fallbackPoll) clearInterval(fallbackPoll);
    };

    const onDecision = (decision) => {
      if (resolved) return;
      cleanup();
      resolve(decision === "approved");
    };

    approvalEmitter.once(`approval:${approvalId}`, onDecision);

    // Initial check
    try {
      const state = loadCompanyState(projectId);
      const approval = state.pendingApprovals?.find(a => a.id === approvalId);
      if (approval) {
        if (approval.status === "approved") {
          cleanup();
          return resolve(true);
        }
        if (approval.status === "rejected") {
          cleanup();
          return resolve(false);
        }
      }
    } catch (e) {}

    // Polling fallback every 250ms (up to 10 minutes: 2400 * 250ms)
    let attempts = 0;
    fallbackPoll = setInterval(() => {
      if (resolved) return;
      attempts++;
      if (attempts > 2400) {
        cleanup();
        return resolve(false);
      }
      try {
        const s = loadCompanyState(projectId);
        const app = s.pendingApprovals?.find(a => a.id === approvalId);
        if (!app) {
          cleanup();
          return resolve(false);
        }
        if (app.status === "approved") {
          cleanup();
          return resolve(true);
        }
        if (app.status === "rejected") {
          cleanup();
          return resolve(false);
        }
      } catch (e) {
        // tolerate brief file lock during concurrent write
      }
    }, 250);
  });
}

/**
 * Main company orchestrator that coordinates sprints, parallel execution, QA code reviews, and observability.
 */
async function orchestrateCompany(projectId, prompt, sseCallback) {
  const companyState = loadCompanyState(projectId);
  const workspacePath = path.join(WORKSPACES_DIR, projectId);

  // Initialize event bus
  const bus = new EventBus(projectId, sseCallback);

  const sendUpdate = (stage, message, data = {}) => {
    if (sseCallback) {
      sseCallback(stage, message, data);
    }
  };

  sendUpdate("initializing", "Spawning AI software company agent workforce...");

  // 1. Spawning 12 Specialized Agents
  const baseRoles = [
    { id: "ceo", name: "Sarah (CEO)", role: "ceo", dependencies: ["pm"] },
    { id: "pm", name: "Peter (PM)", role: "pm", dependencies: ["architect"] },
    { id: "architect", name: "Alice (System Architect)", role: "architect", dependencies: ["database", "backend"] },
    { id: "frontend", name: "Frank (Frontend Engineer)", role: "frontend", dependencies: [] },
    { id: "backend", name: "Bob (Backend Engineer)", role: "backend", dependencies: ["database"] },
    { id: "database", name: "Diana (Database Engineer)", role: "database", dependencies: [] },
    { id: "ai", name: "Arthur (AI Engineer)", role: "ai", dependencies: [] },
    { id: "devops", name: "David (DevOps Engineer)", role: "devops", dependencies: ["frontend", "backend"] },
    { id: "qa", name: "Quinn (QA Engineer)", role: "qa", dependencies: ["frontend", "backend"] },
    { id: "security", name: "Sam (Security Engineer)", role: "security", dependencies: [] },
    { id: "reviewer", name: "Claire (Code Reviewer)", role: "reviewer", dependencies: [] },
    { id: "documentation", name: "Dan (Documentation Writer)", role: "documentation", dependencies: [] },
  ];

  const agentsMap = {};
  baseRoles.forEach(role => {
    const existing = companyState.agents[role.id];
    agentsMap[role.id] = new Agent({
      ...role,
      status: "idle",
      taskQueue: [],
      currentTaskId: null,
      filesOwned: existing ? existing.filesOwned : [],
      dependencies: role.dependencies,
      confidenceScore: existing ? existing.confidenceScore : 95,
      executionLogs: existing ? existing.executionLogs : [],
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

  bus.publish("TaskCreated", "ceo", "Sarah (CEO)", { message: `CEO initialized goal: "${prompt}"` });

  // 1.5. CEO Strategic Roadmap & Vision Planning
  sendUpdate("planning", "Sarah (CEO) is planning roadmap goals and assessing risks...");
  
  // Inject Shared Knowledge Graph
  const sharedMemory = companyState.sharedMemory;
  const graphContext = `
=== SHARED PROJECT KNOWLEDGE GRAPH ===
Requirements: ${sharedMemory.requirements || "None"}
Architecture: ${sharedMemory.architecture || "None"}
APIs: ${sharedMemory.apis || "None"}
Components: ${sharedMemory.components || "None"}
Database: ${sharedMemory.database || "None"}
Design System: ${sharedMemory.designSystem || "None"}
Coding Standards: ${sharedMemory.codingStandards || "None"}
Previous Decisions: ${JSON.stringify(sharedMemory.previousDecisions || [])}
Known Bugs: ${JSON.stringify(sharedMemory.knownBugs || [])}
Completed Tasks: ${JSON.stringify(sharedMemory.completedTasks || [])}
`;

  const ceoInstructions = `
You are the CEO. Analyze this high-level project request: "${prompt}".
Knowledge context: ${graphContext}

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

  // Persist CEO roadmap in companyState
  const freshStateWithRoadmap = loadCompanyState(projectId);
  freshStateWithRoadmap.roadmap = freshStateWithRoadmap.roadmap || [];
  freshStateWithRoadmap.roadmap.push({
    id: `rm-${Date.now()}`,
    goals: ceoRoadmap.quarterlyGoals,
    milestones: ceoRoadmap.milestones,
    budgetEstimation: ceoRoadmap.budgetEstimationTotal,
    risk: ceoRoadmap.riskAssessment,
    timestamp: new Date().toISOString()
  });
  saveCompanyState(projectId, freshStateWithRoadmap);

  bus.publish("TaskStarted", "pm", "Peter (PM)", { message: "PM starting competitor analysis and backlog grooming..." });

  // 1.6 PM Competitor analysis & Product Backlog Stage
  sendUpdate("planning", "Peter (PM) is analyzing competitors and user stories...");
  const pmBacklogInstructions = `
You are the PM. Given the project request: "${prompt}" and the CEO roadmap: ${JSON.stringify(ceoRoadmap)}.
Knowledge context: ${graphContext}

Conduct a quick competitor analysis and create a prioritized backlog of 2-3 detailed user stories.

YOU MUST RESPOND ONLY WITH A VALID JSON OBJECT:
{
  "competitorAnalysis": "Summary of competitors",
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
  freshStateWithBacklog.sharedMemory.architecture = `Competitors: ${pmProductBacklog.competitorAnalysis}. ` + (freshStateWithBacklog.sharedMemory.architecture || "");
  saveCompanyState(projectId, freshStateWithBacklog);

  // 2. Sprint Planning
  sendUpdate("planning", "CEO and Project Manager starting Sprint Planning...");
  
  // Call PM Agent to break prompt into tasks with dependencies
  const pmInstructions = `
You are the PM. Analyze this user request: "${prompt}".
Knowledge context: ${graphContext}

Break this down into 3-6 specific tasks that can be performed to build this project.
Identify dependencies for each task (e.g. database schema task must be completed before backend API task, backend API before frontend UI, etc.).
Assign roles strictly from: pm, architect, frontend, backend, database, ai, devops, qa, security, reviewer, documentation.

YOU MUST RESPOND ONLY WITH A VALID JSON OBJECT:
{
  "sprintGoal": "Summarize the sprint's focus in one sentence",
  "tasks": [
    {
      "id": "task_1",
      "title": "Short title",
      "description": "Detail what needs to be built",
      "assignedRole": "frontend" | "backend" | "database" | "ai" | "devops" | "qa" | "security" | "reviewer" | "documentation",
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

  // Update shared project memory
  updateSharedMemory(projectId, "requirements", prompt);
  updateSharedMemory(projectId, "pendingWork", sprintPlan.tasks.map(t => t.title));
  
  // Persist sprint details
  const currentSprint = {
    id: `sprint-${Date.now()}`,
    goal: sprintPlan.sprintGoal,
    status: "active",
    tasks: sprintPlan.tasks.map(t => ({ ...t, status: "pending", retries: 0 })),
    startedAt: new Date().toISOString(),
    completedAt: null,
  };
  
  const freshState = loadCompanyState(projectId);
  freshState.sprints = freshState.sprints || [];
  freshState.sprints.push(currentSprint);
  saveCompanyState(projectId, freshState);

  sprintPlan.tasks.forEach(t => {
    bus.publish("TaskCreated", "pm", "Peter (PM)", {
      message: `Created task "${t.title}" assigned to ${t.assignedRole}`,
      task: t
    });
  });

  // 3. Parallel Execution Loop
  sendUpdate("executing", "Starting execution of parallel sprint tasks...", {
    tasks: currentSprint.tasks,
  });

  const completedTaskIds = new Set();
  const failedTaskIds = new Set();
  const taskRetryLimits = 2; // Up to 2 retries

  while (completedTaskIds.size + failedTaskIds.size < currentSprint.tasks.length) {
    // Find all tasks that are currently "pending" and whose dependencies are completely satisfied
    const readyTasks = currentSprint.tasks.filter(t => {
      if (t.status !== "pending") return false;
      return t.dependencies.every(depId => completedTaskIds.has(depId));
    });

    if (readyTasks.length === 0) {
      const runningCount = currentSprint.tasks.filter(t => t.status === "running" || t.status === "awaiting_approval").length;
      if (runningCount === 0) {
        // Circular dependency or deadlock
        console.error("Circular dependencies or deadlocks detected! Aborting orchestrator loop.");
        currentSprint.tasks.forEach(t => {
          if (t.status === "pending") {
            t.status = "failed";
            failedTaskIds.add(t.id);
            bus.publish("TaskCompleted", "pm", "Peter (PM)", { message: `Task "${t.title}" aborted due to deadlock.`, success: false });
          }
        });
        
        const stateObj = loadCompanyState(projectId);
        const sprintIdx = stateObj.sprints.findIndex(s => s.status === "active");
        if (sprintIdx !== -1) {
          stateObj.sprints[sprintIdx].tasks = currentSprint.tasks;
        }
        saveCompanyState(projectId, stateObj);
        break;
      }
      // Wait for active tasks
      await new Promise(resolve => setTimeout(resolve, 1500));
      continue;
    }

    sendUpdate("executing", `Dispatching ${readyTasks.length} parallel task(s)...`, {
      tasks: currentSprint.tasks,
    });

    const executionPromises = readyTasks.map(async (task) => {
      const workerAgent = agentsMap[task.assignedRole] || agentsMap.frontend;
      
      task.status = "running";
      workerAgent.status = "coding";
      workerAgent.currentTaskId = task.id;
      
      // Update state
      let stateObj = loadCompanyState(projectId);
      stateObj.agents[workerAgent.id] = workerAgent.toJSON();
      let sprintIdx = stateObj.sprints.findIndex(s => s.status === "active");
      if (sprintIdx !== -1) stateObj.sprints[sprintIdx].tasks = currentSprint.tasks;
      saveCompanyState(projectId, stateObj);

      bus.publish("TaskAssigned", "pm", "Peter (PM)", {
        message: `Task "${task.title}" assigned to ${workerAgent.name}`,
        taskId: task.id,
        agentId: workerAgent.id
      });

      bus.publish("TaskStarted", workerAgent.id, workerAgent.name, {
        message: `Agent ${workerAgent.name} started working on "${task.title}"`,
        taskId: task.id
      });

      let taskSuccess = false;
      let reviewApproved = false;
      let proposedChanges = [];
      let explanation = "";
      let attempt = 0;

      // Outer retry loop
      while (!reviewApproved && attempt <= taskRetryLimits) {
        attempt++;
        task.retries = attempt - 1;
        
        try {
          // Read current files context
          let filesContext = "";
          task.filesToEdit.forEach(fp => {
            const content = readFileContent(workspacePath, fp);
            if (content !== null) {
              filesContext += `\n--- Content of ${fp} ---\n${content}\n`;
            }
          });

          // Query shared knowledge graph dynamically
          const freshMemoryState = loadCompanyState(projectId);
          const currentGraph = freshMemoryState.sharedMemory;
          const currentGraphContext = `
=== SHARED PROJECT KNOWLEDGE GRAPH ===
Requirements: ${currentGraph.requirements || "None"}
Architecture: ${currentGraph.architecture || "None"}
APIs: ${currentGraph.apis || "None"}
Components: ${currentGraph.components || "None"}
Database: ${currentGraph.database || "None"}
Design System: ${currentGraph.designSystem || "None"}
Coding Standards: ${currentGraph.codingStandards || "None"}
Previous Decisions: ${JSON.stringify(currentGraph.previousDecisions || [])}
Known Bugs: ${JSON.stringify(currentGraph.knownBugs || [])}
Completed Tasks: ${JSON.stringify(currentGraph.completedTasks || [])}
`;

          const codePrompt = `
Sprint Goal: ${currentSprint.goal}
Task: ${task.title}
Description: ${task.description}
Files to Modify/Create: ${JSON.stringify(task.filesToEdit)}
Attempt: ${attempt}

=== SHARED PROJECT KNOWLEDGE GRAPH ===
${currentGraphContext}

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

          // Check if any approval is required
          const approvalReq = checkApprovalRequirement(task, proposedChanges);
          if (approvalReq.required) {
            workerAgent.status = "awaiting_approval";
            task.status = "awaiting_approval";
            
            const approvalId = `appr-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
            const pendingApproval = {
              id: approvalId,
              type: approvalReq.type,
              taskId: task.id,
              agentId: workerAgent.id,
              description: `Task "${task.title}" requires approval for: ${approvalReq.desc}`,
              details: {
                files: proposedChanges.map(c => ({ path: c.path, action: c.action, stats: c.stats })),
                commands: task.commands || []
              },
              status: "pending",
              createdAt: new Date().toISOString()
            };

            // Write approval request to state
            stateObj = loadCompanyState(projectId);
            stateObj.pendingApprovals = stateObj.pendingApprovals || [];
            stateObj.pendingApprovals.push(pendingApproval);
            stateObj.agents[workerAgent.id] = workerAgent.toJSON();
            sprintIdx = stateObj.sprints.findIndex(s => s.status === "active");
            if (sprintIdx !== -1) stateObj.sprints[sprintIdx].tasks = currentSprint.tasks;
            saveCompanyState(projectId, stateObj);

            bus.publish("NeedApproval", workerAgent.id, workerAgent.name, {
              message: `Approval requested for ${approvalReq.desc}`,
              approvalId,
              approvalType: approvalReq.type,
              taskId: task.id
            });

            // Wait for human decision
            const approved = await waitForApproval(projectId, approvalId, bus);

            // Clean up approval list
            stateObj = loadCompanyState(projectId);
            stateObj.pendingApprovals = stateObj.pendingApprovals.filter(a => a.id !== approvalId);
            saveCompanyState(projectId, stateObj);

            if (!approved) {
              bus.publish("BugFound", "user", "Human User", {
                message: `User REJECTED proposed changes for task "${task.title}".`,
                taskId: task.id
              });
              workerAgent.status = "failed";
              workerAgent.confidenceScore = Math.max(50, workerAgent.confidenceScore - 5);
              throw new Error("User rejected proposed changes.");
            }

            // Restore worker status to coding
            workerAgent.status = "coding";
            task.status = "running";
          }

          // Code Review Stage
          workerAgent.status = "reviewing";
          bus.publish("NeedReview", workerAgent.id, workerAgent.name, {
            message: `Task "${task.title}" submitted for code review.`,
            taskId: task.id
          });

          const reviewerAgent = agentsMap.reviewer || agentsMap.qa;
          reviewerAgent.status = "reviewing";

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
          reviewerAgent.status = "idle";

          if (reviewApproved) {
            bus.publish("NeedReview", reviewerAgent.id, reviewerAgent.name, {
              message: `Code Review APPROVED for task "${task.title}": ${parsedReview.feedback}`,
              taskId: task.id
            });
            workerAgent.learn(task.title, true, parsedReview.feedback);
            taskSuccess = true;
          } else {
            bus.publish("BugFound", reviewerAgent.id, reviewerAgent.name, {
              message: `Code Review REJECTED for task "${task.title}": ${parsedReview.feedback}`,
              taskId: task.id
            });
            workerAgent.learn(task.title, false, parsedReview.feedback);
          }
        } catch (err) {
          console.error(`Task execution error on ${task.title} (attempt ${attempt}):`, err.message);
          workerAgent.logAction("execution_error", err.message);
        }
      }

      // Merge and Apply Changes on Approval
      if (taskSuccess && proposedChanges.length > 0) {
        try {
          // Write proposed files to disk
          aiPatcher.applyChangesToDisk(projectId, proposedChanges);
          task.status = "completed";
          completedTaskIds.add(task.id);

          // Update agent's filesOwned list (without duplicates)
          proposedChanges.forEach(c => {
            if (!workerAgent.filesOwned.includes(c.path)) {
              workerAgent.filesOwned.push(c.path);
            }
          });

          // Update Shared Knowledge Graph with details of this successful completion
          const graphState = loadCompanyState(projectId);
          if (!graphState.sharedMemory.completedTasks) graphState.sharedMemory.completedTasks = [];
          graphState.sharedMemory.completedTasks.push(task.title);
          
          // Map component updates based on role
          if (task.assignedRole === "frontend") {
            graphState.sharedMemory.components = (graphState.sharedMemory.components || "") + `\n- Built ${proposedChanges.map(c => c.path).join(", ")}`;
          } else if (task.assignedRole === "backend") {
            graphState.sharedMemory.apis = (graphState.sharedMemory.apis || "") + `\n- Implemented API features in ${proposedChanges.map(c => c.path).join(", ")}`;
          } else if (task.assignedRole === "database") {
            graphState.sharedMemory.database = (graphState.sharedMemory.database || "") + `\n- Configured Database in ${proposedChanges.map(c => c.path).join(", ")}`;
          } else if (task.assignedRole === "architect") {
            graphState.sharedMemory.architecture = (graphState.sharedMemory.architecture || "") + `\n- Updated system architecture layout in ${proposedChanges.map(c => c.path).join(", ")}`;
          }
          saveCompanyState(projectId, graphState);

          bus.publish("TaskCompleted", workerAgent.id, workerAgent.name, {
            message: `Task "${task.title}" successfully completed and merged!`,
            taskId: task.id,
            success: true
          });
        } catch (e) {
          console.error("Failed to write task modifications:", e);
          task.status = "failed";
          failedTaskIds.add(task.id);
          bus.publish("TaskCompleted", workerAgent.id, workerAgent.name, {
            message: `Task "${task.title}" failed to write disk updates.`,
            taskId: task.id,
            success: false
          });
        }
      } else {
        task.status = "failed";
        failedTaskIds.add(task.id);
        bus.publish("TaskCompleted", workerAgent.id, workerAgent.name, {
          message: `Task "${task.title}" failed review attempts and is marked failed.`,
          taskId: task.id,
          success: false
        });
      }

      // Reset agent statuses
      workerAgent.status = "idle";
      workerAgent.currentTaskId = null;

      // Sync aggregate metrics
      const syncState = loadCompanyState(projectId);
      syncState.agents[workerAgent.id] = workerAgent.toJSON();
      syncState.agents[agentsMap.reviewer.id] = agentsMap.reviewer.toJSON();
      
      syncState.observability.totalTokensInput += workerAgent.performance.totalTokensInput + agentsMap.reviewer.performance.totalTokensInput;
      syncState.observability.totalTokensOutput += workerAgent.performance.totalTokensOutput + agentsMap.reviewer.performance.totalTokensOutput;
      syncState.observability.totalApiCost += workerAgent.performance.totalApiCost + agentsMap.reviewer.performance.totalApiCost;
      syncState.observability.totalLatencyMs += workerAgent.performance.totalLatencyMs + agentsMap.reviewer.performance.totalLatencyMs;
      
      const idx = syncState.sprints.findIndex(s => s.status === "active");
      if (idx !== -1) {
        syncState.sprints[idx].tasks = currentSprint.tasks;
      }
      saveCompanyState(projectId, syncState);
    });

    // Run parallel processes simultaneously
    await Promise.all(executionPromises);
  }

  // 4. Sprint DevOps Build Validation
  sendUpdate("validating", "Running final company validation build...");
  bus.publish("DeployStarted", "devops", "David (DevOps)", { message: "Running compiler checks..." });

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
          bus.publish("DeploySucceeded", "devops", "David (DevOps)", { message: "Build compiled successfully!" });
        } else {
          bus.publish("BugFound", "devops", "David (DevOps)", { message: `Compiler check failed:\n${exitData.output.slice(0, 300)}` });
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
    endState.sprints[sprintIndex].retrospective = `Sprint completed. ${completedTaskIds.size} tasks succeeded, ${failedTaskIds.size} failed. Internal Event Bus coordinated communication.`;
  }
  
  // 4.5. Release Manager Stage
  sendUpdate("validating", "Release Manager compiling version tags, changelog, and generating release notes...");
  
  const currentVersion = endState.releases?.[endState.releases.length - 1]?.version || "1.0.0";
  const releaseInstructions = `
You are the Documentation Writer. The sprint goal is completed: "${currentSprint.goal}".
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

  // Persist Release details in companyState
  if (!endState.releases) endState.releases = [];
  endState.releases.push({
    version: releaseData.newVersion,
    releaseNotes: releaseData.releaseNotes,
    changelog: releaseData.changelog,
    strategy: "blue-green",
    timestamp: new Date().toISOString()
  });

  endState.observability.successCount += completedTaskIds.size;
  endState.observability.failureCount += failedTaskIds.size;
  saveCompanyState(projectId, endState);

  bus.publish("TaskCompleted", "ceo", "Sarah (CEO)", { message: `All milestones completed! AutoGenesis sprint concluded successfully.` });

  sendUpdate("completed", "Autonomous sprint completed successfully!", {
    sprint: endState.sprints[sprintIndex],
  });

  return endState;
}

module.exports = {
  orchestrateCompany,
  notifyApproval,
  checkApprovalRequirement,
};
