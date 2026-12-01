// Texto con una parte destacada dentro de <mark> (el estilo lo pone `markClassName`).
// Si `highlight` no aparece en el texto, se muestra el texto tal cual.
function HighlightedText({ text, highlight, markClassName = '' }) {
  const index = highlight ? text.indexOf(highlight) : -1
  if (index < 0) return text

  return (
    <>
      {text.slice(0, index)}
      <mark className={markClassName}>{highlight}</mark>
      {text.slice(index + highlight.length)}
    </>
  )
}

export default HighlightedText
