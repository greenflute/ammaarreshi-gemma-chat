import * as React from 'react'
import { AVAILABLE_MODELS, type SetupStatus } from '@shared/types'
import gemmaLogoUrl from '../assets/gemma-logo.png'

interface Props {
  status: SetupStatus
  model: string
  config?: any
  onModelChange: (m: string) => void
  onStart: (model: string, config?: { backend: 'mlx' | 'ollama'; ollamaUrl?: string }) => void
}

function formatBytes(n?: number): string {
  if (!n) return ''
  const u = ['B', 'KB', 'MB', 'GB']
  let i = 0
  let v = n
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024
    i++
  }
  return `${v.toFixed(v < 10 && i > 0 ? 1 : 0)} ${u[i]}`
}

export default function Setup({ status, model, config, onModelChange, onStart }: Props) {
  const isWorking =
    status.stage === 'checking' ||
    status.stage === 'installing-mlx' ||
    status.stage === 'starting-mlx' ||
    status.stage === 'downloading-model'

  if (status.stage === 'checking' && status.message === 'Welcome') {
    return <WelcomeScreen model={model} config={config} onModelChange={onModelChange} onStart={onStart} />
  }

  return (
    <div className="drag flex h-full w-full flex-col">
      <div className="h-9" />
      <div className="flex flex-1 items-center justify-center px-8">
        <div className="no-drag w-full max-w-md">
          <div className="mb-8 text-center">
            <GemmaLogo className="mx-auto mb-5 h-20 w-20" />
            <h1 className="text-[22px] font-semibold tracking-tight">Setting things up</h1>
            <p className="mt-1.5 text-sm text-ink-400">
              Everything runs locally. Nothing leaves your Mac.
            </p>
          </div>

          <StageList status={status} />

          {isWorking && status.progress != null && (
            <div className="mt-6">
              <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/5">
                <div
                  className="h-full rounded-full bg-white/70 transition-[width] duration-200 ease-out"
                  style={{ width: `${Math.max(2, Math.round((status.progress ?? 0) * 100))}%` }}
                />
              </div>
              <div className="mt-2 flex justify-between text-[11px] tabular-nums text-ink-400">
                <span>{Math.round((status.progress ?? 0) * 100)}%</span>
                {status.bytesDone != null && status.bytesTotal != null && (
                  <span>
                    {formatBytes(status.bytesDone)} / {formatBytes(status.bytesTotal)}
                  </span>
                )}
              </div>
            </div>
          )}

          {status.stage === 'error' && (
            <div className="mt-6 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
              <div className="font-medium">Something went wrong</div>
              <div className="mt-1 text-red-300/80">{status.error}</div>
              <button
                onClick={() => onStart(model)}
                className="mt-3 rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-xs hover:bg-white/10"
              >
                Try again
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function WelcomeScreen({
  model,
  config,
  onModelChange,
  onStart
}: {
  model: string
  config?: any
  onModelChange: (m: string) => void
  onStart: (model: string, config?: { backend: 'mlx' | 'ollama'; ollamaUrl?: string }) => void
}) {
  const [backend, setBackend] = React.useState<'mlx' | 'ollama'>(config?.backend || 'mlx')
  const [ollamaUrl, setOllamaUrl] = React.useState(config?.ollamaUrl || 'http://127.0.0.1:11434')
  const [ollamaModels, setOllamaModels] = React.useState<any[]>(config?.backend === 'ollama' ? [{ name: model, size: 0 }] : [])
  const [loadingModels, setLoadingModels] = React.useState(false)

  React.useEffect(() => {
    if (backend === 'ollama' && config?.backend === 'ollama' && ollamaModels.length <= 1) {
      fetchOllamaModels()
    }
  }, [])

  const fetchOllamaModels = async () => {
    setLoadingModels(true)
    try {
      // Use main process to bypass CORS
      const data = await window.api.fetchOllamaModels(ollamaUrl)
      if (data.models && data.models.length > 0) {
        setOllamaModels(data.models)
        // Only change the selected model if the current one isn't in the new list
        const exists = data.models.some(m => m.name === model)
        if (!exists) {
          onModelChange(data.models[0].name)
        }
      } else {
        alert("No models found. Please run 'ollama run <model>' first.")
      }
    } catch (e) {
      alert(`Cannot connect to Ollama: ${(e as Error).message}\nPlease ensure Ollama is running on this URL.`)
    } finally {
      setLoadingModels(false)
    }
  }

  const selectedMlx = AVAILABLE_MODELS.find((m) => m.name === model) ?? AVAILABLE_MODELS[1]

  return (
    <div className="drag flex h-full w-full flex-col">
      <div className="h-9" />
      <div className="flex flex-1 items-center justify-center px-8">
        <div className="no-drag w-full max-w-xl">
          <div className="anim-fade-up mb-6 text-center">
            <GemmaLogo className="mx-auto mb-4 h-20 w-20" />
            <h1 className="text-[26px] font-semibold tracking-tight">Welcome to Gemma Chat</h1>
          </div>

          <div className="mb-6 flex rounded-lg bg-white/5 p-1">
            <button
              onClick={() => setBackend('mlx')}
              className={`flex-1 rounded-md py-1.5 text-sm font-medium transition ${backend === 'mlx' ? 'bg-white/10 text-white shadow' : 'text-ink-400 hover:text-white'}`}
            >
              Apple MLX (Local)
            </button>
            <button
              onClick={() => setBackend('ollama')}
              className={`flex-1 rounded-md py-1.5 text-sm font-medium transition ${backend === 'ollama' ? 'bg-white/10 text-white shadow' : 'text-ink-400 hover:text-white'}`}
            >
              Ollama (LAN)
            </button>
          </div>

          {backend === 'mlx' && (
            <div className="anim-fade-up">
              <div className="mb-3 text-[11px] font-medium uppercase tracking-wider text-ink-400">Pick a model</div>
              <div className="space-y-2">
                {AVAILABLE_MODELS.map((m) => (
                  <button
                    key={m.name}
                    onClick={() => onModelChange(m.name)}
                    className={`w-full rounded-xl border px-4 py-3 text-left transition ${model === m.name ? 'border-white/25 bg-white/[0.06]' : 'border-white/5 bg-white/[0.02]'}`}
                  >
                    <div className="font-medium">{m.label} <span className="float-right text-xs text-ink-400">{m.size}</span></div>
                    <div className="mt-1 text-[12.5px] text-ink-400">{m.description}</div>
                  </button>
                ))}
              </div>
              <button
                onClick={() => onStart(selectedMlx.name, { backend: 'mlx' })}
                className="mt-6 w-full rounded-xl bg-white py-3 text-sm font-medium text-ink-900 transition hover:bg-white/90"
              >
                Download {selectedMlx.label} & Start
              </button>
            </div>
          )}

          {backend === 'ollama' && (
            <div className="anim-fade-up">
              <div className="mb-3 text-[11px] font-medium uppercase tracking-wider text-ink-400">Ollama Server Address</div>
              <div className="flex gap-2 mb-4">
                <input 
                  type="text" 
                  value={ollamaUrl}
                  onChange={(e) => setOllamaUrl(e.target.value)}
                  className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-white/20"
                />
                <button 
                  onClick={fetchOllamaModels}
                  disabled={loadingModels}
                  className="rounded-lg bg-white/10 px-4 py-2 text-sm text-white hover:bg-white/20"
                >
                  {loadingModels ? '...' : 'Fetch'}
                </button>
              </div>

              {ollamaModels.length > 0 && (
                <>
                  <div className="mb-3 text-[11px] font-medium uppercase tracking-wider text-ink-400">Available Models</div>
                  <div className="max-h-72 overflow-y-auto space-y-2 mb-4 pr-2">
                    {ollamaModels.map((m) => (
                      <button
                        key={m.name}
                        onClick={() => onModelChange(m.name)}
                        className={`w-full rounded-xl border px-4 py-3 text-left transition ${model === m.name ? 'border-white/25 bg-white/[0.06]' : 'border-white/5 bg-white/[0.02]'}`}
                      >
                         <div className="font-medium">{m.name} <span className="float-right text-xs text-ink-400">{(m.size / 1024/1024/1024).toFixed(1)} GB</span></div>
                      </button>
                    ))}
                  </div>
                </>
              )}

              <button
                disabled={ollamaModels.length === 0}
                onClick={() => onStart(model, { backend: 'ollama', ollamaUrl })}
                className="mt-2 w-full rounded-xl bg-white py-3 text-sm font-medium text-ink-900 transition hover:bg-white/90 disabled:opacity-50"
              >
                Connect & Start
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function StageList({ status }: { status: SetupStatus }) {
  const stages: Array<{ key: SetupStatus['stage']; label: string }> = [
    { key: 'installing-mlx', label: 'Install MLX runtime' },
    { key: 'starting-mlx', label: 'Start runtime & load model' },
    { key: 'downloading-model', label: 'Download model' },
    { key: 'ready', label: 'Ready to chat' }
  ]
  const order: SetupStatus['stage'][] = [
    'checking',
    'installing-mlx',
    'starting-mlx',
    'downloading-model',
    'ready'
  ]
  const currentIdx = order.indexOf(status.stage)

  return (
    <div className="space-y-3">
      {stages.map((s) => {
        const idx = order.indexOf(s.key)
        const state = idx < currentIdx ? 'done' : idx === currentIdx ? 'active' : 'pending'
        return (
          <div key={s.key} className="flex items-center gap-3">
            <StageDot state={state} />
            <div className="flex-1">
              <div
                className={`text-sm transition ${
                  state === 'pending'
                    ? 'text-ink-400'
                    : state === 'active'
                      ? 'text-white'
                      : 'text-ink-200'
                }`}
              >
                {state === 'active' && status.message ? status.message : s.label}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function StageDot({ state }: { state: 'pending' | 'active' | 'done' }) {
  if (state === 'done') {
    return (
      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-white/85 text-ink-900">
        <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M2.5 6.5l2.5 2.5 4.5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    )
  }
  if (state === 'active') {
    return (
      <div className="relative flex h-5 w-5 items-center justify-center">
        <div className="absolute inset-0 animate-ping rounded-full bg-white/30" />
        <div className="h-2 w-2 rounded-full bg-white" />
      </div>
    )
  }
  return <div className="h-5 w-5 rounded-full border border-white/15" />
}

function GemmaLogo({ className }: { className?: string }) {
  return (
    <img
      src={gemmaLogoUrl}
      alt="Gemma"
      className={className}
      draggable={false}
    />
  )
}
