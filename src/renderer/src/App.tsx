import { useEffect, useState } from 'react'
import { DEFAULT_MODEL, type SetupStatus } from '@shared/types'
import Setup from './components/Setup'
import Chat from './components/Chat'

type AppState =
  | { phase: 'boot' }
  | { phase: 'setup'; status: SetupStatus; model: string; config?: any }
  | { phase: 'ready'; model: string; config?: any }
  | { phase: 'switching'; model: string; toModel: string; status: SetupStatus; config?: any }

export default function App() {
  const [state, setState] = useState<AppState>({ phase: 'boot' })

  useEffect(() => {
    // Forward raw Gemma output to devtools console for debugging
    const rawUnsub = window.api.onRawChunk((ev) => {
      // eslint-disable-next-line no-console
      console.log('[gemma]', ev.chunk)
    })
    let unsub: (() => void) | undefined
    ;(async () => {
      const { hasMLX, config: savedConfig } = await window.api.checkMLX()

      unsub = window.api.onSetupStatus((status) => {
        setState((prev) => {
          if (status.stage === 'ready') {
            const model = status.model || (prev.phase === 'switching' ? prev.toModel : (prev.phase === 'setup' ? prev.model : DEFAULT_MODEL))
            const config = status.config || (prev.phase === 'switching' ? prev.config : (prev.phase === 'setup' ? prev.config : undefined))
            return { phase: 'ready', model, config }
          }

          if (status.stage === 'error') {
            if (prev.phase === 'switching') {
              return { phase: 'ready', model: prev.model, config: prev.config }
            }
          }

          if (prev.phase === 'switching') {
            return { ...prev, status }
          }

          const model = status.model || (prev.phase === 'setup' ? prev.model : DEFAULT_MODEL)
          const config = status.config || (prev.phase === 'setup' ? prev.config : undefined)
          return { phase: 'setup', status, model, config }
        })
      })

      if (savedConfig?.setupComplete) {
        setState({
          phase: 'setup',
          status: { stage: 'checking', message: 'Resuming…' },
          model: savedConfig.model,
          config: { backend: savedConfig.backend, ollamaUrl: savedConfig.ollamaUrl }
        })
        window.api.startSetup(savedConfig.model, { backend: savedConfig.backend, ollamaUrl: savedConfig.ollamaUrl })
        return
      }

      const local = await window.api.listLocalModels()
      const hasDefault = local.some(
        (m) => m === DEFAULT_MODEL || m.startsWith(DEFAULT_MODEL + ':')
      )
      if (hasDefault && hasMLX) {
        setState({
          phase: 'setup',
          status: { stage: 'starting-mlx', message: 'Starting model runtime…' },
          model: DEFAULT_MODEL
        })
        window.api.startSetup(DEFAULT_MODEL)
        return
      }
      setState({
        phase: 'setup',
        status: { stage: 'checking', message: 'Welcome' },
        model: DEFAULT_MODEL
      })
    })()
    return () => {
      unsub?.()
      rawUnsub?.()
    }
  }, [])

  function handleSwitchModel(newModel: string): void {
    setState((prev) => {
      if (prev.phase !== 'ready') return prev
      if (prev.model === newModel) return prev
      return {
        phase: 'switching',
        model: prev.model,
        toModel: newModel,
        status: { stage: 'downloading-model', message: 'Switching model…' },
        config: prev.config
      }
    })
    window.api.switchModel(newModel, state.phase === 'ready' ? state.config : undefined)
  }

  function handleEnterSetup() {
    setState({
      phase: 'setup',
      status: { stage: 'checking', message: 'Welcome' },
      model: state.model,
      config: state.config
    })
  }

  if (state.phase === 'boot') {
    return <BootSplash />
  }

  if (state.phase === 'setup') {
    return (
      <div key="setup" className="anim-fade-in h-full w-full">
        <Setup
          status={state.status}
          model={state.model}
          config={state.config}
          onModelChange={(m) =>
            setState((s) => (s.phase === 'setup' ? { ...s, model: m } : s))
          }
          onStart={(model, config) => {
            setState({
              phase: 'setup',
              status: { stage: 'checking', message: 'Checking system…' },
              model,
              config
            })
            window.api.startSetup(model, config)
          }}
        />
      </div>
    )
  }

  if (state.phase === 'switching') {
    return (
      <div key="switching" className="anim-fade-in h-full w-full">
        <Chat model={state.model} config={state.config} onSwitchModel={handleSwitchModel} onEnterSetup={handleEnterSetup} />
        <SwitchingOverlay status={state.status} />
      </div>
    )
  }

  return (
    <div key="chat" className="anim-fade-scale h-full w-full">
      <Chat model={state.model} config={state.config} onSwitchModel={handleSwitchModel} onEnterSetup={handleEnterSetup} />
    </div>
  )
}

function BootSplash() {
  return (
    <div className="drag flex h-full w-full items-center justify-center">
      <div className="shimmer h-1 w-40 rounded-full" />
    </div>
  )
}

function SwitchingOverlay({ status }: { status: SetupStatus }) {
  return (
    <div className="anim-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="anim-fade-up flex flex-col items-center gap-4 rounded-2xl border border-white/10 bg-ink-950 px-10 py-8 shadow-2xl">
        <div className="shimmer h-1 w-32 rounded-full" />
        <p className="text-sm text-ink-200">{status.message}</p>
        {status.progress != null && status.progress > 0 && (
          <div className="w-48">
            <div className="h-1 w-full rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-white/60 transition-all duration-500"
                style={{ width: `${Math.round(status.progress * 100)}%` }}
              />
            </div>
            <p className="mt-1 text-center text-[10px] text-ink-400">
              {Math.round(status.progress * 100)}%
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
