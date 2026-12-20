import { expect, mock, test } from 'claude-code/testing'

const run = async ($: any, args: string) =>
  String((await $.command.run({ command: 'agent-skills-setup', args })).text ?? '')

test('show says the plugin is not configured yet on a fresh store', async ($, on) => {
  mock.store(on)
  await run($, 'reset all')
  expect(await run($, 'show')).toContain('Not configured yet')
})

test('models and folder set from arguments are shown with their source', async ($, on) => {
  mock.store(on)
  await run($, 'reset all')
  await run($, 'models spec=opus build=sonnet')
  await run($, 'folder docs/agent-skills')
  const shown = await run($, 'show')
  expect(shown).toMatch(/spec\s+opus\s+\(user\)/)
  expect(shown).toMatch(/build\s+sonnet\s+\(user\)/)
  expect(shown).toMatch(/test\s+session model\s+\(session\)/)
  expect(shown).toMatch(/folder\s+docs\/agent-skills\s+\(user\)/)
})

test('a project override replaces only what it sets', async ($, on) => {
  mock.store(on)
  await run($, 'reset all')
  await run($, 'models spec=opus build=sonnet')
  await run($, 'project models build=haiku')
  const shown = await run($, 'show')
  expect(shown).toMatch(/spec\s+opus\s+\(user\)/)
  expect(shown).toMatch(/build\s+haiku\s+\(project\)/)
  await run($, 'reset project')
  expect(await run($, 'show')).toMatch(/build\s+sonnet\s+\(user\)/)
})

test('session removes a step model and an invalid value is refused', async ($, on) => {
  mock.store(on)
  await run($, 'reset all')
  await run($, 'models spec=opus')
  await run($, 'models spec=session')
  expect(await run($, 'show')).toContain('Not configured yet')
  expect(await run($, 'models nope=opus')).toContain('Unknown step')
  expect(await run($, 'folder ../outside')).toContain('must stay inside the repository')
})
