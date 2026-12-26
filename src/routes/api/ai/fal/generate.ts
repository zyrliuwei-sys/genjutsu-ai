import { createFileRoute } from '@tanstack/react-router';

import { checkInputs } from '@/core/content-safety/seeapi';
import {
  promptSafetyError,
  scanPromptWithWaffo,
} from '@/core/content-safety/waffo';
import {
  AITaskStatus,
  createTask,
  setProviderTaskId,
  updateTask,
} from '@/modules/ai-tasks/service';
import { getAllConfigs } from '@/modules/config/service';
import { respData, respErr } from '@/lib/resp';

import {
  FAL_INPUT_FIELDS,
  FAL_MODELS,
  getFalProvider,
  requireAdmin,
} from './-shared';

async function POST({ request }: { request: Request }) {
  try {
    const guard = await requireAdmin(request);
    if (!guard.ok) return respErr(guard.error);

    const body = await request.json();
    const model: string = body?.model;
    const spec = FAL_MODELS[model];
    if (typeof model !== 'string' || !Object.hasOwn(FAL_MODELS, model))
      return respErr('Unsupported model');
    if (spec.mediaType === 'video')
      return respErr(
        'Use the prepaid video generator; unbilled admin video generation is disabled'
      );

    const missing = spec.requires.filter((k) => {
      const v = body?.[k];
      return Array.isArray(v) ? v.length === 0 : !v;
    });
    if (missing.length) return respErr(`Missing: ${missing.join(', ')}`);

    const prompt: string = typeof body.prompt === 'string' ? body.prompt : '';
    if (!prompt.trim() || prompt.length > 2000)
      return respErr('Invalid prompt');
    const images = body.image_urls ?? [];
    if (!Array.isArray(images) || images.length > 16)
      return respErr('Invalid reference images');
    const refs = [...images, body.image_url, body.mask_url].filter(
      (v) => v !== undefined
    );
    if (refs.some((v) => typeof v !== 'string') || body.video_url !== undefined)
      return respErr('Invalid media for this image model');
    const configs = await getAllConfigs();
    const safetyResult = await scanPromptWithWaffo(
      prompt,
      configs,
      typeof body?.locale === 'string' ? body.locale : undefined
    );
    if (safetyResult && safetyResult.action !== 'allow') {
      console.warn('[prompt-safety] Fal generation blocked', {
        action: safetyResult.action,
        reasonCode: safetyResult.reasonCode,
        requestId: safetyResult.requestId,
      });
      return respErr(promptSafetyError(safetyResult));
    }
    await checkInputs(configs, crypto.randomUUID(), prompt, refs);
    const options: Record<string, unknown> = {};
    for (const key of FAL_INPUT_FIELDS) {
      if (body[key] !== undefined) options[key] = body[key];
    }

    const task = await createTask({
      userId: guard.user.id,
      mediaType: spec.mediaType,
      provider: 'fal',
      model,
      prompt,
    });

    try {
      const provider = await getFalProvider();
      const result = await provider.generate({
        params: { mediaType: spec.mediaType, model, prompt, options },
      });
      await setProviderTaskId(task.id, result.taskId);
      return respData({ id: task.id, status: AITaskStatus.PENDING });
    } catch (error: any) {
      await updateTask({
        taskId: task.id,
        status: AITaskStatus.FAILED,
        taskResult: { error: error?.message },
      });
      throw error;
    }
  } catch (error: any) {
    return respErr(error?.message || 'Generate failed');
  }
}

export const Route = createFileRoute('/api/ai/fal/generate')({
  server: { handlers: { POST } },
});
