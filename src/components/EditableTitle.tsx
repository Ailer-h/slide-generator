interface EditableTitleProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

export function EditableTitle({
  value,
  onChange,
  placeholder = 'Título da apresentação',
}: EditableTitleProps) {
  return (
    <input
      className="editable-title"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      aria-label="Título da apresentação"
      title="Clique para editar o título da apresentação"
      spellCheck={false}
    />
  )
}
