import { fetchLinkReadme, type LinkReadme } from '../utils/github'
import { withHtml, type Rendered } from '../utils/withHtml'
import { useAsync, type AsyncState } from './useAsync'

/** Fetches and renders the README behind an experiment's GitHub link. */
export function useExperimentReadme(link: string | null): AsyncState<Rendered<LinkReadme>> {
  return useAsync(
    () =>
      withHtml(
        link
          ? fetchLinkReadme(link)
          : Promise.resolve({ url: '', markdown: '', assetBase: '', linkBase: '' }),
      ),
    `readme:${link ?? 'no-link'}`,
    ({ markdown }) => markdown !== '',
  )
}
