export function printHtmlContent(title: string, html: string) {
  if (typeof window === 'undefined') return

  const iframe = document.createElement('iframe')
  iframe.title = title
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  iframe.style.opacity = '0'
  iframe.style.pointerEvents = 'none'

  const doc = `<!DOCTYPE html>
    <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${title}</title>
        <style>
          html, body {
            margin: 0;
            padding: 0;
            background: #fff;
            color: #111827;
            font-family: Arial, sans-serif;
          }
          body { height: auto; }
          @page { margin: 0; size: auto; }

          @media print {
            html, body {
              height: auto !important;
              min-height: 0 !important;
              overflow: visible !important;
            }
          }
        </style>
      </head>
      <body>${html}</body>
    </html>`

  iframe.srcdoc = doc
  document.body.appendChild(iframe)

  const triggerPrint = () => {
    const iframeWindow = iframe.contentWindow
    if (!iframeWindow) return

    iframeWindow.focus()
    iframeWindow.print()

    setTimeout(() => {
      iframe.remove()
    }, 1200)
  }

  iframe.onload = triggerPrint
}
