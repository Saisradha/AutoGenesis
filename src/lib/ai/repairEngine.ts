import { ProviderAccessError, checkProviderAccess } from "../../../backend/ai/providerAccessError";
/**
 * AutoGenesis — Self-Repair Loop Engine
 *
 * Implements Non-Negotiable Rule #13: "SELF-REPAIR LOOP"
 *
 * Workflow:
 * GENERATE → VALIDATE → FAIL? → SEND ACTUAL ERROR + CURRENT FILES TO LLM → REPAIR → REVALIDATE → PASS → COMPLETE
 *
 * - Bounded repair count (default: 2 attempts).
 * - Every repair is based on actual validation errors, not random regeneration.
 */

import { RequirementsSpec } from "./stackDetector";
import { GeneratedFile, GeneratedProjectResult, extractJsonPayload } from "./llmProvider";
import { validateGeneratedProject, ValidationResult } from "./codeValidator";

export interface RepairOptions {
  maxAttempts?: number;
  onProgress?: (attempt: number, message: string) => void;
  signal?: AbortSignal;
}

export interface RepairResult {
  success: boolean;
  project: GeneratedProjectResult;
  attemptsUsed: number;
  finalValidation: ValidationResult;
}

export async function runSelfRepairLoop(
  initialProject: GeneratedProjectResult,
  spec: RequirementsSpec,
  initialValidation: ValidationResult,
  options: RepairOptions = {}
): Promise<RepairResult> {
  let currentProject = initialProject;
  let currentValidation = initialValidation;
  const maxAttempts = options.maxAttempts ?? 2;
  let attempt = 0;

  if (currentValidation.valid) {
    return {
      success: true,
      project: currentProject,
      attemptsUsed: 0,
      finalValidation: currentValidation,
    };
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    // If no API key is available for repair, return current failed state
    return {
      success: false,
      project: currentProject,
      attemptsUsed: 0,
      finalValidation: currentValidation,
    };
  }

  while (!currentValidation.valid && attempt < maxAttempts) {
    attempt++;
    const errorDetails = currentValidation.issues.map((i) => `[${i.severity.toUpperCase()} ${i.code}] ${i.message}`).join("\n");
    options.onProgress?.(attempt, `Repair pass ${attempt}/${maxAttempts}: Addressing validation issues:\n${errorDetails}`);

    const existingFilesContext = currentProject.files
      .slice(0, 8)
      .map((f) => `### File: ${f.path}\n\`\`\`\n${f.content.slice(0, 2500)}\n\`\`\``)
      .join("\n\n");

    const repairPrompt = `You are AutoGenesis Self-Repair Engineer.
The previously generated project for target stack "${spec.language} (${spec.backend || spec.frontend || ""})" failed validation checks:

VALIDATION ERRORS:
${errorDetails}

CURRENT FILES SUMMARY:
${existingFilesContext}

MISSION:
Fix the identified errors strictly. Provide the necessary file modifications or additions to fulfill the user's stack and architecture requirement.
Output ONLY a single valid JSON object matching this schema:
{
  "explanation": "Summary of corrections applied",
  "files": [
    {
      "path": "path/to/repaired/or/new/file",
      "content": "Complete corrected content"
    }
  ]
}`;

    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        signal: options.signal || AbortSignal.timeout(35000),
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "https://autogenesis.app",
          "X-Title": "AutoGenesis Self-Repair Loop",
        },
        body: JSON.stringify({
          model: currentProject.modelUsed || process.env.AI_MODEL || "cohere/north-mini-code:free",
          messages: [
            { role: "system", content: "You are an automated code repair specialist. Return ONLY valid JSON." },
            { role: "user", content: repairPrompt },
          ],
          temperature: 0.1,
          max_tokens: 6000,
        }),
      });

      checkProviderAccess(res.status);
      if (!res.ok) {
        console.warn(`[SelfRepair] Attempt ${attempt} HTTP error: ${res.status}`);
        continue;
      }

      const data = await res.json();
      checkProviderAccess(data.error?.code);
      const rawText = data.choices?.[0]?.message?.content || "";
      const parsed = extractJsonPayload(rawText);

      if (parsed && Array.isArray(parsed.files) && parsed.files.length > 0) {
        // Merge repaired files into existing project
        const updatedFiles: GeneratedFile[] = [...currentProject.files];
        for (const rf of parsed.files) {
          if (!rf || typeof rf.path !== "string" || typeof rf.content !== "string") continue;
          const cleanPath = rf.path.replace(/^[/\\]+/, "").trim();
          const existingIdx = updatedFiles.findIndex((f) => f.path === cleanPath);
          if (existingIdx !== -1) {
            updatedFiles[existingIdx] = { path: cleanPath, content: rf.content };
          } else {
            updatedFiles.push({ path: cleanPath, content: rf.content });
          }
        }

        currentProject = {
          ...currentProject,
          files: updatedFiles,
        };

        // Revalidate
        currentValidation = validateGeneratedProject(spec, currentProject.files);
        if (currentValidation.valid) {
          options.onProgress?.(attempt, `Repair pass ${attempt} succeeded. Project passes validation.`);
          return {
            success: true,
            project: currentProject,
            attemptsUsed: attempt,
            finalValidation: currentValidation,
          };
        }
      }
    } catch (err: any) {
      if (err instanceof ProviderAccessError) throw err;
      console.warn(`[SelfRepair] Exception during repair attempt ${attempt}:`, err.message);
    }
  }

  return {
    success: currentValidation.valid,
    project: currentProject,
    attemptsUsed: attempt,
    finalValidation: currentValidation,
  };
}
