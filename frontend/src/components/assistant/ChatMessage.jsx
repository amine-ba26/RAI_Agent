import { AlertTriangle, Bot, FileText, Quote, ShieldCheck, UserRound } from 'lucide-react'
import Badge from '../ui/Badge'

function SourceCitation({ source }) {
  return (
    <li className="rounded-xl border border-ink-200 bg-white px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <FileText className="h-3.5 w-3.5 text-ink-400" />
        <p className="text-[11px] font-semibold text-ink-800">{source.document_name}</p>
        <Badge tone={source.verified ? 'success' : 'warning'}>
          {source.verified ? 'Citation vérifiée' : 'Non vérifiée'}
        </Badge>
        <span className="text-[10px] text-ink-400">{source.page_label}</span>
      </div>
      {source.quotation ? (
        <blockquote className="mt-2 rounded-lg border-l-2 border-brand-300 bg-ink-50/70 px-2.5 py-1.5 text-[11px] leading-relaxed text-ink-700">
          <span className="mb-0.5 flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wide text-ink-400">
            <Quote className="h-2.5 w-2.5" /> Extrait
          </span>
          {source.quotation}
        </blockquote>
      ) : null}
      <p className="mt-1.5 text-[10px] leading-relaxed text-ink-500">{source.explanation}</p>
    </li>
  )
}

function renderAnswer(text) {
  const lines = String(text || '').split('\n')
  const nodes = []
  let list = []

  const flushList = () => {
    if (!list.length) return
    nodes.push(
      <ul key={`list-${nodes.length}`} className="list-disc space-y-1 pl-5">
        {list.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>,
    )
    list = []
  }

  lines.forEach((raw, index) => {
    const line = raw.trim()
    if (!line) {
      flushList()
      return
    }
    const bullet = line.match(/^[-•*]\s+(.*)$/)
    if (bullet) {
      list.push(bullet[1])
      return
    }
    flushList()
    const heading = line.match(/^#{1,3}\s+(.*)$/)
    if (heading) {
      nodes.push(
        <p key={index} className="font-semibold text-ink-900">
          {heading[1]}
        </p>,
      )
      return
    }
    nodes.push(<p key={index}>{line}</p>)
  })
  flushList()
  return nodes
}

export default function ChatMessage({ message }) {
  if (message.role === 'user') {
    return (
      <div className="flex items-start justify-end gap-2.5">
        <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-brand-600 px-4 py-2.5 text-sm leading-relaxed text-white shadow-sm">
          {message.content}
        </div>
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-ink-200 bg-white text-ink-500">
          <UserRound className="h-4 w-4" />
        </div>
      </div>
    )
  }

  if (message.kind === 'error') {
    return (
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-rose-100 bg-rose-50 text-rose-600">
          <AlertTriangle className="h-4 w-4" />
        </div>
        <div className="max-w-[90%] rounded-2xl rounded-tl-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs leading-relaxed text-rose-800">
          <p className="font-semibold">L'assistant n'a pas pu répondre.</p>
          <p className="mt-1">{message.content}</p>
        </div>
      </div>
    )
  }

  if (message.kind === 'intro') {
    return (
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-brand-100 bg-brand-50 text-brand-700">
          <Bot className="h-4 w-4" />
        </div>
        <div className="max-w-[90%] rounded-2xl rounded-tl-md border border-ink-200 bg-white px-4 py-3 text-xs leading-relaxed text-ink-600 shadow-sm">
          {message.content}
        </div>
      </div>
    )
  }

  const response = message.response
  const sources = response?.sources || []
  const limitations = response?.limitations || []

  return (
    <div className="flex items-start gap-2.5">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-brand-100 bg-brand-50 text-brand-700">
        <Bot className="h-4 w-4" />
      </div>
      <div className="min-w-0 max-w-[92%] space-y-3 rounded-2xl rounded-tl-md border border-ink-200 bg-white px-4 py-3 shadow-sm">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-400">
          <ShieldCheck className="h-3 w-3 text-brand-600" /> Réponse documentaire
        </p>
        <div className="space-y-2 text-sm leading-relaxed text-ink-800">
          {renderAnswer(response?.answer)}
        </div>

        {sources.length ? (
          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-400">
              Sources
            </p>
            <ul className="space-y-2">
              {sources.map((source, index) => (
                <SourceCitation key={`${source.document_name}-${index}`} source={source} />
              ))}
            </ul>
          </div>
        ) : null}

        {limitations.length ? (
          <div className="rounded-xl border border-amber-100 bg-amber-50/70 px-3 py-2">
            <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
              <AlertTriangle className="h-3 w-3" /> À noter
            </p>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-amber-900">
              {limitations.map((limitation, index) => (
                <li key={`${limitation}-${index}`}>{limitation}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="rounded-xl border border-brand-100 bg-brand-50 px-3 py-2 text-[10px] leading-relaxed text-brand-800">
          <p className="font-semibold">Validation humaine requise.</p>
          <p className="mt-1">
            {response?.human_validation_message ||
              "Cette analyse est une assistance documentaire. Elle ne constitue pas une décision de recrutement."}
          </p>
        </div>
      </div>
    </div>
  )
}
