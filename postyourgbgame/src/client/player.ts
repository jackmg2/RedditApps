import {context} from '@devvit/web/client'
import {getPostId} from './lib/post.ts'
import {mountPlayer} from './player/app.ts'

// Expanded-mode entrypoint: the emulator only ever loads here, never in the
// feed splash.
const root = document.getElementById('app') as HTMLElement
const postId = getPostId(root)
if (postId) mountPlayer(root, {postId, loggedIn: !!context.userId})
