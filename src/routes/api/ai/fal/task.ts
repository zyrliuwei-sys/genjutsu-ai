import { createFileRoute } from '@tanstack/react-router';

import { checkOutput } from '@/core/content-safety/seeapi';
import { AITaskStatus, findTask, updateTask } from '@/modules/ai-tasks/service';
import { getAllConfigs } from '@/modules/config/service';
import { respData, respErr } from '@/lib/resp';

import { FAL_MODELS, getFalProvider, requireAdmin } from './-shared';

function view(task: any, result?: any) {
  return {
    id: task.id,
    model: task.model,
    status: task.status,
    images:
      task.status === AITaskStatus.SUCCESS
        ? (result?.images?.map((i: any) => i.url) ?? [])
        : [],
    video:
      task.status === AITaskStatus.SUCCESS
        ? (result?.video?.url ?? null)
        : null,
    error: result?.error ?? null,
  };
}

// Poll a fal task: returns cached result once finished, otherwise asks fal.
async function GET({ request }: { request: Request }) {
  try {
    const guard = await requireAdmin(request);
    if (!guard.ok) return respErr(guard.error);

    const id = new URL(request.url).searchParams.get('id');
    if (!id) return respErr('id is required');

    const task = await findTask(id);
    if (
      !task ||
      task.userId !== guard.user.id ||
      task.provider !== 'fal' ||
      !Object.hasOwn(FAL_MODELS, task.model)
    ) {
      return respErr('Task not found');
    }

    const cached = task.taskResult ? JSON.parse(task.taskResult) : undefined;
    if (
      task.status === AITaskStatus.SUCCESS ||
      task.status === AITaskStatus.FAILED ||
      !task.taskId
    ) {
      return respData(view(task, cached));
    }

    const provider = await getFalProvider();
    let result;
    try {
      result = await provider.query({
        taskId: task.taskId,
        model: task.model,
        mediaType: FAL_MODELS[task.model]?.mediaType,
      });
      if (result.taskStatus === 'success') {
        const configs = await getAllConfigs();
        const output = result.taskResult as {
          images?: { url: string }[];
          video?: { url: string };
        };
        if (task.mediaType === 'video' && output.video?.url) {
          await checkOutput(configs, task.id, 'video', output.video.url);
          result.taskResult = { video: { url: output.video.url } };
        } else if (task.mediaType === 'image' && output.images?.length) {
          for (const image of output.images) {
            await checkOutput(configs, task.id, 'image', image.url);
          }
          result.taskResult = {
            images: output.images.map(({ url }) => ({ url })),
          };
        } else {
          throw new Error('No result returned');
        }
      }
    } catch (error: any) {
      // fal reports a failed run as COMPLETED + an error on the result fetch.
      const taskResult = { error: error?.message || 'Generation failed' };
      await updateTask({
        taskId: task.id,
        status: AITaskStatus.FAILED,
        taskResult,
      });
      return respData(
        view({ ...task, status: AITaskStatus.FAILED }, taskResult)
      );
    }

    const status = result.taskStatus as unknown as AITaskStatus;
    const finished =
      status === AITaskStatus.SUCCESS || status === AITaskStatus.FAILED;
    if (status !== task.status) {
      await updateTask({
        taskId: task.id,
        status,
        taskResult: finished ? result.taskResult : undefined,
      });
    }

    const current = await findTask(task.id);
    if (!current) return respErr('Task not found');
    return respData(
      view(
        current,
        current?.taskResult ? JSON.parse(current.taskResult) : undefined
      )
    );
  } catch (error: any) {
    return respErr(error?.message || 'Query failed');
  }
}

export const Route = createFileRoute('/api/ai/fal/task')({
  server: { handlers: { GET } },
});
