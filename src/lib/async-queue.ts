/**
 * Fila assíncrona FIFO (First-In, First-Out).
 * Garante que rajadas de bips de leitores USB/Bluetooth sejam enviadas e aplicadas
 * estritamente em ordem, sem race conditions nem respostas fora de sequência.
 * Se uma tarefa falhar, a fila continua processando as próximas normalmente.
 */
export function createAsyncQueue(onPendingChange?: (pending: number) => void) {
  let chain: Promise<unknown> = Promise.resolve();
  let pending = 0;

  function notify() {
    onPendingChange?.(pending);
  }

  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    pending += 1;
    notify();

    const resultPromise = chain.then(task, task);

    chain = resultPromise
      .catch(() => undefined)
      .finally(() => {
        pending = Math.max(0, pending - 1);
        notify();
      });

    return resultPromise;
  }

  return {
    enqueue,
    getPendingCount: () => pending,
  };
}
