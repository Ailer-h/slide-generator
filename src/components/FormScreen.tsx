import { SectionFields } from './SectionFields'
import { ThemeToggle } from './ThemeToggle'
import { MASS_SECTIONS, type PresentationConfig } from '../lib/massOrder'
import type { SongOption } from '../lib/songLibrary'

interface FormScreenProps {
  config: PresentationConfig
  songs: SongOption[]
  slideCount: number
  onChange: (key: keyof PresentationConfig, value: string) => void
  onGenerate: () => void
  onOpenUpload: () => void
  onBack?: () => void
}

export function FormScreen({
  config,
  songs,
  slideCount,
  onChange,
  onGenerate,
  onOpenUpload,
  onBack,
}: FormScreenProps) {
  return (
    <div className="form-screen">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark">SG</span>
          <div>
            <h1>Slide Generator</h1>
            <p>Formulário da apresentação</p>
          </div>
        </div>
        <div className="header-info">
          <span className="template-badge">Template fixo</span>
          <span className="slide-count-badge">{slideCount} slides</span>
        </div>
        <div className="header-actions">
          <button type="button" onClick={onOpenUpload}>
            Enviar música (JSON)
          </button>
          {onBack && (
            <button type="button" onClick={onBack}>
              Voltar ao visualizador
            </button>
          )}
          <ThemeToggle />
        </div>
      </header>

      <div className="form-content">
        <div className="form-intro">
          <h2>Monte a celebração</h2>
          <p>Preencha os campos na ordem em que os slides devem aparecer.</p>
        </div>

        <div className="form-sections">
          {MASS_SECTIONS.map((section, index) => (
            <section key={section.key} className={`form-section ${section.kind === 'break' ? 'is-break' : ''}`}>
              <div className="form-section-header">
                <span className="form-section-number">{String(index + 1).padStart(2, '0')}</span>
                <h3>{section.label}</h3>
              </div>
              <div className="form-section-body">
                <SectionFields section={section} config={config} songs={songs} onChange={onChange} />
              </div>
            </section>
          ))}
        </div>
      </div>

      <footer className="form-footer">
        <span>{slideCount} slides serão gerados na ordem acima.</span>
        <button type="button" className="generate-button" onClick={onGenerate}>
          Gerar slides <span aria-hidden="true">→</span>
        </button>
      </footer>
    </div>
  )
}
