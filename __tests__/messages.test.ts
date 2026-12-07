import * as github from '@actions/github'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPreviousRelease } from '../src/messages'

const { listReleases } = vi.hoisted(() => ({ listReleases: vi.fn() }))

vi.mock('../src/clients', () => ({
  getOctoClient: () => ({ rest: { repos: { listReleases } } })
}))

function createRelease(tagName: string, draft = false) {
  return { tag_name: tagName, draft }
}

describe('getPreviousRelease', () => {
  beforeAll(() => {
    vi.spyOn(github.context, 'repo', 'get').mockReturnValue({
      owner: 'smatch-corp',
      repo: 'distribution-slackbot-action'
    })
  })

  beforeEach(() => {
    vi.clearAllMocks()
    github.context.ref = 'refs/tags/v2026.12.07.0'
  })

  it('returns the last release when the current tag release does not exist yet', async () => {
    listReleases.mockResolvedValue({
      data: [createRelease('v2026.12.04.0'), createRelease('v2026.12.03.0')]
    })

    const release = await getPreviousRelease()

    expect(release.tag_name).toBe('v2026.12.04.0')
    expect(listReleases).toHaveBeenCalledWith({
      owner: 'smatch-corp',
      repo: 'distribution-slackbot-action',
      per_page: 10
    })
  })

  it('returns the release before the current one when it already exists', async () => {
    listReleases.mockResolvedValue({
      data: [createRelease('v2026.12.07.0'), createRelease('v2026.12.04.0')]
    })

    const release = await getPreviousRelease()

    expect(release.tag_name).toBe('v2026.12.04.0')
  })

  it('returns the only previous release', async () => {
    listReleases.mockResolvedValue({ data: [createRelease('v2026.12.03.0')] })

    const release = await getPreviousRelease()

    expect(release.tag_name).toBe('v2026.12.03.0')
  })

  it('skips draft releases', async () => {
    listReleases.mockResolvedValue({
      data: [
        createRelease('v2026.12.08.0', true),
        createRelease('v2026.12.07.0'),
        createRelease('v2026.12.04.0')
      ]
    })

    const release = await getPreviousRelease()

    expect(release.tag_name).toBe('v2026.12.04.0')
  })

  it('throws when no published previous release exists', async () => {
    listReleases.mockResolvedValue({ data: [] })
    await expect(getPreviousRelease()).rejects.toThrow(
      'No previous release found'
    )

    listReleases.mockResolvedValue({
      data: [createRelease('v2026.12.08.0', true)]
    })
    await expect(getPreviousRelease()).rejects.toThrow(
      'No previous release found'
    )

    listReleases.mockResolvedValue({ data: [createRelease('v2026.12.07.0')] })
    await expect(getPreviousRelease()).rejects.toThrow(
      'No previous release found'
    )
  })
})
