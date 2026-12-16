import {
  apiPath,
  limits,
  type OkRsp,
  type UploadReq,
  type UploadRsp,
} from '../../shared/api.ts'
import {type ApiResult, api} from '../lib/api.ts'

/** Small submissions take one request. Larger files share the draft's expiring slots. */
export async function submitUpload(
  postId: string,
  body: UploadReq,
): Promise<ApiResult<UploadRsp>> {
  const files =
    body.romBase64 + (body.patch?.base64 ?? '') + (body.animation?.base64 ?? '')
  if (files.length <= limits.uploadPartChars)
    return api('POST', apiPath.upload(postId), body)
  const transferId = crypto.randomUUID()
  const parts = Math.ceil(files.length / limits.uploadPartChars)
  for (let index = 0; index < parts; index++) {
    const start = index * limits.uploadPartChars
    const part = await api<OkRsp>('POST', apiPath.uploadPart(postId), {
      transferId,
      index,
      data: files.slice(start, start + limits.uploadPartChars),
    })
    if (!part.ok) return part
  }
  return api('POST', apiPath.upload(postId), {
    ...body,
    romBase64: '',
    ...(body.patch ? {patch: {...body.patch, base64: ''}} : {}),
    ...(body.animation ? {animation: {...body.animation, base64: ''}} : {}),
    transfer: {
      transferId,
      parts,
      animationChars: body.animation?.base64.length,
    },
  } satisfies UploadReq)
}
