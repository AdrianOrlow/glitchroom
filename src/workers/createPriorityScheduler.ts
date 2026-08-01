interface BackgroundBatch<TBackground> {
  id: number;
  items: TBackground[];
  index: number;
}

interface Options<TPriority, TBackground> {
  runPriority: (task: TPriority) => Promise<void>;
  runBackground: (task: TBackground, batchId: number) => Promise<void>;
  yieldToEvents: () => Promise<void>;
}

export interface PriorityScheduler<TPriority, TBackground> {
  enqueuePriority: (task: TPriority) => void;
  replaceBackground: (id: number, items: TBackground[]) => void;
}

export const createPriorityScheduler = <TPriority, TBackground>({
  runPriority,
  runBackground,
  yieldToEvents,
}: Options<TPriority, TBackground>): PriorityScheduler<
  TPriority,
  TBackground
> => {
  const priorityQueue: TPriority[] = [];
  let backgroundBatch: BackgroundBatch<TBackground> | undefined;
  let isRunning = false;

  const drain = async (): Promise<void> => {
    if (isRunning) {
      return;
    }

    isRunning = true;

    try {
      while (priorityQueue.length > 0 || backgroundBatch !== undefined) {
        const priorityTask = priorityQueue.shift();

        if (priorityTask !== undefined) {
          await runPriority(priorityTask);
          continue;
        }

        const activeBatch = backgroundBatch;

        if (activeBatch === undefined) {
          continue;
        }

        const backgroundTask = activeBatch.items[activeBatch.index];

        if (backgroundTask === undefined) {
          if (backgroundBatch === activeBatch) {
            backgroundBatch = undefined;
          }
          continue;
        }

        await runBackground(backgroundTask, activeBatch.id);

        if (backgroundBatch === activeBatch) {
          activeBatch.index += 1;
        }

        await yieldToEvents();
      }
    } finally {
      isRunning = false;

      if (priorityQueue.length > 0 || backgroundBatch !== undefined) {
        void drain();
      }
    }
  };

  return {
    enqueuePriority: (task) => {
      priorityQueue.push(task);
      void drain();
    },
    replaceBackground: (id, items) => {
      backgroundBatch = { id, items, index: 0 };
      void drain();
    },
  };
};
