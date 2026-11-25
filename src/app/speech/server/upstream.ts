import 'server-only';

import { text as t } from '@/app/i18n/server.mjs';
import { ApiError } from '@/shared/http/api-error';

function failure(status: number) {
  if (status === 401 || status === 403)
    return new ApiError(502, 'speech_auth_failed', t('errors.speechAuth', {value0: status}));
  if (status === 404)
    return new ApiError(502, 'speech_endpoint_missing', t('errors.speechEndpoint'));
  if (status === 429)
    return new ApiError(502, 'speech_limited', t('errors.speechLimit'));
  if (status >= 500)
    return new ApiError(502, 'speech_unavailable', t('errors.speechUnavailable', {value0: status}));
  return new ApiError(502, 'speech_request_failed', t('errors.speechStatus', {value0: status}));
}

export async function requestSpeech(url: string, init: RequestInit, key: string | undefined, timeoutMs: number, signal: AbortSignal) {
  const headers = new Headers(init.headers);
  if (key) headers.set('Authorization', `Bearer ${key}`);

  const timeout = AbortSignal.timeout(timeoutMs);
  let response: Response;
  try {
    response = await fetch(url, { ...init, headers, signal: AbortSignal.any([signal, timeout]) });
  } catch (error) {
    if (signal.aborted) throw new ApiError(408, 'request_cancelled', t('common.cancelled'));
    if (timeout.aborted || (error instanceof Error && error.name === 'TimeoutError'))
      throw new ApiError(504, 'speech_timeout', t('errors.speechTimeout'));
    throw new ApiError(502, 'speech_unreachable', t('errors.speechNetwork'));
  }
  if (!response.ok) throw failure(response.status);
  return response;
}
