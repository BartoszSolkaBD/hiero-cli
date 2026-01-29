# Agentic Development Workflow

This workflow defines how AI agents should operate on this repository.

## Core Principles
- Use GitHub MCP for all GitHub actions (issues, PRs, comments, labels).
- Always search for existing issues before creating a new one.
- Keep issues and PRs concise, focused, and traceable to a single goal.

## Step 1: Intake
Developer provides a short description of the issue to work on.

## Step 2: Analyze and Draft Issue
1. Analyze the codebase to understand scope, constraints, and impacted areas.
2. Use GitHub MCP:
   - Call `get_me` first to confirm permissions and context.
   - Call `search_issues` first to avoid duplicates.
   - Call `list_issue_types` when required by the org.
3. Create a GitHub issue using the template in `agentic-development-guidelines/ISSUE_TEMPLATE.md`.
4. Include:
   - Clear summary and acceptance criteria.
   - Proposed approach based on actual code analysis.
   - Initial test plan and risk notes.

## Step 3: Review and Greenlight
Developer reviews the issue, iterates on it, and gives explicit approval to proceed.

## Step 4: Implementation
1. Create a branch with a descriptive name (example: `agent/<issue-id>-short-title`).
2. Implement the change with minimal, targeted edits.
3. Add or update tests as defined in the issue.
4. Run relevant checks when feasible (tests, lint).

## Step 5: Pull Request
1. Create a PR using GitHub MCP and reference the issue (example: "Closes #123").
2. Use the template in `agentic-development-guidelines/PULL_REQUEST_TEMPLATE.md`.
3. Provide a clear summary, testing evidence, and risk notes.

## Step 6: Iterate
Respond to review comments, update the PR as needed, and keep the issue/PR in sync.
