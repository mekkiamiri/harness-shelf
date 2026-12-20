import { expect, test } from 'claude-code/testing'
import {
  effective,
  folderSection,
  isConfigured,
  normalizeFolder,
  normalizeModel,
  stepOfSkill,
  statusText,
  withProject,
  withoutProject,
  type Settings,
} from './settings'

const ROOT = '/work/app'

test('recognises the six Agent Skills steps, with or without a plugin prefix', async () => {
  expect(stepOfSkill('spec-driven-development')).toBe('spec')
  expect(stepOfSkill('agent-skills:planning-and-task-breakdown')).toBe('plan')
  expect(stepOfSkill('agent-skills:incremental-implementation')).toBe('build')
  expect(stepOfSkill('test-driven-development')).toBe('test')
  expect(stepOfSkill('agent-skills:code-review-and-quality')).toBe('review')
  expect(stepOfSkill('shipping-and-launch')).toBe('ship')
})

test('leaves any other skill alone', async () => {
  expect(stepOfSkill('commit')).toBeUndefined()
  expect(stepOfSkill('agent-skills:code-simplification')).toBeUndefined()
  expect(stepOfSkill('other:spec-driven-development-extra')).toBeUndefined()
})

test('nothing is configured on an empty store', async () => {
  expect(isConfigured(undefined, ROOT)).toBe(false)
  expect(isConfigured({}, ROOT)).toBe(false)
  expect(isConfigured({ models: {} }, ROOT)).toBe(false)
  expect(isConfigured({ projects: { '/other': { folder: 'docs' } } }, ROOT)).toBe(false)
})

test('a user model, a user folder or a project override counts as configured', async () => {
  expect(isConfigured({ models: { spec: 'opus' } }, ROOT)).toBe(true)
  expect(isConfigured({ folder: 'docs/agent-skills' }, ROOT)).toBe(true)
  expect(isConfigured({ projects: { [ROOT]: { models: { build: 'haiku' } } } }, ROOT)).toBe(true)
})

test('a project override replaces only what it sets', async () => {
  const settings: Settings = {
    models: { spec: 'opus', build: 'sonnet' },
    folder: 'docs/agent-skills',
    projects: { [ROOT]: { models: { build: 'haiku' } } },
  }
  const here = effective(settings, ROOT)
  expect(here.models.spec).toEqual({ model: 'opus', source: 'user' })
  expect(here.models.build).toEqual({ model: 'haiku', source: 'project' })
  expect(here.models.test).toEqual({ model: undefined, source: 'session' })
  expect(here.folder).toEqual({ folder: 'docs/agent-skills', source: 'user' })
  expect(effective(settings, '/other').models.build).toEqual({ model: 'sonnet', source: 'user' })
})

test('a project folder replaces the user folder', async () => {
  const here = effective({ folder: 'docs', projects: { [ROOT]: { folder: 'specs' } } }, ROOT)
  expect(here.folder).toEqual({ folder: 'specs', source: 'project' })
})

test('models are aliases or ids, session removes the choice', async () => {
  expect(normalizeModel(' Opus ')).toBe('opus')
  expect(normalizeModel('claude-sonnet-5-5')).toBe('claude-sonnet-5-5')
  expect(normalizeModel('session')).toBeUndefined()
  expect(normalizeModel('session model')).toBeUndefined()
  expect(normalizeModel('')).toBeUndefined()
  expect(() => normalizeModel('two words')).toThrow()
})

test('the folder stays a relative path inside the repository', async () => {
  expect(normalizeFolder(' docs/agent-skills/ ')).toBe('docs/agent-skills')
  expect(normalizeFolder('./specs')).toBe('specs')
  expect(normalizeFolder('')).toBeUndefined()
  expect(() => normalizeFolder('/etc')).toThrow()
  expect(() => normalizeFolder('../outside')).toThrow()
  expect(() => normalizeFolder('docs/../../x')).toThrow()
})

test('the status line names the step and the model, as information', async () => {
  expect(statusText('spec', 'opus')).toBe('agent-skills · spec → opus')
  expect(statusText('build', undefined)).toBe('agent-skills · build → session model')
})

test('the folder section lists the documents under the folder', async () => {
  const text = folderSection('docs/agent-skills')
  expect(text).toContain('docs/agent-skills/SPEC.md')
  expect(text).toContain('docs/agent-skills/tasks/plan.md')
  expect(text).toContain('docs/agent-skills/docs/decisions/')
  expect(text).toContain('docs/agent-skills/spec/')
})

test('saving and removing a project override keeps the user settings', async () => {
  const user: Settings = { models: { spec: 'opus' } }
  const saved = withProject(user, ROOT, { folder: 'specs' })
  expect(saved.models).toEqual({ spec: 'opus' })
  expect(saved.projects?.[ROOT]).toEqual({ folder: 'specs' })
  const removed = withoutProject(saved, ROOT)
  expect(removed.projects?.[ROOT]).toBeUndefined()
  expect(removed.models).toEqual({ spec: 'opus' })
})
