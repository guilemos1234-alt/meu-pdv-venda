import { printHtmlContent } from '@/lib/print'

export type SaleReceiptFormat = 'A4' | 'Cupom80mm'

export interface SaleReceiptItem {
  nome: string
  quantidade: number
  preco: number
}

export interface SaleReceiptData {
  data: Date
  cliente: string
  pagamento: string
  total: number
  itens: SaleReceiptItem[]
  numeroVenda?: string
}

export function printSaleReceipt(venda: SaleReceiptData, formato: SaleReceiptFormat) {
  const escapeHtml = (value: string) =>
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;')

  const produtos = venda.itens.map((item) => {
    const nome = escapeHtml(item.nome)
    const quantidade = Number.isFinite(item.quantidade) ? item.quantidade : 0
    const preco = Number.isFinite(item.preco) ? item.preco : 0

    return `
      <tr>
        <td>${nome}</td>
        <td class="qty">${quantidade}</td>
        <td class="money">R$ ${preco.toFixed(2)}</td>
        <td class="money"><strong>R$ ${(preco * quantidade).toFixed(2)}</strong></td>
      </tr>
    `
  }).join('')

  const cliente = escapeHtml(venda.cliente)
  const pagamento = escapeHtml(venda.pagamento)
  const numeroVenda = venda.numeroVenda ? escapeHtml(venda.numeroVenda) : 'Não informado'

  const estiloA4 = `
    body { font-family: Arial, sans-serif; padding: 36px; max-width: 800px; margin: 0 auto; color: #111827; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; border-bottom: 2px solid #111827; padding-bottom: 16px; }
    .brand h1 { font-size: 25px; margin: 0 0 8px; letter-spacing: 0.5px; }
    .brand p, .document p { margin: 3px 0; font-size: 12px; }
    .document { text-align: right; }
    .document h2 { font-size: 16px; margin: 0 0 8px; }
    .customer-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 18px; }
    .info-card { border: 1px solid #d1d5db; border-radius: 6px; padding: 10px 12px; font-size: 13px; }
    .info-card p { margin: 4px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { background: #111827; color: #fff; font-size: 12px; text-align: left; padding: 9px 8px; }
    td { border-bottom: 1px solid #d1d5db; padding: 9px 8px; font-size: 13px; }
    td.qty, td.money { text-align: right; white-space: nowrap; }
    th:nth-child(n+2) { text-align: right; }
    .total { display: flex; justify-content: flex-end; margin-top: 14px; }
    .total-box { width: 260px; border: 2px solid #111827; padding: 10px 14px; display: flex; justify-content: space-between; font-size: 18px; }
    .terms { margin-top: 24px; border-top: 1px solid #9ca3af; padding-top: 12px; font-size: 11px; line-height: 1.45; }
    .terms h3 { font-size: 14px; margin: 0 0 8px; }
    .terms p { margin: 5px 0; }
    .warranty-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 16px; margin: 8px 0 10px; }
    .warranty-item { border: 1px solid #d1d5db; padding: 8px 10px; border-radius: 4px; }
    .signature { margin-top: 26px; text-align: center; }
    .signature-line { width: 280px; border-top: 1px solid #111827; margin: 0 auto 5px; }
    .footer { text-align: center; margin-top: 18px; font-size: 11px; color: #4b5563; }
  `

  const estiloCupom = `
    body { font-family: Arial, sans-serif; padding: 8px; max-width: 80mm; margin: 0 auto; color: #111827; }
    .header { text-align: center; border-bottom: 1px solid #111827; padding-bottom: 7px; margin-bottom: 7px; }
    .brand h1 { font-size: 14px; margin: 0 0 4px; }
    .brand p, .document p { margin: 1px 0; font-size: 9px; }
    .document h2 { font-size: 12px; margin: 5px 0 3px; }
    .info-card { font-size: 9px; border-bottom: 1px dashed #9ca3af; padding: 4px 0; }
    .info-card p { margin: 2px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; table-layout: fixed; }
    th { background: #111827; color: #fff; font-size: 8px; padding: 5px 2px; text-align: left; }
    td { border-bottom: 1px solid #d1d5db; padding: 5px 2px; font-size: 8px; overflow-wrap: anywhere; }
    th:nth-child(n+2), td.qty, td.money { text-align: right; }
    th:first-child { width: 43%; }
    .total { display: flex; justify-content: space-between; border-top: 2px solid #111827; border-bottom: 2px solid #111827; margin-top: 7px; padding: 7px 2px; font-size: 12px; }
    .terms { margin-top: 9px; border-top: 1px solid #9ca3af; padding-top: 7px; font-size: 8px; line-height: 1.35; }
    .terms h3 { font-size: 10px; margin: 0 0 5px; }
    .terms p { margin: 3px 0; }
    .warranty-item { margin: 3px 0; }
    .signature { margin-top: 18px; text-align: center; font-size: 8px; }
    .signature-line { border-top: 1px solid #111827; margin: 0 18px 3px; }
    .footer { text-align: center; margin-top: 8px; font-size: 8px; }
  `

  const html = `
    <div class="header">
      <div class="brand">
        <h1>RECIBO DE VENDA</h1>
        <p><strong>CNPJ:</strong> 40.886.747/0001-80</p>
        <p><strong>WhatsApp:</strong> (11)97209-8349</p>
        <p><strong>Endereço:</strong> Rua Martim Tenório, 65 - Lapa</p>
        <p>São Paulo</p>
      </div>
      <div class="document">
        <h2>Nº ${numeroVenda}</h2>
        <p><strong>Emissão:</strong> ${venda.data.toLocaleDateString('pt-BR')}</p>
        <p>${venda.data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>
      </div>
    </div>

    <div class="customer-grid">
      <div class="info-card">
        <p><strong>Cliente</strong></p>
        <p>${cliente}</p>
      </div>
      <div class="info-card">
        <p><strong>Forma de pagamento</strong></p>
        <p>${pagamento}</p>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Produto</th>
          <th>Qtd.</th>
          <th>Preço unitário</th>
          <th>Subtotal</th>
        </tr>
      </thead>
      <tbody>${produtos}</tbody>
    </table>

    <div class="total">
      <div class="total-box">
        <strong>TOTAL</strong>
        <strong>R$ ${venda.total.toFixed(2)}</strong>
      </div>
    </div>

    <div class="terms">
      <h3>Termos de Garantia</h3>
      <div class="warranty-grid">
        <div class="warranty-item"><strong>Celulares Seminovos e Usados:</strong> Garantia de 6 meses.</div>
        <div class="warranty-item"><strong>Celulares Lacrados:</strong> Garantia de 1 ano.</div>
        <div class="warranty-item"><strong>Fones da marca Kaidi:</strong> Garantia de 1 ano.</div>
        <div class="warranty-item"><strong>Carregadores Kaidi e Peining:</strong> Garantia de 6 meses.</div>
        <div class="warranty-item"><strong>Peças:</strong> Garantia de 3 meses.</div>
        <div class="warranty-item"><strong>Demais produtos:</strong> Garantia de 3 meses.</div>
      </div>
      <p><strong>Condição geral:</strong> É obrigatória a apresentação do produto na embalagem original, com todos os acessórios e esta via do recibo.</p>
      <p>O produto e os selos de garantia não podem apresentar sinais de violação ou rasuras.</p>
      <p>A garantia não cobre defeitos ou danos causados por mau uso, quedas ou impactos, contato com água ou umidade, uso de acessórios inadequados, reparos ou alterações por terceiros não autorizados, nem violação ou rasura dos selos de garantia.</p>
      <p><strong>Telas com riscos, quebras, flex rasgado ou que não estejam livres de colas ou silicones não serão substituídas.</strong></p>
    </div>

    <div class="signature">
      <div class="signature-line"></div>
      <p>Assinatura do responsável / cliente</p>
    </div>
    <div class="footer">Documento emitido pelo sistema de vendas • Obrigado pela preferência!</div>
  `

  printHtmlContent(
    'Recibo de Venda',
    `<style>${formato === 'A4' ? estiloA4 : estiloCupom}</style>${html}`
  )
}
