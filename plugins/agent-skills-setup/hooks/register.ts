import type { Register } from 'claude-code'
import {
  MODEL_CHOICES,
  STEPS,
  describe,
  effective,
  folderSection,
  isConfigured,
  normalizeFolder,
  normalizeModel,
  stepOfSkill,
  statusText,
  withProject,
  withoutProject,
  type Layer,
  type Models,
  type Settings,
  type Step,
} from './settings'

const COMMAND = 'agent-skills-setup'
const KEY = 'settings'
const SECTION_ID = 'agent-skills-setup:folder'
const NOT_CONFIGURED = `agent-skills-setup is not configured yet: run /${COMMAND}`
const MENU = ['show', 'models', 'folder', 'project'] as const

const active: { step?: Step; model?: string } = {}

async function rootOf($: any): Promise<string> {
  try {
    return String(await $.session.root())
  } catch {
    return ''
  }
}

async function load($: any): Promise<Settings> {
  return ((await $.store.get(KEY)) as Settings | undefined) ?? {}
}

async function save($: any, settings: Settings): Promise<void> {
  await $.store.set(KEY, settings)
}

function parseModels(words: string[]): Models {
  const models: Models = {}
  for (const word of words) {
    const [step = '', value = ''] = word.split('=')
    if (!(STEPS as readonly string[]).includes(step)) {
      throw new Error(`Unknown step "${step}": use ${STEPS.join(', ')}`)
    }
    models[step as Step] = normalizeModel(value)
  }
  return models
}

function mergeModels(current: Models | undefined, change: Models): Models {
  const merged: Models = { ...(current ?? {}) }
  for (const step of Object.keys(change) as Step[]) {
    if (change[step]) merged[step] = change[step]
    else delete merged[step]
  }
  return merged
}

async function askModels($: any, current: Models | undefined): Promise<Models> {
  const change: Models = {}
  for (const step of STEPS) {
    const now = current?.[step] ?? 'session model'
    const answer = await $.ui.ask(`Model for the ${step} step (now: ${now})?`, {
      header: step,
      options: [...MODEL_CHOICES],
    })
    change[step] = normalizeModel(String(answer))
  }
  return change
}

async function askFolder($: any, current: string | undefined): Promise<string | undefined> {
  const answer = String(
    await $.ui.ask(`Folder for Agent Skills documents (now: ${current ?? 'repository root'})? Type a relative path under Other.`, {
      header: 'folder',
      options: ['docs/agent-skills', 'repository root'],
    }),
  )
  return answer === 'repository root' ? undefined : normalizeFolder(answer)
}

function withModels(layer: Layer, change: Models): Layer {
  return { ...layer, models: mergeModels(layer.models, change) }
}

function withFolder(layer: Layer, folder: string | undefined): Layer {
  const next = { ...layer }
  if (folder) next.folder = folder
  else delete next.folder
  return next
}

async function changeLayer($: any, layer: Layer, words: string[]): Promise<Layer> {
  const [what, ...rest] = words
  if (what === 'models') return withModels(layer, rest.length ? parseModels(rest) : await askModels($, layer.models))
  if (what === 'folder') return withFolder(layer, rest.length ? normalizeFolder(rest.join(' ')) : await askFolder($, layer.folder))
  if (what === undefined) {
    const models = withModels(layer, await askModels($, layer.models))
    return withFolder(models, await askFolder($, layer.folder))
  }
  throw new Error(`Use: /${COMMAND} [project] models <step>=<model>... | folder <path>`)
}

async function configure($: any, words: string[], root: string, settings: Settings): Promise<string> {
  if (words[0] === 'project') {
    const layer = await changeLayer($, settings.projects?.[root] ?? {}, words.slice(1))
    await save($, withProject(settings, root, layer))
  } else {
    const { projects, ...user } = settings
    const layer = await changeLayer($, user, words)
    await save($, projects ? { ...layer, projects } : layer)
  }
  return describe(await load($), root)
}

async function reset($: any, which: string | undefined, root: string, settings: Settings): Promise<string> {
  const choice =
    which ?? String(await $.ui.ask('Reset which settings?', { header: 'reset', options: ['user', 'project', 'all'] }))
  if (choice === 'all') await save($, {})
  else if (choice === 'project') await save($, withoutProject(settings, root))
  else if (choice === 'user') await save($, settings.projects ? { projects: settings.projects } : {})
  else throw new Error(`Use: /${COMMAND} reset user | project | all`)
  return describe(await load($), root)
}

async function runCommand($: any, args: string): Promise<string> {
  const root = await rootOf($)
  const settings = await load($)
  let words = args.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) {
    words = [String(await $.ui.ask(`${COMMAND}: what do you want to do?`, { header: 'setup', options: [...MENU] }))]
  }
  const [action, ...rest] = words
  if (action === 'show') return describe(settings, root)
  if (action === 'reset') return reset($, rest[0], root, settings)
  if (action === 'models' || action === 'folder' || action === 'project') return configure($, words, root, settings)
  return `Use: /${COMMAND} show | models | folder | project | reset`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'agent-skills-setup',
      description: 'Pick the model of each Agent Skills step and the folder of its documents',
    })
    if (!isConfigured(await load($), await rootOf($))) {
      $.ui.toast(NOT_CONFIGURED, { place: 'bar', key: 'not-configured', timeoutMs: 8000 })
    }
    return next(e)
  })

  on('command.run', { command: 'agent-skills-setup' }, async ($, e) => {
    try {
      return { text: await runCommand($, e.args) }
    } catch (error) {
      return { text: error instanceof Error ? error.message : String(error) }
    }
  })

  on('prompt.submit', ($, e, next) => {
    if (active.step) {
      active.step = undefined
      active.model = undefined
      $.ui.status(undefined)
    }
    return next(e)
  })

  on('skill.prompt', async ($, e, next) => {
    const step = stepOfSkill(e.skill)
    if (step) {
      const here = effective(await load($), await rootOf($))
      active.step = step
      active.model = here.models[step].model
      $.ui.status(statusText(step, active.model))
    }
    return next(e)
  })

  on('turn.step', async function* ($, e, next) {
    return yield* next(active.model ? { ...e, model: active.model } : e)
  })

  on('prompt.compose', async ($, e, next) => {
    const result = await next(e)
    const folder = effective(await load($), await rootOf($)).folder.folder
    if (!folder) return result
    return { ...result, sections: [...result.sections, { id: SECTION_ID, text: folderSection(folder), scope: 'session' }] }
  })
}
