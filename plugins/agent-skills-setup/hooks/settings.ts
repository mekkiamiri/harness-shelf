export const STEPS = ['spec', 'plan', 'build', 'test', 'review', 'ship'] as const
export type Step = (typeof STEPS)[number]

export const MODEL_CHOICES = ['opus', 'sonnet', 'haiku', 'session model'] as const

const SKILL_TO_STEP: Record<string, Step> = {
  'spec-driven-development': 'spec',
  'planning-and-task-breakdown': 'plan',
  'incremental-implementation': 'build',
  'test-driven-development': 'test',
  'code-review-and-quality': 'review',
  'shipping-and-launch': 'ship',
}

export type Models = Partial<Record<Step, string>>

export type Layer = {
  models?: Models
  folder?: string
}

export type Settings = Layer & {
  projects?: Record<string, Layer>
}

export type Source = 'user' | 'project' | 'session'

export type Effective = {
  models: Record<Step, { model: string | undefined; source: Source }>
  folder: { folder: string | undefined; source: Source }
}

export function stepOfSkill(skill: string): Step | undefined {
  const name = skill.includes(':') ? skill.slice(skill.lastIndexOf(':') + 1) : skill
  return Object.hasOwn(SKILL_TO_STEP, name) ? SKILL_TO_STEP[name] : undefined
}

function hasValues(layer: Layer | undefined): boolean {
  if (!layer) return false
  return Boolean(layer.folder) || Object.values(layer.models ?? {}).some(Boolean)
}

export function isConfigured(settings: Settings | undefined, root: string): boolean {
  if (!settings) return false
  return hasValues(settings) || hasValues(settings.projects?.[root])
}

export function effective(settings: Settings | undefined, root: string): Effective {
  const user = settings ?? {}
  const project = user.projects?.[root] ?? {}
  const models = {} as Effective['models']
  for (const step of STEPS) {
    if (project.models?.[step]) models[step] = { model: project.models[step], source: 'project' }
    else if (user.models?.[step]) models[step] = { model: user.models[step], source: 'user' }
    else models[step] = { model: undefined, source: 'session' }
  }
  const folder: Effective['folder'] = project.folder
    ? { folder: project.folder, source: 'project' }
    : user.folder
      ? { folder: user.folder, source: 'user' }
      : { folder: undefined, source: 'session' }
  return { models, folder }
}

export function normalizeModel(value: string): string | undefined {
  const model = value.trim()
  const lower = model.toLowerCase()
  if (!model || lower === 'session' || lower === 'session model') return undefined
  if (/\s/.test(model)) throw new Error(`"${model}" is not a model alias or id`)
  return ['opus', 'sonnet', 'haiku'].includes(lower) ? lower : model
}

export function normalizeFolder(value: string): string | undefined {
  const folder = value.trim().replace(/^\.\/+/, '').replace(/\/+$/, '')
  if (!folder) return undefined
  if (folder.startsWith('/') || /^[a-zA-Z]:[\\/]/.test(folder)) {
    throw new Error(`"${folder}" must be a path relative to the repository`)
  }
  if (folder.split(/[\\/]/).includes('..')) {
    throw new Error(`"${folder}" must stay inside the repository`)
  }
  return folder
}

export function statusText(step: Step, model: string | undefined): string {
  return `agent-skills · ${step} → ${model ?? 'session model'}`
}

export function folderSection(folder: string): string {
  return [
    `Agent Skills documents go under \`${folder}/\` in this repository, not at its root:`,
    `- the spec: \`${folder}/SPEC.md\`, and follow-up specs \`${folder}/SPEC-<change>.md\`;`,
    `- the capability map and module specs: \`${folder}/spec/\`;`,
    `- the plan and the task list: \`${folder}/tasks/plan.md\` and \`${folder}/tasks/todo.md\`;`,
    `- the decisions: \`${folder}/docs/decisions/\`.`,
    `When a skill names one of these paths, use its equivalent under \`${folder}/\`, to write as well as to read.`,
  ].join('\n')
}

export function withProject(settings: Settings, root: string, layer: Layer): Settings {
  return { ...settings, projects: { ...(settings.projects ?? {}), [root]: layer } }
}

export function withoutProject(settings: Settings, root: string): Settings {
  const projects = { ...(settings.projects ?? {}) }
  delete projects[root]
  return { ...settings, projects }
}

export function describe(settings: Settings | undefined, root: string): string {
  const here = effective(settings, root)
  const lines = [`agent-skills-setup · ${root || 'no project'}`]
  for (const step of STEPS) {
    const { model, source } = here.models[step]
    lines.push(`  ${step.padEnd(7)} ${(model ?? 'session model').padEnd(18)} (${source})`)
  }
  lines.push(`  folder  ${(here.folder.folder ?? 'repository root').padEnd(18)} (${here.folder.source})`)
  if (!isConfigured(settings, root)) {
    lines.push('', 'Not configured yet: run /agent-skills-setup models or /agent-skills-setup folder.')
  }
  return lines.join('\n')
}
