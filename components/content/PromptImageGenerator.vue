<template>
  <section ref="panel" tabindex="-1" class="not-prose scroll-mt-28 rounded-xl border border-border bg-background p-4 outline-none sm:p-6" aria-label="在线试试这个风格">
    <div class="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div class="space-y-1.5">
        <h2 class="text-xl font-semibold tracking-tight">
          在线试试这个风格
        </h2>
        <p class="text-sm leading-relaxed text-muted-foreground">
          上传一张照片，看看「{{ title }}」会带来什么变化。
        </p>
      </div>
      <span class="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
        <Icon name="lucide:sparkles" class="size-3.5" /> Nano Banana 2
      </span>
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
      <div class="min-w-0 rounded-lg border border-border bg-muted/20 p-3">
        <div class="mb-3 flex min-h-8 items-center justify-between gap-2">
          <h3 class="text-sm font-medium">
            你的照片
          </h3>
          <div v-if="source" class="flex gap-1">
            <UiButton type="button" variant="ghost" size="sm" :disabled="busy || reading" @click="fileInput?.click()">
              更换图片
            </UiButton>
            <UiButton type="button" variant="ghost" size="icon" class="size-8" aria-label="移除照片" :disabled="busy || reading" @click="removeImage">
              <Icon name="lucide:x" class="size-4" />
            </UiButton>
          </div>
        </div>
        <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp" class="hidden" aria-label="上传照片" :disabled="busy || reading" @change="chooseFile">
        <button
          type="button"
          :disabled="busy || reading"
          class="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-md border border-dashed border-border bg-muted/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait"
          :class="{ 'border-primary bg-primary/5': dragging }"
          :aria-label="source ? '点击更换照片，也可拖入新图片' : '点击上传或拖入照片'"
          @click="fileInput?.click()"
          @dragover.prevent="dragging = !busy"
          @dragleave.prevent="dragging = false"
          @drop.prevent="dropFile"
        >
          <img v-if="source" :src="source" alt="你上传的原始照片" class="h-full w-full object-contain">
          <span v-else class="flex flex-col items-center gap-3 px-5 text-center">
            <span class="flex size-12 items-center justify-center rounded-full border border-border bg-background"><Icon name="lucide:image-plus" class="size-5" /></span>
            <span class="text-sm font-medium">{{ reading ? '正在读取照片…' : '点击上传或拖入照片' }}</span>
            <span class="text-xs leading-relaxed text-muted-foreground">JPG、PNG 或 WebP · 最大 3 MB<br>一次上传一张照片</span>
          </span>
        </button>
        <p v-if="filename" class="mt-2 truncate text-xs text-muted-foreground">
          {{ filename }}
        </p>
      </div>

      <div class="min-w-0 rounded-lg border border-border bg-muted/20 p-3" :aria-busy="busy">
        <div class="mb-3 flex min-h-8 items-center justify-between gap-2">
          <h3 class="text-sm font-medium">
            生成效果
          </h3>
          <span v-if="result && !busy" class="flex items-center gap-1.5 text-xs text-muted-foreground"><Icon name="lucide:circle-check" class="size-3.5" /> 已完成</span>
        </div>
        <div class="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-md bg-muted/50">
          <img v-if="result" :src="result.image" alt="本次风格转绘结果" class="h-full w-full object-contain" :class="{ 'opacity-20': busy }">
          <div v-if="busy" class="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <Icon name="lucide:loader-circle" class="size-7 animate-spin motion-reduce:animate-none" />
            <p class="text-sm font-medium" role="status">
              正在生成你的图片
            </p>
            <p class="text-xs text-muted-foreground">
              已等待 {{ elapsed }} 秒，请保持页面打开
            </p>
            <p v-if="elapsed >= 60" class="text-xs text-muted-foreground">
              这次需要多一点时间，请勿重复提交。
            </p>
          </div>
          <div v-else-if="!result" class="flex flex-col items-center gap-3 p-6 text-center text-muted-foreground">
            <Icon name="lucide:scan-image" class="size-7 opacity-50" />
            <p class="text-sm">
              你的风格作品将在这里呈现
            </p>
            <p class="text-xs">
              上传照片，点击生成，等待灵感成真
            </p>
          </div>
          <UiButton v-if="result && !busy" type="button" variant="secondary" size="icon" class="absolute bottom-3 right-3 size-8 shadow-sm" aria-label="放大查看生成图片" @click="enlarged = true">
            <Icon name="lucide:expand" class="size-4" />
          </UiButton>
        </div>
        <p v-if="result" class="mt-2 text-xs text-muted-foreground">
          本张：{{ result.summary }} · {{ result.resolution }}
        </p>
      </div>
    </div>

    <div class="mt-4 flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/30 px-3 py-2.5">
      <span class="mr-1 text-xs text-muted-foreground">已沿用上方设置</span>
      <span v-for="item in summary" :key="item" class="rounded-full bg-muted px-2 py-1 text-xs">{{ item }}</span>
      <UiButton type="button" variant="ghost" size="sm" class="ml-auto h-7 gap-1.5" @click="$emit('edit')">
        <Icon name="lucide:pencil" class="size-3.5" /> 修改
      </UiButton>
    </div>
    <p v-if="unsupported" class="mt-2 text-sm text-destructive">
      {{ unsupported }}<button type="button" class="ml-1 underline underline-offset-4" @click="$emit('edit')">
        修改上方设置
      </button>
    </p>

    <div class="mt-5 space-y-4">
      <div class="flex items-center gap-5">
        <span :id="`${id}-resolution`" class="w-20 shrink-0 text-sm font-medium">清晰度</span>
        <div role="group" :aria-labelledby="`${id}-resolution`" class="inline-flex rounded-md border border-border bg-muted/30 p-0.5">
          <button v-for="size in (['1K', '2K'] as const)" :key="size" type="button" :aria-pressed="resolution === size" :disabled="busy" class="rounded px-6 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" :class="resolution === size ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'" @click="resolution = size">
            {{ size }}
          </button>
        </div>
      </div>
      <div class="flex flex-col gap-2 sm:flex-row sm:gap-5">
        <label :for="`${id}-extra`" class="shrink-0 text-sm font-medium sm:w-20 sm:pt-2">补充要求<span class="block text-xs font-normal text-muted-foreground">（选填）</span></label>
        <div class="min-w-0 flex-1">
          <textarea :id="`${id}-extra`" v-model="extra" :disabled="busy" maxlength="200" rows="2" placeholder="例如：保留人物眼镜，整体颜色更温暖" class="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50" />
          <p class="mt-1 text-right text-xs text-muted-foreground">
            与上方「其他要求」同步 · {{ extra.length }}/200
          </p>
        </div>
      </div>
    </div>

    <p v-if="error" role="alert" class="mt-4 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
      {{ error }}
    </p>
    <p v-if="availability === false" role="status" class="mt-4 rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
      在线生图正在准备中。你可以先上传照片、调整设置，或复制提示词使用。
    </p>
    <div class="mt-4 flex flex-wrap items-start justify-between gap-3">
      <details class="min-w-0 flex-1 basis-40">
        <summary class="cursor-pointer py-2 text-xs text-muted-foreground">
          查看本次提示词
        </summary>
        <pre class="mt-2 max-h-52 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted p-3 text-xs leading-relaxed">{{ prompt }}</pre>
      </details>
      <div class="flex flex-wrap justify-end gap-2">
        <UiButton v-if="result" type="button" variant="outline" class="gap-2" @click="download">
          <Icon name="lucide:download" class="size-4" /> 下载图片
        </UiButton>
        <UiButton type="button" class="gap-2" :disabled="busy || reading || !source || !prompt || !!unsupported || availability !== true" @click="generate">
          <Icon :name="busy ? 'lucide:loader-circle' : 'lucide:sparkles'" class="size-4" :class="{ 'animate-spin motion-reduce:animate-none': busy }" />
          {{ busy ? '生成中…' : !loggedIn ? '登录后生成' : result ? '再生成一张' : '生成图片' }}
        </UiButton>
      </div>
    </div>
    <div class="mt-3 space-y-1 text-xs leading-relaxed text-muted-foreground">
      <p>照片将发送至 Google 用于生成，本站不保存照片。请在离开页面前下载结果。</p>
      <p v-if="availability">
        每人每天最多 {{ dailyLimit }} 次尝试，每次间隔 3 分钟；失败可能计入次数。
      </p>
    </div>

    <UiDialog v-model:open="enlarged">
      <UiDialogContent class="w-[calc(100%-2rem)] max-w-4xl rounded-xl">
        <UiDialogHeader>
          <UiDialogTitle>生成效果</UiDialogTitle>
          <UiDialogDescription>{{ result?.summary }} · {{ result?.resolution }}</UiDialogDescription>
        </UiDialogHeader>
        <img v-if="result" :src="result.image" alt="放大的风格转绘结果" class="max-h-[70dvh] w-full object-contain">
        <UiButton type="button" variant="outline" @click="download">
          下载图片
        </UiButton>
      </UiDialogContent>
    </UiDialog>
  </section>
</template>

<script setup lang="ts">
const props = defineProps<{ prompt: string; title: string; ratio: string; summary: string[]; outputMode: string }>();
defineEmits<{ edit: [] }>();
const extra = defineModel<string>('extra', { required: true });
const id = useId();
const panel = useTemplateRef<HTMLElement>('panel');
const fileInput = useTemplateRef<HTMLInputElement>('fileInput');
const source = ref('');
const filename = ref('');
const mimeType = ref('');
const reading = ref(false);
const dragging = ref(false);
const busy = ref(false);
const resolution = ref<'1K' | '2K'>('1K');
const result = ref<{ image: string; summary: string; resolution: string } | null>(null);
const error = ref('');
const enlarged = ref(false);
const elapsed = ref(0);
const availability = ref<boolean | null>(null);
const dailyLimit = ref(5);
const { loggedIn } = useUserSession();
const loginOpen = useState('wechat-login-open', () => false);
let timer: ReturnType<typeof setInterval> | undefined;
let controller: AbortController | undefined;
let active = true;
const supportedRatios = new Set(['1:1', '3:4', '4:3', '4:5', '5:4', '2:3', '3:2', '9:16', '16:9', '21:9']);
const unsupported = computed(() => props.outputMode === 'WALLPAPER_PACK'
  ? '在线体验暂时只生成单张图片，请选择其他输出模式。'
  : !supportedRatios.has(props.ratio) ? '在线生成暂不支持这个比例，请选择常用画布比例。' : '');

onMounted(async () => {
  try {
    const status = await $fetch<{ available: boolean; userDailyLimit: number }>('/api/generation/status');
    availability.value = status.available;
    dailyLimit.value = status.userDailyLimit;
  } catch {
    availability.value = false;
  }
});
onBeforeUnmount(() => {
  active = false;
  clearInterval(timer);
  controller?.abort();
});

function scrollToPanel() {
  panel.value?.focus({ preventScroll: true });
  panel.value?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
}
defineExpose({ scrollToPanel });

async function loadFile(file?: File) {
  if (!file || busy.value || reading.value)
    return;
  error.value = '';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 3 * 1024 * 1024 || !file.size) {
    error.value = '请选择不超过 3 MB 的 JPG、PNG 或 WebP 图片。';
    return;
  }
  reading.value = true;
  try {
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const image = new Image();
    image.src = data;
    await image.decode();
    if (image.naturalWidth * image.naturalHeight > 40000000)
      throw new Error('oversized');
    if (!active)
      return;
    source.value = data;
    filename.value = file.name;
    mimeType.value = file.type;
    result.value = null;
  } catch {
    error.value = '无法读取这张照片，请使用有效且不超过 4000 万像素的图片。';
  } finally {
    reading.value = false;
  }
}
function chooseFile(event: Event) {
  const input = event.target as HTMLInputElement;
  void loadFile(input.files?.[0]);
  input.value = '';
}
function dropFile(event: DragEvent) {
  dragging.value = false;
  if ((event.dataTransfer?.files.length || 0) > 1) {
    error.value = '一次只能上传一张照片。';
    return;
  }
  void loadFile(event.dataTransfer?.files[0]);
}
function removeImage() {
  source.value = '';
  filename.value = '';
  result.value = null;
  error.value = '';
}
async function generate() {
  if (!loggedIn.value) {
    loginOpen.value = true;
    return;
  }
  if (busy.value || !source.value || unsupported.value || availability.value !== true)
    return;
  const snapshot = { summary: props.summary.join(' · '), resolution: resolution.value };
  busy.value = true;
  error.value = '';
  elapsed.value = 0;
  const started = Date.now();
  timer = setInterval(() => {
    elapsed.value = Math.floor((Date.now() - started) / 1000);
  }, 1000);
  controller = new AbortController();
  try {
    const response = await $fetch<{ image: string }>('/api/generation', {
      method: 'POST',
      retry: 0,
      timeout: 135000,
      signal: controller.signal,
      body: { requestId: crypto.randomUUID(), prompt: props.prompt, image: source.value.split(',')[1], mimeType: mimeType.value, aspectRatio: props.ratio, resolution: resolution.value },
    });
    if (!response.image.startsWith('data:image/jpeg;base64,'))
      throw new Error('Invalid image response');
    result.value = { ...snapshot, image: response.image };
  } catch (cause: unknown) {
    const failure = cause as { statusCode?: number; data?: { data?: { message?: string } } };
    error.value = failure.data?.data?.message || '生成失败或等待超时，照片和设置已保留。本次没有自动重试。';
    if (failure.statusCode === 401)
      loginOpen.value = true;
  } finally {
    clearInterval(timer);
    busy.value = false;
  }
}
function download() {
  if (!result.value)
    return;
  const link = document.createElement('a');
  link.href = result.value.image;
  link.download = `${props.title}-${Date.now()}.jpg`;
  link.click();
}
</script>
