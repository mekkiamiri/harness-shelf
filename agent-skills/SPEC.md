# Spec: agent-skills-setup — V1

Status: approved (scope decided with the owner on 2026-12-20; remaining choices taken by the author and listed under Decisions)

## Objective

`agent-skills-setup` is a plugin that lets a developer tune how [Agent Skills](https://github.com/addyosmani/agent-skills) runs in their own environment, without copying anything into Agent Skills or into their repositories.

Agent Skills deliberately sets neither a model nor a document folder (see its guide on per-agent configuration): that choice belongs to the user. This plugin is one way to make that choice once, from the command line, and have it applied in every session.

V1 does two things:

1. **Model per step.** The developer picks the model used by each Agent Skills step (spec, plan, build, test, review, ship). When a step starts, the plugin switches the model for that step and shows the choice as a neutral information line, not as a warning.
2. **Document folder.** The developer picks where Agent Skills documents go (spec, plans, task lists, decisions) instead of the repository root. The plugin tells the agent at every session.

Users: developers who already use Agent Skills and want their own model and folder choices applied everywhere.

### User stories

- As a developer, I install the plugin and nothing changes until I configure it; one information line tells me how.
- As a developer, I run one command and pick the model of each step with the arrow keys; no file to write.
- As a developer, I pick a document folder with the same command.
- As a developer, I override the model or the folder for the current project only, without writing anything into the repository.
- As a developer, I see which model a step uses when it starts, as information.
- As a developer, I can show my current settings and reset them.

## Tech Stack

- Plugin for the agent CLI's plugin system, built on its mods API (`hooks/hooks.json` → `hooks/register.ts`).
- TypeScript, no runtime dependency.
- Settings kept with the mods API key-value store (`$.store`): a JSON file owned by the plugin under the CLI's own configuration directory. The developer never edits or creates a file.
- Marketplace: the public GitHub repository `mekkiamiri/harness-shelf`, the owner's marketplace for all his public plugins, with `.claude-plugin/marketplace.json`.

## Commands

```
Validate: claude plugin validate plugins/agent-skills-setup
Test:     claude plugin test plugins/agent-skills-setup
Install:  /plugin marketplace add mekkiamiri/harness-shelf
          /plugin install agent-skills-setup@harness-shelf
Use:      /agent-skills-setup            (menu: show, models, folder, project, reset)
```

## Project Structure

```
.claude-plugin/marketplace.json           → marketplace listing (one plugin in V1)
plugins/agent-skills-setup/
  .claude-plugin/plugin.json              → plugin manifest
  hooks/hooks.json                        → { "modules": ["./register.ts"] }
  hooks/register.ts                       → thin hooks: session.start, command.run, skill.prompt,
                                            prompt.submit, turn.step, prompt.compose
  hooks/settings.ts                       → pure logic: steps, settings resolution, messages
  hooks/settings.test.ts                  → unit tests of the pure logic
  hooks/register.test.ts                  → tests through the engine test kit
  README.md
agent-skills/SPEC.md                      → this spec
README.md, LICENSE (MIT), CHANGELOG.md
```

## Behaviour

### Steps

| Step | Agent Skills skill that starts it |
|---|---|
| spec | `spec-driven-development` |
| plan | `planning-and-task-breakdown` |
| build | `incremental-implementation` |
| test | `test-driven-development` |
| review | `code-review-and-quality` |
| ship | `shipping-and-launch` |

A skill is recognised by its name, with or without a plugin prefix (`agent-skills:spec-driven-development`). Any other skill is left alone.

### Settings

```json
{
  "models": { "spec": "opus", "plan": "opus", "build": "sonnet" },
  "folder": "docs/agent-skills",
  "projects": {
    "/abs/path/to/repo": { "models": { "build": "haiku" }, "folder": "specs" }
  }
}
```

- No defaults. A step without a model keeps the session's model. No folder means no folder instruction.
- Model values: an alias (`opus`, `sonnet`, `haiku`) or a full model id; `session` removes the step's model.
- Project override: for the current project root, each step model and the folder replace the user-level value; anything not overridden falls back to the user level.
- Folder: a relative path inside the repository, no `..`, no absolute path.

### Model switch

When a recognised step skill starts, the plugin remembers the step and its effective model. Every model request of the turn uses that model, until the developer's next message. The status line shows `agent-skills · <step> → <model>` (or `session model`). The line is cleared at the next message.

### Document folder

When a folder is set, the system prompt gets one section telling the agent to write Agent Skills documents under that folder: the spec (`SPEC.md`, `SPEC-<change>.md`), the capability map and module specs (`spec/`), the plan and task list (`tasks/plan.md`, `tasks/todo.md`), and decisions (`docs/decisions/`), each path kept relative inside the folder.

### Not configured

At session start, when neither user nor project settings exist, the plugin shows one information line on the notification bar: `agent-skills-setup is not configured yet: run /agent-skills-setup`. Nothing else changes.

### Command `/agent-skills-setup`

- no argument: menu (show, models, folder, project, reset);
- `show`: the effective settings for the current project, each value tagged `user`, `project` or `session`;
- `models`: for each step, pick `opus`, `sonnet`, `haiku` or `session model`, or type another id under "Other";
- `folder`: type the folder, or remove it;
- `project`: the same two questions, saved as the override of the current project;
- `reset`: remove the user settings, the current project override, or both.

## Code Style

```ts
export const STEPS = ['spec', 'plan', 'build', 'test', 'review', 'ship'] as const
export type Step = (typeof STEPS)[number]

export function stepOfSkill(skill: string): Step | undefined {
  const name = skill.includes(':') ? skill.slice(skill.lastIndexOf(':') + 1) : skill
  return SKILL_TO_STEP[name]
}
```

Small pure functions, named exports, no comments, no classes, English identifiers.

## Testing Strategy

- TDD: each behaviour starts with a failing test.
- `settings.test.ts`: step recognition, settings validation, user/project resolution, status text, prompt section, not-configured detection.
- `register.test.ts`: through `claude-code/testing`, the command answers (`show` on empty settings) and the session start notice.
- `claude plugin validate` clean.
- Manual check in a real session before publishing: model line shown, model switched (visible in the response metadata), folder section present.

## Boundaries

- Always: no file created or required in the developer's repositories; settings only through `$.store`; English in code and docs; information wording, never warning wording.
- Ask first: anything that changes Agent Skills behaviour beyond the model and the folder.
- Never: copy or modify Agent Skills content; ship defaults for models or folder; mention any company, team or internal tool; telemetry.

## Success Criteria

1. With no settings, a session shows exactly one information line and no model or prompt change.
2. After `/agent-skills-setup models` picks `opus` for spec, starting `/agent-skills:spec` switches the requests of that turn to `opus` and shows `agent-skills · spec → opus`.
3. A project override replaces only the overridden values for that project; another project keeps the user values.
4. With a folder set, the system prompt contains the folder section; without it, no section.
5. `show` tags each value with its source.
6. `reset` removes what it says and nothing else.
7. Tests pass, `claude plugin validate` is clean, and the marketplace installs the plugin from GitHub.

## Decisions

- Name: plugin `agent-skills-setup`, in the marketplace `harness-shelf`, which holds all the owner's public plugins (renamed from `agent-skills-addons` on 2026-12-21).
- Information display: the status line while a step runs, and one notification-bar line when not configured. The mods API has no severity level; these two surfaces are neutral.
- Project scope is kept in the same store, keyed by the project root, so nothing is written in the repository. A team cannot share settings through the repository in V1.

## Out of Scope (Deferred)

- Settings shared through a file in the repository (team settings) — V2, needs a design that keeps "no file required".
- Usage report (which model served each step) — V2.
- Rules injection (developer-written rules) — not planned.
- Other Agent Skills commands (code-simplify, webperf, a11y) as steps — V2, on request.

## Open Questions

- Does the owner want a different public name before the announcement?
- How to present the plugin to the Agent Skills maintainer: an issue or discussion pointing to the per-agent configuration guide, or a PR adding a link in that guide. To be decided after reading the repository's contribution rules.
