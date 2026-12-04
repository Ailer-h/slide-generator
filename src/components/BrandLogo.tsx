interface BrandLogoProps {
  onClick?: () => void
}

export function BrandLogo({ onClick }: BrandLogoProps) {
  const image = (
    <img
      className="brand-logo"
      src={`${import.meta.env.BASE_URL}logo.png`}
      alt=""
      aria-hidden="true"
    />
  )

  if (!onClick) return image

  return (
    <button
      type="button"
      className="brand-logo-button"
      onClick={onClick}
      aria-label="Ir para apresentações recentes"
      title="Apresentações recentes"
    >
      {image}
    </button>
  )
}
