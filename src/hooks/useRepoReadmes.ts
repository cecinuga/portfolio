import { config } from '../config'
import { fetchRepoReadme, type RepoReadme } from '../utils/github'
import { withHtml, type Rendered } from '../utils/withHtml'
import { useAsync, type AsyncState } from './useAsync'

/** Fetches and renders the README preview of every configured GitHub repository. */
export function useRepoReadmes(): AsyncState<Rendered<RepoReadme>[]> {
  const { repositories, readmePreviewLines } = config.github
  return useAsync(
    () =>
      Promise.all(
        repositories.map((repo) => withHtml(fetchRepoReadme(repo, readmePreviewLines))),
      ),
    `previews:${repositories.join(',')}`,
    (readmes) => readmes.every(({ markdown }) => markdown !== ''),
  )
}
