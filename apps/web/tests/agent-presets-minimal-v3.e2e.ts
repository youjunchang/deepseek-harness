// Boots the shipped Web composition and validates the `minimal-v3` (极简V3)
// agent preset through the roster's standing-mount path — the same
// `standingKeyFor` call the api-proxy makes for cold transcript reads.
// No browser and no model call: these are composition facts.
import { describe, expect, it } from 'vitest'
import { SessionId } from '@deepseek-ai/dsh-session'
import type {} from '@deepseek-ai/dsh-agent-presets'
import type {} from '@deepseek-ai/dsh-tools'
import { launchWebScaffold, type WebScaffold } from './scaffold.ts'

describe('the minimal-v3 (极简V3) agent preset', () => {
  it('resolves a standing mount and composes the expected tool catalog', async () => {
    const scaffold: WebScaffold = await launchWebScaffold()
    try {
      // Discovery: the shipped preset is on the roster with its display name.
      const presets = await scaffold.ctx.agentPresets.list()
      const preset = presets.find(entry => entry.id === 'minimal-v3')
      expect(preset).toBeDefined()
      expect(preset?.name).toBe('极简V3')
      expect(preset?.broken).toBeUndefined()

      // The standingKeyFor validation itself: mounting composes every plugin
      // row but starts no agent/session/turn. An unusable composition rejects
      // here with PresetMountError; success yields the standing scope key.
      await expect(scaffold.ctx.agentPresets.standingKeyFor('minimal-v3'))
        .resolves.toEqual({ agentPreset: 'minimal-v3' })

      // Compose a real agent from the preset and read the model-visible catalog.
      const handle = await scaffold.ctx.agents.create({
        sessionId: SessionId('minimal-v3-smoke'),
        meta: { cwd: scaffold.workspaceCwd, agentPreset: 'minimal-v3' },
        agentOptions: { provider: 'deepseek-official', model: 'deepseek-v4-flash' },
        setup: agentCtx => scaffold.ctx.agentPresets.mount(agentCtx, 'minimal-v3').then(() => undefined),
      })
      try {
        const tools = scaffold.ctx.tools.schemas(handle.agent).map(schema => schema.name).sort()
        // Filesystem suite + editor, always present on every platform.
        for (const name of ['read', 'read_image', 'write', 'edit', 'str_replace_editor', 'glob', 'grep']) {
          expect(tools, `expected tool ${name}`).toContain(name)
        }
        // Terminal: pwsh on win32 replaces bash; exactly one shell tool mounts.
        const terminal = process.platform === 'win32' ? 'pwsh' : 'bash'
        expect(tools, `expected terminal ${terminal}`).toContain(terminal)
        expect(tools, 'the disabled platform terminal must stay off the catalog')
          .not.toContain(process.platform === 'win32' ? 'bash' : 'pwsh')
      } finally {
        await handle.dispose()
      }
    } finally {
      await scaffold.close()
    }
  })
})
