import {context} from '@devvit/web/client'

export function getPostId(root: HTMLElement): string | undefined {
  const postId = context?.postId
  if (!postId) root.textContent = 'Open this app from a game post on Reddit.'
  return postId
}
