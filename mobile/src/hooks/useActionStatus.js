import { useState, useRef, useCallback, useEffect } from 'react';
import { getErrorMessage } from '../api/apiClient';

/**
 * Generates an idempotency key combining timestamp and high-entropy random suffix.
 */
export function generateIdempotencyKey() {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;
}

/**
 * Hook to manage visible action status: 'idle' | 'saving' | 'saved' | 'failed'
 * Maintains an idempotency key across retries of the SAME attempt,
 * but refreshes it for a genuinely new attempt or after successful completion.
 */
export function useActionStatus(options = {}) {
  const [status, setStatus] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [hasHttpResponse, setHasHttpResponse] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(generateIdempotencyKey);
  const lastActionRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const reset = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    setStatus('idle');
    setErrorMessage('');
    setHasHttpResponse(false);
    setIdempotencyKey(generateIdempotencyKey());
    lastActionRef.current = null;
  }, []);

  const execute = useCallback(
    async (fn, data) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      lastActionRef.current = { fn, data };
      setStatus('saving');
      setErrorMessage('');
      setHasHttpResponse(false);

      try {
        const result = await fn(data);
        setStatus('saved');
        if (options.onSuccess) {
          options.onSuccess(result);
        }
        timerRef.current = setTimeout(() => {
          setStatus('idle');
          setIdempotencyKey(generateIdempotencyKey());
        }, options.savedDuration || 1500);
        return { success: true, data: result };
      } catch (err) {
        const msg = getErrorMessage(err);
        setErrorMessage(msg);
        setHasHttpResponse(err.response !== undefined);
        setStatus('failed');
        // Rotate the idempotency key when the server DID respond (HTTP error).
        // Keep the same key only for network/timeout errors (err.response is undefined)
        // because in that case the first request may have reached the server.
        if (err.response !== undefined) {
          setIdempotencyKey(generateIdempotencyKey());
        }
        if (options.onError) {
          options.onError(err, msg);
        }
        return { success: false, error: err, message: msg };
      }
    },
    [options]
  );

  const retry = useCallback(() => {
    if (lastActionRef.current) {
      const { fn, data } = lastActionRef.current;
      return execute(fn, data);
    }
    return Promise.resolve({ success: false, message: 'Nothing to retry' });
  }, [execute]);

  return {
    status,
    errorMessage,
    hasHttpResponse,
    idempotencyKey,
    refreshIdempotencyKey: reset,
    execute,
    retry,
    reset,
    isSaving: status === 'saving',
    isSaved: status === 'saved',
    isFailed: status === 'failed',
    isIdle: status === 'idle',
  };
}
