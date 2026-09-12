<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# CONTINUOUS GITHUB COMMIT & PUSH REQUIREMENT

From this point onward, **EVERY change made to the AutoGenesis project must be committed and pushed to GitHub immediately.**

This is a strict project requirement.

## 1. PUSH EVERY CHANGE
After completing **any** change, no matter how small, you MUST:
1. Check the files that were modified (`git status`).
2. Review the changes (`git diff`).
3. Run the relevant validation/test/lint/type-check commands.
4. Stage the changes (`git add <files>`).
5. Create a Git commit (`git commit -m "..."`).
6. Push the commit to the GitHub remote repository (`git push`).
7. Verify that the push completed successfully.

Do NOT wait until an entire feature or phase is completed.
Even small changes must be committed separately when they represent a distinct development step.

Examples:
* Adding or modifying a component
* Fixing typos / UI text changes / styling updates
* Adding validation / fixing bugs
* Updating APIs / prompt / agent logic / database logic
* Adding/deleting files / updating config / docs / README / env templates
* Improving error handling / refactoring code / adding or fixing tests / updating dependencies

## 2. DO NOT BATCH UNRELATED CHANGES
* Do NOT accumulate many unrelated changes and push them together.
* Prefer small, logical commits with distinct development steps.

## 3. COMMIT MESSAGE FORMAT
Use clear conventional commit messages:
* `feat: ...`
* `fix: ...`
* `refactor: ...`
* `style: ...`
* `test: ...`
* `docs: ...`
* `chore: ...`
* `config: ...`

Never use meaningless commit messages (e.g. `update`, `changes`, `final`, `done`, `testing`, `new`, `work`, `asdf`).

## 4. ALWAYS CHECK GIT STATUS
* Before committing, run `git status` and `git diff` when necessary.
* Never commit secrets, `.env`, `.env.local`, API keys, passwords, tokens, credentials, build artifacts, temporary files, or `node_modules`.

## 5. VALIDATE BEFORE PUSHING
Run appropriate checks (e.g., `npm run lint`, `npm run build`, `npm test` when relevant) before every push.
Do NOT knowingly push broken code. If validation fails, fix the issue and commit appropriately.

## 6. PUSH IMMEDIATELY
* Run `git push` immediately after committing.
* Do not leave commits sitting locally unless GitHub is temporarily unavailable.

## 7. NEVER RESET OR DELETE HISTORY
* Do NOT use destructive commands (`git reset --hard`, `git push --force`, `git push --force-with-lease`) unless explicitly instructed by the user.
* Protect existing Git history.

## 8. KEEP GITHUB HISTORY GRANULAR
* Workflow: `Change → Validate → Commit → Push`
* Every genuine development step should be visible in GitHub history.

## 9. AFTER EACH CHANGE, REPORT
After successfully pushing a change, report:
```text
GitHub Update:
- Change: <what was changed>
- Commit: <commit message>
- Status: Successfully pushed
```

## 10. MANDATORY IN ALL FUTURE PHASES
* Active for the entire AutoGenesis development lifecycle.
* Commit and push are pre-approved by the user. Do not ask for confirmation before pushing normal development changes.

## 11. END-OF-TASK CONTRIBUTION SUMMARY
At the end of every task, show:
* Number of commits created
* Commit messages
* Whether each push succeeded
* Current branch
* Final git status
* Latest commit hash
