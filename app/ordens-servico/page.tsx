'use client'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { supabase, OrdemServico, ClienteLojista, ItemOrdemServico } from '@/lib/supabase'
import { printHtmlContent } from '@/lib/print'
import { jsPDF } from 'jspdf'
import { Plus, Edit, Trash2, Search, Wrench, ArrowRight, Filter, Calendar, Clock, CheckCircle, AlertCircle, XCircle, Loader2, Printer, Eye, MessageCircle } from 'lucide-react'

const ORDENS_POR_PAGINA = 9
const TAMANHO_PAGINA_RANKING = 1000

export default function OrdensServicoPage() {
  const [ordens, setOrdens] = useState<(OrdemServico & { cliente: ClienteLojista | null })[]>([])
  const [ordensRankeadas, setOrdensRankeadas] = useState<{
    aparelho: string | null
    modelo: string | null
    status: string
    data_conclusao: string | null
    data_entrada: string | null
  }[]>([])
  const [rankingLoading, setRankingLoading] = useState(true)
  const [rankingError, setRankingError] = useState(false)
  const [periodoRanking, setPeriodoRanking] = useState<5 | 10 | 30 | 90>(30)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedOrdem, setSelectedOrdem] = useState<(OrdemServico & { cliente: ClienteLojista | null; pecas?: ItemOrdemServico[] }) | null>(null)
  const [concluirModalOpen, setConcluirModalOpen] = useState(false)
  const [ordemParaConcluir, setOrdemParaConcluir] = useState<string | null>(null)
  const [metodoPagamento, setMetodoPagamento] = useState<'Débito' | 'Crédito' | 'Pix'>('Pix')
  const [parcelas, setParcelas] = useState<number>(1)

  useEffect(() => {
    fetchOrdens()
    fetchRankingAparelhos()
  }, [])

  async function fetchOrdens() {
    const { data, error } = await supabase
      .from('ordens_servico')
      .select('*')
      .order('data_entrada', { ascending: false })

    if (error) {
      console.error('Erro ao buscar ordens:', error)
    } else {
      // Carrega clientes em lote para evitar uma consulta por ordem.
      const clienteIds = Array.from(
        new Set((data || []).map((ordem) => ordem.cliente_id).filter(Boolean))
      ) as string[]

      let clientesMap = new Map<string, ClienteLojista>()
      if (clienteIds.length > 0) {
        const { data: clientesData, error: clientesError } = await supabase
          .from('clientes_lojistas')
          .select('id, nome_loja, whatsapp, email')
          .in('id', clienteIds)

        if (clientesError) {
          console.error('Erro ao buscar clientes das ordens:', clientesError)
        } else {
          clientesMap = new Map((clientesData || []).map((cliente) => [cliente.id, cliente as ClienteLojista]))
        }
      }

      const ordensComClientes = (data || []).map((ordem) => ({
        ...ordem,
        cliente: ordem.cliente_id ? clientesMap.get(ordem.cliente_id) || null : null,
      }))

      setOrdens(ordensComClientes)
    }
    setLoading(false)
  }

  async function fetchRankingAparelhos() {
    const registros: {
      aparelho: string | null
      modelo: string | null
      status: string
      data_conclusao: string | null
      data_entrada: string | null
    }[] = []
    let offset = 0
    let totalRegistros = 0

    do {
      const { data, error, count } = await supabase
        .from('ordens_servico')
        .select('aparelho, modelo, status, data_conclusao, data_entrada', { count: 'exact' })
        .order('id', { ascending: true })
        .range(offset, offset + TAMANHO_PAGINA_RANKING - 1)

      if (error) {
        console.error('Erro ao carregar ranking de aparelhos:', error)
        setRankingError(true)
        setRankingLoading(false)
        return
      }

      if (offset === 0) {
        if (count === null) {
          console.error('Erro ao carregar ranking de aparelhos: não foi possível contar os registros.')
          setRankingError(true)
          setRankingLoading(false)
          return
        }
        totalRegistros = count
      }

      const pagina = data || []
      if (pagina.length === 0 && offset < totalRegistros) {
        console.error('Erro ao carregar ranking de aparelhos: a paginação terminou antes de carregar todos os registros.')
        setRankingError(true)
        setRankingLoading(false)
        return
      }

      registros.push(...pagina)
      offset += pagina.length
    } while (offset < totalRegistros)

    setOrdensRankeadas(registros)
    setRankingLoading(false)
  }

  const rankingAparelhos = useMemo(() => {
    const dataMinima = Date.now() - periodoRanking * 24 * 60 * 60 * 1000
    const aparelhosPorConsertos = new Map<string, { nome: string; quantidade: number }>()
    ordensRankeadas.forEach((ordem) => {
      if (ordem.status !== 'Concluído' && ordem.status !== 'Concluída') return

      const dataReferencia = ordem.data_conclusao || ordem.data_entrada
      const timestamp = dataReferencia ? new Date(dataReferencia).getTime() : Number.NaN
      if (!Number.isFinite(timestamp) || timestamp < dataMinima) return

      const aparelho = (ordem.aparelho || '').trim().replace(/\s+/g, ' ')
      if (!aparelho) return

      const modelo = (ordem.modelo || '').trim().replace(/\s+/g, ' ')
      const chave = `${aparelho.toLocaleLowerCase('pt-BR')}|${modelo.toLocaleLowerCase('pt-BR')}`
      const nome = modelo ? `${aparelho} · ${modelo}` : aparelho
      const existente = aparelhosPorConsertos.get(chave)

      if (existente) {
        existente.quantidade += 1
      } else {
        aparelhosPorConsertos.set(chave, { nome, quantidade: 1 })
      }
    })

    return Array.from(aparelhosPorConsertos.values())
      .sort((a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [ordensRankeadas, periodoRanking])

  async function deleteOrdem(id: string) {
    if (!confirm('Tem certeza que deseja excluir esta ordem de serviço?')) return

    const { error } = await supabase.from('ordens_servico').delete().eq('id', id)

    if (error) {
      alert('Erro ao excluir ordem: ' + error.message)
    } else {
      fetchOrdens()
    }
  }

  function abrirModalConcluir(id: string) {
    setOrdemParaConcluir(id)
    setMetodoPagamento('Pix')
    setParcelas(1)
    setConcluirModalOpen(true)
  }

  function buildOrdemServicoHtml(ordemParaImprimir: any) {
    const estiloA4 = `
      @page { margin: 0; }
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      body { font-family: Arial, sans-serif; margin: 0; padding: 20px; font-size: 11px; line-height: 1.3; color: #111827; }
      .container { max-width: 210mm; margin: 0 auto; border: 2px solid #000; background: #fff; }
      .header { background: #111827; color: #fff; padding: 15px; text-align: center; }
      .header h1 { margin: 0; font-size: 18px; }
      .header p { margin: 5px 0 0 0; font-size: 10px; }
      .content { padding: 15px; }
      .section { margin-bottom: 15px; }
      .section-title { background: #f3f4f6; padding: 8px 12px; font-weight: bold; color: #111827; margin-bottom: 10px; border-left: 4px solid #111827; }
      .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
      .info-item { display: flex; }
      .info-label { font-weight: bold; color: #111827; min-width: 100px; }
      .info-value { color: #1f2937; }
      .pecas-table { width: 100%; border-collapse: collapse; margin-top: 10px; }
      .pecas-table th { background: #e5e7eb; color: #111827; padding: 8px; text-align: left; font-weight: bold; border-bottom: 2px solid #111827; }
      .pecas-table td { padding: 8px; border-bottom: 1px solid #111827; color: #111827; }
      .terms { background: #f3f4f6; padding: 12px; border-left: 4px solid #111827; margin-top: 15px; font-size: 9px; color: #111827; }
      .terms h3 { margin: 0 0 8px 0; color: #111827; font-size: 10px; }
      .terms p { margin: 4px 0; color: #111827; }
      .signature { margin-top: 20px; display: grid; grid-template-columns: 1fr 1fr; gap: 40px; }
      .signature-box { text-align: center; padding-top: 40px; border-top: 1px solid #000; color: #111827; }
    `

    const dataEntrada = ordemParaImprimir.data_entrada ? new Date(ordemParaImprimir.data_entrada).toLocaleDateString('pt-BR') : 'N/A'
    const dataPrevisao = ordemParaImprimir.data_previsao_entrega ? formatDateString(ordemParaImprimir.data_previsao_entrega) : 'A definir'

    return `
      <style>${estiloA4}</style>
      <div class="container">
        <div class="header">
          <h1>ORDEM DE SERVIÇO - ULTRA CELL</h1>
          <p>CNPJ: 40.886.908/0001-69 | WhatsApp: (11)97209-8349</p>
          <p>Rua Martim Tenório, 65 - Lapa - São Paulo</p>
        </div>

        <div class="content">
          <div class="section">
            <div class="section-title">DADOS DO CLIENTE</div>
            <div class="info-grid">
              <div class="info-item">
                <span class="info-label">Nome:</span>
                <span class="info-value">${ordemParaImprimir.cliente?.nome_loja || 'Cliente não informado'}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Data Entrada:</span>
                <span class="info-value">${dataEntrada}</span>
              </div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">DADOS DO APARELHO</div>
            <div class="info-grid">
              <div class="info-item">
                <span class="info-label">Aparelho:</span>
                <span class="info-value">${ordemParaImprimir.aparelho || 'N/A'}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Modelo:</span>
                <span class="info-value">${ordemParaImprimir.modelo || 'N/A'}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Problema:</span>
                <span class="info-value">${ordemParaImprimir.problema_descricao || 'N/A'}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Previsão:</span>
                <span class="info-value">${dataPrevisao}</span>
              </div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">SERVIÇO REALIZADO</div>
            <div class="info-grid">
              <div class="info-item">
                <span class="info-label">Serviço:</span>
                <span class="info-value">${ordemParaImprimir.solucao || 'N/A'}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Valor:</span>
                <span class="info-value">${ordemParaImprimir.valor ? 'R$ ' + ordemParaImprimir.valor.toFixed(2) : 'A definir'}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Status:</span>
                <span class="info-value">${ordemParaImprimir.status}</span>
              </div>
            </div>
            ${ordemParaImprimir.pecas && ordemParaImprimir.pecas.length > 0 ? `
              <table class="pecas-table">
                <thead>
                  <tr>
                    <th>Peça</th>
                    <th>Qtd</th>
                    <th>Preço</th>
                  </tr>
                </thead>
                <tbody>
                  ${ordemParaImprimir.pecas.map((peca: any) => `
                    <tr>
                      <td>${peca.peca_nome}</td>
                      <td>${peca.quantidade}</td>
                      <td>${peca.preco_venda ? 'R$ ' + peca.preco_venda.toFixed(2) : '-'}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            ` : ''}
          </div>

          <div class="terms">
            <h3>⚠️ TERMOS DE GARANTIA E ABANDONO</h3>
            <p><strong>GARANTIA:</strong> 180 dias para telas OLED/original e baterias, 90 dias para outros serviços. Não cobre danos por uso inadequado, queda, líquidos ou reparo por terceiros.</p>
            <p><strong>ABANDONO:</strong> Equipamento abandonado após 30 dias da notificação. Taxa de armazenamento: R$ 5,00/dia. Após 60 dias, pode ser descartado.</p>
            <p><strong>APARELHO DESLIGADO:</strong> Garantia cobre apenas o serviço realizado, não avarias não testadas no recebimento.</p>
          </div>

          <div class="signature">
            <div class="signature-box">Cliente</div>
            <div class="signature-box">Ultra Cell</div>
          </div>
        </div>
      </div>
    `
  }

  async function abrirModalImprimir(ordem: OrdemServico & { cliente: ClienteLojista | null }) {
    const { data: pecasData } = await supabase
      .from('itens_ordem_servico')
      .select('*')
      .eq('ordem_servico_id', ordem.id)

    const ordemParaImprimir = { ...ordem, pecas: pecasData || [] }
    const html = buildOrdemServicoHtml(ordemParaImprimir)

    printHtmlContent('Ordem de Serviço', html)
  }

  async function enviarWhatsApp(ordem: OrdemServico & { cliente: ClienteLojista | null }) {
    if (!ordem.cliente?.whatsapp) {
      alert('Cliente não possui WhatsApp cadastrado')
      return
    }

    const numeroLimpo = ordem.cliente.whatsapp.replace(/\D/g, '')
    const numeroFormatado = numeroLimpo.startsWith('55') ? numeroLimpo : `55${numeroLimpo}`

    const { data: pecasData } = await supabase
      .from('itens_ordem_servico')
      .select('*')
      .eq('ordem_servico_id', ordem.id)

    const ordemParaImprimir = { ...ordem, pecas: pecasData || [] }
    const html = buildOrdemServicoHtml(ordemParaImprimir)

    const pdfDoc = new jsPDF({ unit: 'pt', format: 'a4' })
    const container = document.createElement('div')
    container.innerHTML = html
    container.style.width = '794px'
    container.style.padding = '0'
    container.style.margin = '0'
    container.style.background = '#fff'

    const fileName = `ordem-servico-${ordem.id}.pdf`
    const whatsappMessage = `Olá ${ordem.cliente.nome_loja}! Segue a ordem de serviço para o ${ordem.aparelho} modelo ${ordem.modelo || ''}.`
    const shareUrl = `https://wa.me/${numeroFormatado}?text=${encodeURIComponent(whatsappMessage)}&source=web`

    const pdfBlob = await new Promise<Blob>((resolve, reject) => {
      pdfDoc.html(container, {
        x: 0,
        y: 0,
        width: 595,
        windowWidth: 794,
        autoPaging: 'text',
        callback: (doc) => {
          try {
            resolve(doc.output('blob'))
          } catch (error) {
            reject(error)
          }
        },
      })
    })

    const fileUrl = URL.createObjectURL(pdfBlob)

    const canShareFiles = !!navigator.share && navigator.userAgent.includes('Mobile')
    if (canShareFiles) {
      try {
        const shareData = {
          title: 'Ordem de Serviço',
          text: whatsappMessage,
          files: [new File([pdfBlob], fileName, { type: 'application/pdf' })],
        }
        if (navigator.canShare && navigator.canShare(shareData)) {
          await navigator.share(shareData)
          return
        }
      } catch (error) {
        console.warn('Falha ao compartilhar PDF no WhatsApp:', error)
      }
    }

    const downloadLink = document.createElement('a')
    downloadLink.href = fileUrl
    downloadLink.download = fileName
    downloadLink.target = '_blank'
    downloadLink.rel = 'noopener noreferrer'
    document.body.appendChild(downloadLink)
    downloadLink.click()
    downloadLink.remove()

    window.open(shareUrl, '_blank', 'noopener,noreferrer')
    setTimeout(() => URL.revokeObjectURL(fileUrl), 15000)
  }

  const formatDateString = (value?: string | null) => {
    if (!value) return ''
    const [datePart] = value.split('T')
    const [year, month, day] = datePart.split('-')
    return year && month && day ? `${day}/${month}/${year}` : datePart
  }

  const formatLocalTimestamp = (date: Date) => {
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  }

  async function confirmarConclusao() {
    if (!ordemParaConcluir) return

    const updateData: any = {
      status: 'Concluído',
      data_conclusao: formatLocalTimestamp(new Date()),
      metodo_pagamento: metodoPagamento,
    }

    if (metodoPagamento === 'Crédito') {
      updateData.parcelas = parcelas
    }

    const { error } = await supabase
      .from('ordens_servico')
      .update(updateData)
      .eq('id', ordemParaConcluir)

    if (error) {
      alert('Erro ao concluir ordem: ' + error.message)
    } else {
      fetchOrdens()
      setConcluirModalOpen(false)
      setOrdemParaConcluir(null)
    }
  }

  const filteredOrdens = ordens.filter(ordem => {
    const matchesSearch = 
      ordem.aparelho.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ordem.problema_descricao.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ordem.cliente?.nome_loja.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ordem.modelo?.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesStatus = statusFilter ? ordem.status === statusFilter : true
    
    return matchesSearch && matchesStatus
  })

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, statusFilter])

  useEffect(() => {
    const totalPaginas = Math.max(1, Math.ceil(filteredOrdens.length / ORDENS_POR_PAGINA))
    if (currentPage > totalPaginas) {
      setCurrentPage(totalPaginas)
    }
  }, [filteredOrdens.length, currentPage])

  const totalPaginas = Math.max(1, Math.ceil(filteredOrdens.length / ORDENS_POR_PAGINA))
  const inicioPagina = (currentPage - 1) * ORDENS_POR_PAGINA
  const ordensPaginadas = filteredOrdens.slice(inicioPagina, inicioPagina + ORDENS_POR_PAGINA)

  const statusColors = {
    'Pendente': { bg: 'bg-yellow-100', text: 'text-yellow-700', icon: AlertCircle, border: 'border-yellow-200' },
    'Em andamento': { bg: 'bg-blue-100', text: 'text-blue-700', icon: Loader2, border: 'border-blue-200' },
    'Aguardando peça': { bg: 'bg-orange-100', text: 'text-orange-700', icon: Clock, border: 'border-orange-200' },
    'Concluído': { bg: 'bg-green-100', text: 'text-green-700', icon: CheckCircle, border: 'border-green-200' },
    'Cancelado': { bg: 'bg-red-100', text: 'text-red-700', icon: XCircle, border: 'border-red-200' },
  }

  const statusCounts = {
    'Pendente': ordens.filter(o => o.status === 'Pendente').length,
    'Em andamento': ordens.filter(o => o.status === 'Em andamento').length,
    'Aguardando peça': ordens.filter(o => o.status === 'Aguardando peça').length,
    'Concluído': ordens.filter(o => o.status === 'Concluído').length,
    'Cancelado': ordens.filter(o => o.status === 'Cancelado').length,
  }

  const valorTotal = ordens.reduce((sum, o) => sum + (o.valor || 0), 0)

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header Section */}
      <section className="bg-gradient-to-br from-orange-600 to-orange-500 text-white py-12 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-orange-200 text-sm mb-2">
                <Wrench className="w-4 h-4" />
                <span>Gestão de Ordens de Serviço</span>
              </div>
              <h1 className="text-3xl md:text-4xl font-bold">Ordens de Serviço</h1>
              <p className="text-orange-100 mt-2">Gerencie os consertos e reparos</p>
            </div>
            <Link
              href="/ordens-servico/novo"
              className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-orange-500 to-orange-600 text-white px-6 py-3 rounded-xl font-semibold hover:from-orange-600 hover:to-orange-700 transition-all shadow-lg"
            >
              <Plus className="w-5 h-5" />
              Nova OS
            </Link>
          </div>
        </div>
      </section>

      {/* Stats Cards */}
      <section className="px-4 -mt-6">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
            <div className="bg-white rounded-xl shadow-md p-6">
              <p className="text-3xl font-bold text-slate-900">{ordens.length}</p>
              <p className="text-sm text-gray-500">Total</p>
            </div>
            <div className="bg-white rounded-xl shadow-md p-6">
              <p className="text-3xl font-bold text-yellow-600">{statusCounts['Pendente']}</p>
              <p className="text-sm text-gray-500">Pendentes</p>
            </div>
            <div className="bg-white rounded-xl shadow-md p-6">
              <p className="text-3xl font-bold text-blue-600">{statusCounts['Em andamento']}</p>
              <p className="text-sm text-gray-500">Em andamento</p>
            </div>
            <div className="bg-white rounded-xl shadow-md p-6">
              <p className="text-3xl font-bold text-orange-600">{statusCounts['Aguardando peça']}</p>
              <p className="text-sm text-gray-500">Aguardando</p>
            </div>
            <div className="bg-white rounded-xl shadow-md p-6">
              <p className="text-3xl font-bold text-green-600">{statusCounts['Concluído']}</p>
              <p className="text-sm text-gray-500">Concluídos</p>
            </div>
            <div className="bg-white rounded-xl shadow-md p-6">
              <p className="text-3xl font-bold text-purple-600">R$ {valorTotal.toFixed(2)}</p>
              <p className="text-sm text-gray-500">Valor Total</p>
            </div>
          </div>
        </div>
      </section>

      {/* Search and Filter */}
      <section className="py-8 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row gap-4 mb-6">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar por aparelho, cliente, problema..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
            <div className="relative">
              <Filter className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="pl-12 pr-8 py-3 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 appearance-none"
              >
                <option value="">Todos os status</option>
                <option value="Pendente">Pendente</option>
                <option value="Em andamento">Em andamento</option>
                <option value="Aguardando peça">Aguardando peça</option>
                <option value="Concluído">Concluído</option>
                <option value="Cancelado">Cancelado</option>
              </select>
            </div>
          </div>

          {/* Orders Grid */}
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600"></div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {ordensPaginadas.map((ordem) => {
                const statusStyle = statusColors[ordem.status]
                const StatusIcon = statusStyle.icon
                return (
                  <div key={ordem.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-lg transition-shadow">
                    <div className={`p-4 border-b ${statusStyle.border} bg-gradient-to-r ${statusStyle.bg}`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <StatusIcon className="w-4 h-4" />
                          <span className="text-sm font-semibold">{ordem.status}</span>
                        </div>
                        <span className="font-mono text-xs text-gray-600">
                          #{ordem.id.slice(0, 8).toUpperCase()}
                        </span>
                      </div>
                    </div>
                    
                    <div className="p-6">
                      <div className="flex items-start gap-3 mb-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-orange-100 to-orange-200 rounded-xl flex items-center justify-center flex-shrink-0">
                          <Wrench className="w-6 h-6 text-orange-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold text-slate-900 truncate">{ordem.aparelho}</h3>
                          {ordem.modelo && (
                            <p className="text-sm text-gray-500">{ordem.modelo}</p>
                          )}
                        </div>
                      </div>

                      {ordem.cliente && (
                        <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                          <p className="font-medium text-slate-900 text-sm">{ordem.cliente.nome_loja}</p>
                          {ordem.cliente.whatsapp && (
                            <p className="text-xs text-gray-500">{ordem.cliente.whatsapp}</p>
                          )}
                        </div>
                      )}

                      <div className="mb-4">
                        <p className="text-sm text-gray-500 line-clamp-2">{ordem.problema_descricao}</p>
                      </div>

                      <div className="flex items-center justify-between text-sm text-gray-600 mb-4">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4" />
                          <span>{new Date(ordem.data_entrada).toLocaleDateString('pt-BR')}</span>
                        </div>
                        {ordem.valor && (
                          <span className="font-bold text-slate-900">R$ {ordem.valor.toFixed(2)}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={async () => {
                            // Buscar peças da ordem
                            const { data: pecasData } = await supabase
                              .from('itens_ordem_servico')
                              .select('*')
                              .eq('ordem_servico_id', ordem.id)
                            setSelectedOrdem({ ...ordem, pecas: pecasData || [] })
                          }}
                          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm"
                        >
                          <Eye className="w-4 h-4" />
                          Detalhes
                        </button>
                        <button
                          onClick={() => abrirModalImprimir(ordem)}
                          className="p-2 text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                          title="Imprimir"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => enviarWhatsApp(ordem)}
                          className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                          title="Enviar WhatsApp"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </button>
                        {ordem.status !== 'Concluído' && (
                          <button
                            onClick={() => abrirModalConcluir(ordem.id)}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                            title="Concluir assistência"
                          >
                            <CheckCircle className="w-4 h-4" />
                          </button>
                        )}
                        <Link
                          href={`/ordens-servico/${ordem.id}`}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        >
                          <Edit className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => deleteOrdem(ordem.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {!loading && filteredOrdens.length > 0 && (
            <div className="mt-8 flex flex-col md:flex-row items-center justify-between gap-4">
              <p className="text-sm text-gray-600">
                Mostrando {inicioPagina + 1} até {Math.min(inicioPagina + ORDENS_POR_PAGINA, filteredOrdens.length)} de {filteredOrdens.length} ordens
              </p>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-2 rounded-lg border border-gray-200 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  Anterior
                </button>

                <span className="px-3 py-2 text-sm text-gray-700">
                  Página {currentPage} de {totalPaginas}
                </span>

                <button
                  onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPaginas))}
                  disabled={currentPage === totalPaginas}
                  className="px-3 py-2 rounded-lg border border-gray-200 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  Próxima
                </button>
              </div>
            </div>
          )}
          
          {filteredOrdens.length === 0 && !loading && (
            <div className="text-center py-12">
              <Wrench className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-lg">Nenhuma ordem de serviço encontrada</p>
              <Link
                href="/ordens-servico/novo"
                className="inline-flex items-center gap-2 mt-4 text-orange-600 hover:text-orange-700 font-medium"
              >
                Criar primeira OS
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>
      </section>

      <section className="px-4 pt-8">
        <div className="max-w-7xl mx-auto bg-white rounded-2xl shadow-sm border border-orange-100 p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center">
                <Wrench className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">Aparelhos mais consertados</h2>
                <p className="text-sm text-gray-500">Ranking de modelos em ordens concluídas no período</p>
              </div>
            </div>
            <label className="flex items-center gap-3 text-sm font-medium text-slate-700">
              Período
              <select
                value={periodoRanking}
                onChange={(event) => {
                  const value = Number(event.target.value)
                  if (value === 5 || value === 10 || value === 30 || value === 90) {
                    setPeriodoRanking(value)
                  }
                }}
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-500"
              >
                <option value={5}>Últimos 5 dias</option>
                <option value={10}>Últimos 10 dias</option>
                <option value={30}>Últimos 30 dias</option>
                <option value={90}>Últimos 90 dias</option>
              </select>
            </label>
          </div>

          {rankingLoading ? (
            <p className="text-sm text-gray-500 py-4">Carregando aparelhos...</p>
          ) : rankingError ? (
            <p className="text-sm text-red-600 py-4">Não foi possível carregar o ranking de aparelhos.</p>
          ) : rankingAparelhos.length > 0 ? (
            <ol className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {rankingAparelhos.map((item, index) => (
                <li key={item.nome} className="flex items-center justify-between gap-4 rounded-xl bg-gray-50 px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 flex-shrink-0 rounded-full bg-orange-100 text-orange-700 font-bold flex items-center justify-center">
                      {index + 1}
                    </span>
                    <span className="font-medium text-slate-900 truncate">{item.nome}</span>
                  </div>
                  <span className="text-sm font-semibold text-orange-700 whitespace-nowrap">
                    {item.quantidade} {item.quantidade === 1 ? 'conserto' : 'consertos'}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-gray-500 py-4">Nenhum conserto concluído nesse período.</p>
          )}
        </div>
      </section>

      {/* Modal de Detalhes */}
      {selectedOrdem && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Detalhes da OS</h2>
                <p className="text-gray-500 text-sm mt-1">#{selectedOrdem.id.slice(0, 8).toUpperCase()}</p>
              </div>
              <button
                onClick={() => setSelectedOrdem(null)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <XCircle className="w-6 h-6 text-gray-500" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
              <div className="space-y-6">
                {/* Status */}
                <div className={`p-4 rounded-xl border ${statusColors[selectedOrdem.status].border} ${statusColors[selectedOrdem.status].bg}`}>
                  <div className="flex items-center gap-2">
                    {(() => {
                      const StatusIcon = statusColors[selectedOrdem.status].icon
                      return <StatusIcon className="w-5 h-5" />
                    })()}
                    <span className="font-semibold text-lg">{selectedOrdem.status}</span>
                  </div>
                </div>

                {/* Cliente */}
                {selectedOrdem.cliente && (
                  <div>
                    <h3 className="font-semibold text-slate-900 mb-2">Cliente</h3>
                    <div className="bg-gray-50 rounded-lg p-4">
                      <p className="font-medium">{selectedOrdem.cliente.nome_loja}</p>
                      {selectedOrdem.cliente.whatsapp && (
                        <p className="text-sm text-gray-600">{selectedOrdem.cliente.whatsapp}</p>
                      )}
                      {selectedOrdem.cliente.email && (
                        <p className="text-sm text-gray-600">{selectedOrdem.cliente.email}</p>
                      )}
                    </div>
                  </div>
                )}

                {/* Aparelho */}
                <div>
                  <h3 className="font-semibold text-slate-900 mb-2">Aparelho</h3>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="font-medium">{selectedOrdem.aparelho}</p>
                    {selectedOrdem.modelo && (
                      <p className="text-sm text-gray-600">Modelo: {selectedOrdem.modelo}</p>
                    )}
                  </div>
                </div>

                {/* Problema */}
                <div>
                  <h3 className="font-semibold text-slate-900 mb-2">Problema</h3>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-gray-700">{selectedOrdem.problema_descricao}</p>
                  </div>
                </div>

                {/* Diagnóstico */}
                {selectedOrdem.diagnostico && (
                  <div>
                    <h3 className="font-semibold text-slate-900 mb-2">Diagnóstico</h3>
                    <div className="bg-gray-50 rounded-lg p-4">
                      <p className="text-gray-700">{selectedOrdem.diagnostico}</p>
                    </div>
                  </div>
                )}

                {/* Solução */}
                {selectedOrdem.solucao && (
                  <div>
                    <h3 className="font-semibold text-slate-900 mb-2">Solução</h3>
                    <div className="bg-gray-50 rounded-lg p-4">
                      <p className="text-gray-700">{selectedOrdem.solucao}</p>
                    </div>
                  </div>
                )}

                {/* Datas */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h3 className="font-semibold text-slate-900 mb-2">Data de Entrada</h3>
                    <div className="bg-gray-50 rounded-lg p-4">
                      <p className="text-gray-700">{new Date(selectedOrdem.data_entrada).toLocaleDateString('pt-BR')}</p>
                    </div>
                  </div>
                  {selectedOrdem.data_previsao_entrega && (
                    <div>
                      <h3 className="font-semibold text-slate-900 mb-2">Previsão de Entrega</h3>
                      <div className="bg-gray-50 rounded-lg p-4">
                        <p className="text-gray-700">{formatDateString(selectedOrdem.data_previsao_entrega)}</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Valor */}
                {selectedOrdem.valor && (
                  <div>
                    <h3 className="font-semibold text-slate-900 mb-2">Valor do Serviço</h3>
                    <div className="bg-gray-50 rounded-lg p-4">
                      <p className="text-2xl font-bold text-green-600">R$ {selectedOrdem.valor.toFixed(2)}</p>
                    </div>
                  </div>
                )}

                {/* Peças */}
                {selectedOrdem.pecas && selectedOrdem.pecas.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-slate-900 mb-2">Peças Utilizadas</h3>
                    <div className="space-y-3">
                      {selectedOrdem.pecas.map((peca, index) => (
                        <div key={index} className="bg-gray-50 rounded-lg p-4 border-l-4 border-orange-500">
                          <p className="font-medium">{index + 1}. {peca.peca_nome}</p>
                          <div className="mt-2 space-y-1">
                            <p className="text-sm text-gray-600">Origem: {peca.origem_peca}</p>
                            <p className="text-sm text-gray-600">Quantidade: {peca.quantidade}</p>
                            {peca.preco_venda && (
                              <p className="text-sm font-bold text-green-600">Preço Venda: R$ {peca.preco_venda.toFixed(2)}</p>
                            )}
                            {peca.preco_peca && (
                              <p className="text-sm text-gray-600">Preço Custo: R$ {peca.preco_peca.toFixed(2)}</p>
                            )}
                            {peca.fornecedor && (
                              <p className="text-sm text-gray-600">Fornecedor: {peca.fornecedor}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="p-6 border-t border-gray-100 flex gap-3">
              <button
                onClick={() => abrirModalImprimir(selectedOrdem)}
                className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-4 py-3 rounded-xl font-semibold hover:from-blue-600 hover:to-blue-700 transition-all"
              >
                <Printer className="w-5 h-5" />
                Imprimir
              </button>
              <button
                onClick={() => enviarWhatsApp(selectedOrdem)}
                className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-green-600 text-white px-4 py-3 rounded-xl font-semibold hover:from-green-600 hover:to-green-700 transition-all"
              >
                <MessageCircle className="w-5 h-5" />
                WhatsApp
              </button>
              <Link
                href={`/ordens-servico/${selectedOrdem.id}`}
                className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-orange-500 to-orange-600 text-white px-4 py-3 rounded-xl font-semibold hover:from-orange-600 hover:to-orange-700 transition-all"
              >
                <Edit className="w-5 h-5" />
                Editar
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Conclusão com Pagamento */}
      {concluirModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full">
            <div className="p-6 border-b border-gray-100">
              <h2 className="text-xl font-bold text-slate-900">Concluir Assistência</h2>
              <p className="text-gray-500 text-sm mt-1">Selecione o método de pagamento</p>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Método de Pagamento</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setMetodoPagamento('Débito')}
                    className={`px-4 py-3 rounded-xl font-medium transition-all text-sm ${
                      metodoPagamento === 'Débito'
                        ? 'bg-blue-100 text-blue-700 border-2 border-blue-500'
                        : 'bg-gray-50 text-gray-600 border-2 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    Débito
                  </button>
                  <button
                    type="button"
                    onClick={() => setMetodoPagamento('Crédito')}
                    className={`px-4 py-3 rounded-xl font-medium transition-all text-sm ${
                      metodoPagamento === 'Crédito'
                        ? 'bg-blue-100 text-blue-700 border-2 border-blue-500'
                        : 'bg-gray-50 text-gray-600 border-2 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    Crédito
                  </button>
                  <button
                    type="button"
                    onClick={() => setMetodoPagamento('Pix')}
                    className={`px-4 py-3 rounded-xl font-medium transition-all text-sm ${
                      metodoPagamento === 'Pix'
                        ? 'bg-blue-100 text-blue-700 border-2 border-blue-500'
                        : 'bg-gray-50 text-gray-600 border-2 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    Pix
                  </button>
                </div>
              </div>

              {metodoPagamento === 'Crédito' && (
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Quantidade de Parcelas</label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={parcelas}
                    onChange={(e) => setParcelas(parseInt(e.target.value) || 1)}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              )}
            </div>

            <div className="p-6 border-t border-gray-100 flex gap-3">
              <button
                onClick={() => setConcluirModalOpen(false)}
                className="flex-1 px-4 py-3 bg-gray-100 text-gray-700 rounded-xl font-semibold hover:bg-gray-200 transition-all"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarConclusao}
                className="flex-1 px-4 py-3 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-xl font-semibold hover:from-green-600 hover:to-green-700 transition-all"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
