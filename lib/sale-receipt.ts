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
}

export function printSaleReceipt(venda: SaleReceiptData, formato: SaleReceiptFormat) {
  const produtos = venda.itens.map((item) =>
    `<div style="display: flex; justify-content: space-between; margin: 5px 0;">
      <span>${item.nome} x${item.quantidade}</span>
      <span>R$ ${(item.preco * item.quantidade).toFixed(2)}</span>
    </div>`
  ).join('')

  const estiloA4 = `
    body { font-family: Arial, sans-serif; padding: 40px; max-width: 800px; margin: 0 auto; }
    .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #000; padding-bottom: 15px; }
    .header h2 { font-size: 24px; margin: 0; }
    .info { margin-bottom: 15px; font-size: 14px; }
    .info p { margin: 5px 0; }
    .produtos { margin: 20px 0; }
    .produtos h3 { font-size: 18px; margin-bottom: 10px; }
    .total { font-weight: bold; font-size: 24px; margin-top: 30px; border-top: 2px solid #000; padding-top: 15px; text-align: right; }
    .footer { text-align: center; margin-top: 40px; font-size: 14px; }
  `

  const estiloCupom = `
    body { font-family: Arial, sans-serif; padding: 10px; max-width: 80mm; margin: 0 auto; }
    .header { text-align: center; margin-bottom: 10px; border-bottom: 1px solid #000; padding-bottom: 5px; }
    .header h2 { font-size: 14px; margin: 0; }
    .info { margin-bottom: 5px; font-size: 10px; }
    .info p { margin: 2px 0; }
    .produtos { margin: 10px 0; }
    .produtos h3 { font-size: 12px; margin-bottom: 5px; }
    .total { font-weight: bold; font-size: 14px; margin-top: 10px; border-top: 1px solid #000; padding-top: 5px; text-align: right; }
    .footer { text-align: center; margin-top: 10px; font-size: 10px; }
  `

  const html = `
    <div class="header">
      <h2>RECIBO DE VENDA</h2>
      <div class="info">
        <p><strong>CNPJ:</strong> 40.886.747/0001-80</p>
        <p><strong>WhatsApp:</strong> (11)97209-8349</p>
        <p><strong>Endereço:</strong> Rua Martim Tenório, 65 - Lapa</p>
        <p>São Paulo</p>
      </div>
    </div>
    <div class="info">
      <p><strong>Data:</strong> ${venda.data.toLocaleDateString('pt-BR')} ${venda.data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>
      <p><strong>Cliente:</strong> ${venda.cliente}</p>
      <p><strong>Pagamento:</strong> ${venda.pagamento}</p>
    </div>
    <div class="info">
      <h3>Produtos:</h3>
      ${produtos}
    </div>
    <div class="total">
      <p>TOTAL: R$ ${venda.total.toFixed(2)}</p>
    </div>
    <div class="footer">
      <p>Obrigado pela preferência!</p>
    </div>
    <div class="info">
      <h3>_________________________________________</h3>
      <h4>Condições Gerais: É obrigatória a apresentação do produto na embalagem original com todos os acessórios.</h4>
      <h4>O produto e os selos de garantia não podem apresentar sinais de violação ou rasuras.</h4>
      <h4>Garantia de fones da marca Kaidi: 1 ano.</h4>
      <h4>Garantia de carregadores da marca Kaidi e Peining: 6 meses.</h4>
      <h4>Garantia de peças: 3 meses.</h4>
      <h4>Garantia de demais produtos: 3 meses.</h4>
      <h4>A garantia não será válida se o produto for danificado por uso inadequado, água, impacto, ou se houver tentativa de reparo por terceiros.</h4>
      <h2>Telas que apresentarem riscos, quebras, flex rasgado ou não estiverem livres de colas ou silicones não serão substituídas.</h2>
    </div>
  `

  printHtmlContent(
    'Recibo de Venda',
    `<style>${formato === 'A4' ? estiloA4 : estiloCupom}</style>${html}`
  )
}
