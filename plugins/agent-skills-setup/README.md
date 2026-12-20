# agent-skills-setup

Pick the model of each [Agent Skills](https://github.com/addyosmani/agent-skills) step and the folder of its documents, once, from a command.

Agent Skills deliberately sets neither a model nor a document folder: that choice belongs to you. This plugin applies your choice in every session, without copying anything into Agent Skills or into your repositories.

## What it does

| Setting | Effect |
|---|---|
| **Model per step** | When an Agent Skills step starts (`spec`, `plan`, `build`, `test`, `review`, `ship`), the requests of that turn use the model you picked for it. The status line shows `agent-skills · spec → opus` as information. |
| **Document folder** | The agent is told to write Agent Skills documents (spec, plans, task lists, decisions) under your folder instead of the repository root. |

There are **no defaults**. Until you configure it, the plugin changes nothing and shows one information line: `agent-skills-setup is not configured yet: run /agent-skills-setup`.

## Install

Agent Skills must be installed. Then:

```
/plugin marketplace add mekkiamiri/agent-skills-addons
/plugin install agent-skills-setup@agent-skills-addons
/reload-plugins
```

## Configure

Everything goes through one command; the plugin keeps your choices in its own store. You never write or keep a file.

```
/agent-skills-setup              menu
/agent-skills-setup models       pick the model of each step with the arrow keys
/agent-skills-setup folder       pick the document folder
/agent-skills-setup project      the same two questions, for the current project only
/agent-skills-setup show         effective settings, each tagged user, project or session
/agent-skills-setup reset        reset user settings, project settings, or both
```

The same works without questions, for scripts:

```
/agent-skills-setup models spec=opus plan=opus build=sonnet test=sonnet
/agent-skills-setup folder docs/agent-skills
/agent-skills-setup project models build=haiku
/agent-skills-setup models review=session     back to the session model
/agent-skills-setup reset project
```

- **Models:** an alias (`opus`, `sonnet`, `haiku`) or a full model id; `session` keeps the session's model for that step.
- **Folder:** a path relative to the repository; absolute paths and `..` are refused.
- **Project settings** replace only what they set; everything else comes from your user settings. They are kept on your machine, keyed by the project folder: nothing is written into the repository.

## How it works

| Event | What the plugin does |
|---|---|
| session start | registers the command; shows the "not configured" line when there is nothing to apply |
| skill prompt | recognises an Agent Skills step by its skill name, shows the step and its model |
| model request | uses the step's model for the requests of that turn |
| next message | clears the step and the status line |
| system prompt | adds the folder instruction when a folder is set |

## Develop

```
claude plugin test plugins/agent-skills-setup
claude plugin validate plugins/agent-skills-setup
```

## License

MIT
