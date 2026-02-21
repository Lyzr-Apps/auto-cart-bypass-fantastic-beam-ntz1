'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import {
  FiShoppingCart,
  FiSettings,
  FiActivity,
  FiCopy,
  FiCheck,
  FiAlertTriangle,
  FiZap,
  FiTrash2,
  FiLoader,
  FiPackage,
  FiCode,
  FiSend,
  FiClock,
  FiLink,
  FiHash,
  FiLayers,
  FiTerminal,
  FiChevronRight,
  FiExternalLink,
} from 'react-icons/fi'

// --- Constants ---
const AGENT_ID = '6999dd78fb33449221e80635'

const THEME_VARS = {
  '--background': '70 10% 12%',
  '--foreground': '60 30% 96%',
  '--card': '70 10% 16%',
  '--card-foreground': '60 30% 96%',
  '--popover': '70 10% 20%',
  '--popover-foreground': '60 30% 96%',
  '--primary': '52 100% 62%',
  '--primary-foreground': '70 10% 10%',
  '--secondary': '70 10% 22%',
  '--secondary-foreground': '60 30% 96%',
  '--muted': '70 10% 26%',
  '--muted-foreground': '50 6% 58%',
  '--accent': '80 80% 50%',
  '--accent-foreground': '70 10% 10%',
  '--destructive': '338 95% 55%',
  '--destructive-foreground': '60 30% 96%',
  '--border': '70 8% 22%',
  '--input': '70 8% 28%',
  '--ring': '80 76% 53%',
  '--radius': '0rem',
} as React.CSSProperties

// --- Types ---
interface AgentResponseData {
  product_id?: string
  variant_id?: string
  product_name?: string
  endpoint_url?: string
  request_method?: string
  headers?: {
    content_type?: string
    csrf_token?: string
  }
  payload?: {
    product_id?: string
    variant_id?: string
    quantity?: string
  }
  stock_status?: string
  stock_message?: string
  recommended_action?: string
  action_message?: string
  success_probability?: string
}

interface LogEntry {
  id: string
  productName: string
  stockStatus: string
  recommendedAction: string
  timestamp: string
  success: boolean
}

// --- Sample Data ---
const SAMPLE_RESPONSE: AgentResponseData = {
  product_id: 'hmj-tshirt-2024-blk',
  variant_id: '42839201847',
  product_name: 'HumanMade Graphic T-Shirt #2024 Black',
  endpoint_url: 'https://humanmade.jp/cart/add.js',
  request_method: 'POST',
  headers: {
    content_type: 'application/json',
    csrf_token: 'a3f7b9c2d1e4f6a8b0c3d5e7f9a1b3c5',
  },
  payload: {
    product_id: 'hmj-tshirt-2024-blk',
    variant_id: '42839201847',
    quantity: '1',
  },
  stock_status: 'bypassable',
  stock_message: 'Item shows as "Notify Me" on frontend, but the variant is in stock via the cart API. Front-end restriction only.',
  recommended_action: 'silent_add',
  action_message: 'Product successfully analyzed. Ready to add to cart via direct API call, bypassing front-end restrictions.',
  success_probability: '92%',
}

const SAMPLE_LOGS: LogEntry[] = [
  { id: '1', productName: 'HumanMade Graphic T-Shirt #2024 Black', stockStatus: 'bypassable', recommendedAction: 'silent_add', timestamp: '2024-12-15 14:32:01', success: true },
  { id: '2', productName: 'HumanMade Duck Hoodie Navy', stockStatus: 'available', recommendedAction: 'auto_checkout', timestamp: '2024-12-15 14:28:45', success: true },
  { id: '3', productName: 'HumanMade Varsity Jacket Red', stockStatus: 'truly_unavailable', recommendedAction: 'silent_add', timestamp: '2024-12-15 14:15:22', success: false },
]

// --- Helpers ---
function getStockStatusColor(status: string): string {
  switch (status) {
    case 'available':
      return 'bg-[hsl(80,80%,50%)] text-[hsl(70,10%,10%)]'
    case 'bypassable':
      return 'bg-[hsl(35,100%,50%)] text-[hsl(70,10%,10%)]'
    case 'truly_unavailable':
      return 'bg-[hsl(338,95%,55%)] text-[hsl(60,30%,96%)]'
    default:
      return 'bg-[hsl(70,10%,26%)] text-[hsl(50,6%,58%)]'
  }
}

function getActionColor(action: string): string {
  switch (action) {
    case 'silent_add':
      return 'bg-[hsl(190,81%,67%)] text-[hsl(70,10%,10%)]'
    case 'auto_checkout':
      return 'bg-[hsl(261,100%,75%)] text-[hsl(70,10%,10%)]'
    default:
      return 'bg-[hsl(70,10%,26%)] text-[hsl(50,6%,58%)]'
  }
}

function parseSuccessProbability(value: string): number {
  if (!value) return 0
  const num = parseFloat(value.replace('%', ''))
  return isNaN(num) ? 0 : Math.min(100, Math.max(0, num))
}

function generateLogId(): string {
  return Math.random().toString(36).substring(2, 10) + Date.now().toString(36)
}

function formatTimestamp(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
}

// --- Inline Components ---

function StatusBadge({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono font-bold rounded-none ${active ? 'bg-[hsl(80,80%,50%)] text-[hsl(70,10%,10%)]' : 'bg-[hsl(338,95%,55%)] text-[hsl(60,30%,96%)]'}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-[hsl(70,10%,10%)]' : 'bg-[hsl(60,30%,96%)]'}`} />
      {active ? 'ACTIVE' : 'INACTIVE'}
    </span>
  )
}

function PayloadDisplay({ data }: { data: AgentResponseData }) {
  const payloadObj = {
    endpoint: data?.endpoint_url ?? '',
    method: data?.request_method ?? '',
    headers: {
      'Content-Type': data?.headers?.content_type ?? '',
      'X-CSRF-Token': data?.headers?.csrf_token ?? '',
    },
    body: {
      product_id: data?.payload?.product_id ?? '',
      variant_id: data?.payload?.variant_id ?? '',
      quantity: data?.payload?.quantity ?? '',
    },
  }

  const lines = JSON.stringify(payloadObj, null, 2).split('\n')

  return (
    <div className="bg-[hsl(70,10%,12%)] border border-[hsl(70,8%,22%)] p-3 font-mono text-xs overflow-x-auto rounded-none">
      {lines.map((line, i) => {
        return (
          <div key={i} className="leading-5">
            <span className="text-[hsl(50,6%,58%)] select-none mr-3 inline-block w-5 text-right">{i + 1}</span>
            {line.includes('"') ? (
              <span>
                {line.split(/(["'][^"']*["'])/g).map((part, j) => {
                  if (part.startsWith('"') && part.endsWith('"')) {
                    if (line.indexOf(part) < line.indexOf(':')) {
                      return <span key={j} className="text-[hsl(338,95%,55%)]">{part}</span>
                    }
                    return <span key={j} className="text-[hsl(80,80%,50%)]">{part}</span>
                  }
                  return <span key={j} className="text-[hsl(60,30%,96%)]">{part}</span>
                })}
              </span>
            ) : (
              <span className="text-[hsl(60,30%,96%)]">{line}</span>
            )}
          </div>
        )
      })}
    </div>
  )
}

function ResultsSkeleton() {
  return (
    <div className="space-y-4 p-4">
      <Skeleton className="h-6 w-3/4 bg-[hsl(70,10%,26%)] rounded-none" />
      <Skeleton className="h-4 w-1/2 bg-[hsl(70,10%,26%)] rounded-none" />
      <Separator className="bg-[hsl(70,8%,22%)]" />
      <div className="space-y-2">
        <Skeleton className="h-4 w-full bg-[hsl(70,10%,26%)] rounded-none" />
        <Skeleton className="h-4 w-5/6 bg-[hsl(70,10%,26%)] rounded-none" />
      </div>
      <Separator className="bg-[hsl(70,8%,22%)]" />
      <Skeleton className="h-32 w-full bg-[hsl(70,10%,26%)] rounded-none" />
      <Skeleton className="h-4 w-2/3 bg-[hsl(70,10%,26%)] rounded-none" />
      <Skeleton className="h-8 w-full bg-[hsl(70,10%,26%)] rounded-none" />
    </div>
  )
}

function EmptyResults() {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-16 h-16 flex items-center justify-center bg-[hsl(70,10%,22%)] border border-[hsl(70,8%,22%)] mb-4 rounded-none">
        <FiTerminal className="w-8 h-8 text-[hsl(50,6%,58%)]" />
      </div>
      <h3 className="text-sm font-mono font-semibold text-[hsl(60,30%,96%)] mb-1">No Analysis Results</h3>
      <p className="text-xs text-[hsl(50,6%,58%)] max-w-[220px]">
        Enter a product URL and page context, then click Analyze to generate the add-to-cart payload.
      </p>
    </div>
  )
}

function AgentInfoBar({ active, agentId }: { active: boolean; agentId: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5 bg-[hsl(70,10%,16%)] border border-[hsl(70,8%,22%)] rounded-none text-xs font-mono">
      <div className={`w-2 h-2 rounded-full ${active ? 'bg-[hsl(80,80%,50%)] animate-pulse' : 'bg-[hsl(50,6%,58%)]'}`} />
      <span className="text-[hsl(50,6%,58%)]">Agent:</span>
      <span className="text-[hsl(60,30%,96%)]">Auto-Cart Agent</span>
      <span className="text-[hsl(70,8%,22%)]">|</span>
      <span className="text-[hsl(50,6%,58%)]">ID:</span>
      <span className="text-[hsl(80,80%,50%)]">{agentId}</span>
      <span className="text-[hsl(70,8%,22%)]">|</span>
      <span className="text-[hsl(50,6%,58%)]">Status:</span>
      <span className={active ? 'text-[hsl(52,100%,62%)]' : 'text-[hsl(50,6%,58%)]'}>{active ? 'Processing...' : 'Idle'}</span>
    </div>
  )
}

// --- ErrorBoundary ---
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-none text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// --- Main Page ---
export default function Page() {
  // Master toggle
  const [extensionEnabled, setExtensionEnabled] = useState(true)

  // Sample data toggle
  const [showSampleData, setShowSampleData] = useState(false)

  // Settings
  const [postAddBehavior, setPostAddBehavior] = useState<'silent_add' | 'auto_checkout'>('silent_add')

  // Form inputs
  const [formData, setFormData] = useState({
    url: '',
    domContext: '',
    variant: '',
    quantity: '1',
  })

  // Agent state
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [responseData, setResponseData] = useState<AgentResponseData | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Activity log
  const [logEntries, setLogEntries] = useState<LogEntry[]>([])

  // Copy state
  const [copied, setCopied] = useState(false)

  // Displayed data (real or sample)
  const displayData = useMemo(() => {
    if (showSampleData && !responseData) return SAMPLE_RESPONSE
    return responseData
  }, [showSampleData, responseData])

  const displayLogs = useMemo(() => {
    if (showSampleData && logEntries.length === 0) return SAMPLE_LOGS
    return logEntries
  }, [showSampleData, logEntries])

  // Fill sample form data when toggled
  useEffect(() => {
    if (showSampleData && !formData.url && !responseData) {
      setFormData({
        url: 'https://humanmade.jp/products/graphic-tshirt-2024-blk',
        domContext: '<div class="product-info"><h1>HumanMade Graphic T-Shirt #2024</h1><span class="price">$89.00</span><button class="btn--notify" disabled>Notify Me</button><input type="hidden" name="id" value="42839201847" /></div>',
        variant: 'M',
        quantity: '1',
      })
    }
  }, [showSampleData, formData.url, responseData])

  // Handle agent call
  const handleAnalyze = useCallback(async () => {
    if (!extensionEnabled) return
    if (!formData.url.trim() && !formData.domContext.trim()) {
      setError('Please provide a product URL or page DOM context.')
      return
    }

    setLoading(true)
    setError(null)
    setActiveAgentId(AGENT_ID)

    const messageParts = [
      `Analyze this product page and generate the add-to-cart payload.`,
      formData.url.trim() ? `Product URL: ${formData.url.trim()}` : '',
      formData.domContext.trim() ? `Page DOM Context:\n${formData.domContext.trim()}` : '',
      formData.variant.trim() ? `Selected variant/size: ${formData.variant.trim()}` : '',
      `Quantity: ${formData.quantity || '1'}`,
      `Post-add behavior preference: ${postAddBehavior === 'silent_add' ? 'Silent add to cart' : 'Auto proceed to checkout'}`,
    ].filter(Boolean).join('\n')

    try {
      const result = await callAIAgent(messageParts, AGENT_ID)

      if (result.success) {
        const data = result?.response?.result as AgentResponseData
        setResponseData(data ?? null)

        // Add to activity log
        const newEntry: LogEntry = {
          id: generateLogId(),
          productName: data?.product_name ?? 'Unknown Product',
          stockStatus: data?.stock_status ?? 'unknown',
          recommendedAction: data?.recommended_action ?? 'unknown',
          timestamp: formatTimestamp(),
          success: true,
        }
        setLogEntries(prev => [newEntry, ...prev].slice(0, 10))
      } else {
        const errMsg = result?.error ?? result?.response?.message ?? 'Agent call failed'
        setError(errMsg)

        const failEntry: LogEntry = {
          id: generateLogId(),
          productName: formData.url || 'Unknown',
          stockStatus: 'error',
          recommendedAction: '-',
          timestamp: formatTimestamp(),
          success: false,
        }
        setLogEntries(prev => [failEntry, ...prev].slice(0, 10))
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unexpected error')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }, [extensionEnabled, formData, postAddBehavior])

  // Handle copy payload
  const handleCopyPayload = useCallback(async () => {
    if (!displayData) return
    const payloadObj = {
      endpoint: displayData.endpoint_url ?? '',
      method: displayData.request_method ?? '',
      headers: {
        'Content-Type': displayData.headers?.content_type ?? '',
        'X-CSRF-Token': displayData.headers?.csrf_token ?? '',
      },
      body: {
        product_id: displayData.payload?.product_id ?? '',
        variant_id: displayData.payload?.variant_id ?? '',
        quantity: displayData.payload?.quantity ?? '',
      },
    }
    const success = await copyToClipboard(JSON.stringify(payloadObj, null, 2))
    if (success) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }, [displayData])

  // Clear log
  const handleClearLog = useCallback(() => {
    setLogEntries([])
  }, [])

  const probabilityValue = parseSuccessProbability(displayData?.success_probability ?? '')

  return (
    <ErrorBoundary>
      <div style={THEME_VARS} className="min-h-screen bg-background text-foreground font-sans">
        {/* Header */}
        <header className="border-b border-border bg-card">
          <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-[hsl(52,100%,62%)] flex items-center justify-center rounded-none">
                <FiShoppingCart className="w-5 h-5 text-[hsl(70,10%,10%)]" />
              </div>
              <div>
                <h1 className="text-base font-mono font-bold text-foreground tracking-tight">HumanMade Auto-Cart</h1>
                <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">Chrome Extension Control Panel</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {/* View Cart Link */}
              <a
                href="https://humanmade.jp/cart"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[hsl(52,100%,62%)] text-[hsl(70,10%,10%)] text-xs font-mono font-bold rounded-none hover:bg-[hsl(52,100%,72%)] transition-colors"
              >
                <FiShoppingCart className="w-3.5 h-3.5" />
                View Cart
                <FiExternalLink className="w-3 h-3" />
              </a>

              <Separator orientation="vertical" className="h-6 bg-border" />

              {/* Sample Data Toggle */}
              <div className="flex items-center gap-2">
                <Label htmlFor="sample-toggle" className="text-xs font-mono text-muted-foreground cursor-pointer">Sample Data</Label>
                <Switch
                  id="sample-toggle"
                  checked={showSampleData}
                  onCheckedChange={setShowSampleData}
                  className="rounded-none data-[state=checked]:bg-[hsl(190,81%,67%)] data-[state=unchecked]:bg-input"
                />
              </div>

              <Separator orientation="vertical" className="h-6 bg-border" />

              {/* Master Toggle */}
              <div className="flex items-center gap-2.5">
                <StatusBadge active={extensionEnabled} />
                <Switch
                  id="master-toggle"
                  checked={extensionEnabled}
                  onCheckedChange={setExtensionEnabled}
                  className="rounded-none data-[state=checked]:bg-[hsl(80,80%,50%)] data-[state=unchecked]:bg-input"
                />
              </div>
            </div>
          </div>
        </header>

        {/* Disabled overlay message */}
        {!extensionEnabled && (
          <div className="bg-[hsl(338,95%,55%)] text-[hsl(60,30%,96%)] text-center py-2 text-xs font-mono flex items-center justify-center gap-2">
            <FiAlertTriangle className="w-3.5 h-3.5" />
            Extension is disabled. Enable the master toggle to use Auto-Cart.
          </div>
        )}

        {/* Main Content */}
        <main className="max-w-7xl mx-auto px-4 py-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">

            {/* Left Column: Settings Panel */}
            <div className="lg:col-span-3">
              <Card className="bg-card border-border rounded-none shadow-none">
                <CardHeader className="pb-3 pt-4 px-4">
                  <CardTitle className="text-sm font-mono font-bold text-foreground flex items-center gap-2">
                    <FiSettings className="w-4 h-4 text-[hsl(52,100%,62%)]" />
                    Settings
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-4">
                  {/* Post-Add Behavior */}
                  <div className="space-y-2.5">
                    <Label className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Post-Add Behavior</Label>
                    <RadioGroup
                      value={postAddBehavior}
                      onValueChange={(v) => setPostAddBehavior(v as 'silent_add' | 'auto_checkout')}
                      className="space-y-2"
                    >
                      <div className="flex items-center gap-2 p-2 bg-secondary border border-border rounded-none cursor-pointer hover:border-[hsl(52,100%,62%)] transition-colors">
                        <RadioGroupItem value="silent_add" id="silent" className="rounded-full" />
                        <Label htmlFor="silent" className="text-xs font-mono text-foreground cursor-pointer flex items-center gap-1.5">
                          <FiPackage className="w-3.5 h-3.5 text-[hsl(190,81%,67%)]" />
                          Silent add to cart
                        </Label>
                      </div>
                      <div className="flex items-center gap-2 p-2 bg-secondary border border-border rounded-none cursor-pointer hover:border-[hsl(52,100%,62%)] transition-colors">
                        <RadioGroupItem value="auto_checkout" id="checkout" className="rounded-full" />
                        <Label htmlFor="checkout" className="text-xs font-mono text-foreground cursor-pointer flex items-center gap-1.5">
                          <FiZap className="w-3.5 h-3.5 text-[hsl(261,100%,75%)]" />
                          Auto checkout
                        </Label>
                      </div>
                    </RadioGroup>
                  </div>

                  <Separator className="bg-border" />

                  {/* Connection Status */}
                  <div className="space-y-2">
                    <Label className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Connection</Label>
                    <div className="flex items-center gap-2 p-2 bg-secondary border border-border rounded-none">
                      <span className={`w-2 h-2 rounded-full ${extensionEnabled ? 'bg-[hsl(80,80%,50%)]' : 'bg-[hsl(338,95%,55%)]'}`} />
                      <span className="text-xs font-mono text-foreground">{extensionEnabled ? 'Connected' : 'Disconnected'}</span>
                    </div>
                  </div>

                  <Separator className="bg-border" />

                  {/* Settings Summary */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Config Summary</Label>
                    <div className="text-[11px] font-mono text-muted-foreground space-y-1 bg-[hsl(70,10%,12%)] border border-border p-2.5 rounded-none">
                      <div className="flex justify-between">
                        <span>Mode:</span>
                        <span className="text-[hsl(80,80%,50%)]">{postAddBehavior === 'silent_add' ? 'Silent' : 'Auto-Checkout'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Status:</span>
                        <span className={extensionEnabled ? 'text-[hsl(80,80%,50%)]' : 'text-[hsl(338,95%,55%)]'}>{extensionEnabled ? 'Enabled' : 'Disabled'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Target:</span>
                        <span className="text-[hsl(190,81%,67%)]">humanmade.jp</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Center Column: Product Analysis Input */}
            <div className="lg:col-span-4">
              <Card className="bg-card border-border rounded-none shadow-none">
                <CardHeader className="pb-3 pt-4 px-4">
                  <CardTitle className="text-sm font-mono font-bold text-foreground flex items-center gap-2">
                    <FiCode className="w-4 h-4 text-[hsl(190,81%,67%)]" />
                    Product Analysis
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-3.5">
                  {/* URL Input */}
                  <div className="space-y-1.5">
                    <Label htmlFor="url-input" className="text-xs font-mono text-muted-foreground flex items-center gap-1.5">
                      <FiLink className="w-3 h-3" />
                      Product Page URL
                    </Label>
                    <Input
                      id="url-input"
                      type="url"
                      placeholder="https://humanmade.jp/products/..."
                      value={formData.url}
                      onChange={(e) => setFormData(prev => ({ ...prev, url: e.target.value }))}
                      disabled={!extensionEnabled || loading}
                      className="bg-input border-border text-foreground font-mono text-xs placeholder:text-muted-foreground rounded-none focus:ring-[hsl(80,76%,53%)] focus:border-[hsl(80,76%,53%)]"
                    />
                  </div>

                  {/* DOM Context */}
                  <div className="space-y-1.5">
                    <Label htmlFor="dom-input" className="text-xs font-mono text-muted-foreground flex items-center gap-1.5">
                      <FiLayers className="w-3 h-3" />
                      Page DOM Context
                    </Label>
                    <Textarea
                      id="dom-input"
                      placeholder="Paste product page HTML snippet or describe the product..."
                      value={formData.domContext}
                      onChange={(e) => setFormData(prev => ({ ...prev, domContext: e.target.value }))}
                      disabled={!extensionEnabled || loading}
                      rows={5}
                      className="bg-input border-border text-foreground font-mono text-xs placeholder:text-muted-foreground rounded-none resize-none focus:ring-[hsl(80,76%,53%)] focus:border-[hsl(80,76%,53%)]"
                    />
                  </div>

                  {/* Variant & Quantity */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="variant-input" className="text-xs font-mono text-muted-foreground flex items-center gap-1.5">
                        <FiHash className="w-3 h-3" />
                        Variant / Size
                      </Label>
                      <Input
                        id="variant-input"
                        placeholder="e.g., M, L, XL"
                        value={formData.variant}
                        onChange={(e) => setFormData(prev => ({ ...prev, variant: e.target.value }))}
                        disabled={!extensionEnabled || loading}
                        className="bg-input border-border text-foreground font-mono text-xs placeholder:text-muted-foreground rounded-none focus:ring-[hsl(80,76%,53%)]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="qty-input" className="text-xs font-mono text-muted-foreground flex items-center gap-1.5">
                        <FiPackage className="w-3 h-3" />
                        Quantity
                      </Label>
                      <Input
                        id="qty-input"
                        type="number"
                        min="1"
                        max="99"
                        value={formData.quantity}
                        onChange={(e) => setFormData(prev => ({ ...prev, quantity: e.target.value }))}
                        disabled={!extensionEnabled || loading}
                        className="bg-input border-border text-foreground font-mono text-xs placeholder:text-muted-foreground rounded-none focus:ring-[hsl(80,76%,53%)]"
                      />
                    </div>
                  </div>

                  {/* Error */}
                  {error && (
                    <div className="flex items-start gap-2 p-2.5 bg-[hsl(338,95%,55%,0.1)] border border-[hsl(338,95%,55%,0.3)] rounded-none">
                      <FiAlertTriangle className="w-4 h-4 text-[hsl(338,95%,55%)] flex-shrink-0 mt-0.5" />
                      <p className="text-xs font-mono text-[hsl(338,95%,55%)]">{error}</p>
                    </div>
                  )}

                  {/* Analyze Button */}
                  <Button
                    onClick={handleAnalyze}
                    disabled={!extensionEnabled || loading}
                    className="w-full bg-[hsl(52,100%,62%)] text-[hsl(70,10%,10%)] hover:bg-[hsl(52,100%,72%)] font-mono font-bold text-xs rounded-none h-10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <span className="flex items-center gap-2">
                        <FiLoader className="w-4 h-4 animate-spin" />
                        Analyzing...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <FiSend className="w-4 h-4" />
                        Analyze & Add to Cart
                      </span>
                    )}
                  </Button>

                  {!extensionEnabled && (
                    <p className="text-[10px] font-mono text-muted-foreground text-center">
                      Enable the extension to start analysis
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Right Column: Results Panel */}
            <div className="lg:col-span-5">
              <Card className="bg-card border-border rounded-none shadow-none h-full">
                <CardHeader className="pb-3 pt-4 px-4">
                  <CardTitle className="text-sm font-mono font-bold text-foreground flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <FiZap className="w-4 h-4 text-[hsl(52,100%,62%)]" />
                      Analysis Results
                    </span>
                    {displayData && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleCopyPayload}
                        className="h-7 px-2.5 text-xs font-mono bg-transparent border-border text-foreground hover:bg-secondary hover:text-foreground rounded-none"
                      >
                        {copied ? (
                          <span className="flex items-center gap-1.5">
                            <FiCheck className="w-3.5 h-3.5 text-[hsl(80,80%,50%)]" />
                            Copied
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5">
                            <FiCopy className="w-3.5 h-3.5" />
                            Copy Payload
                          </span>
                        )}
                      </Button>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4">
                  {loading ? (
                    <ResultsSkeleton />
                  ) : displayData ? (
                    <ScrollArea className="h-[calc(100vh-320px)] min-h-[400px]">
                      <div className="space-y-4 pr-2">
                        {/* Product Info */}
                        <div className="space-y-2">
                          <h3 className="text-xs font-mono text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                            <FiPackage className="w-3 h-3" />
                            Product Info
                          </h3>
                          <div className="bg-secondary border border-border p-3 rounded-none space-y-2">
                            <div>
                              <span className="text-[10px] font-mono text-muted-foreground uppercase">Name</span>
                              <p className="text-sm font-mono font-semibold text-foreground">{displayData.product_name ?? 'N/A'}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <span className="text-[10px] font-mono text-muted-foreground uppercase">Product ID</span>
                                <p className="text-xs font-mono text-[hsl(190,81%,67%)]">{displayData.product_id ?? 'N/A'}</p>
                              </div>
                              <div>
                                <span className="text-[10px] font-mono text-muted-foreground uppercase">Variant ID</span>
                                <p className="text-xs font-mono text-[hsl(261,100%,75%)]">{displayData.variant_id ?? 'N/A'}</p>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Stock Status */}
                        <div className="space-y-2">
                          <h3 className="text-xs font-mono text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                            <FiActivity className="w-3 h-3" />
                            Stock Status
                          </h3>
                          <div className="bg-secondary border border-border p-3 rounded-none space-y-2">
                            <div className="flex items-center gap-2">
                              <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider rounded-none ${getStockStatusColor(displayData.stock_status ?? '')}`}>
                                {displayData.stock_status ?? 'unknown'}
                              </span>
                            </div>
                            <p className="text-xs font-mono text-muted-foreground leading-relaxed">{displayData.stock_message ?? 'No stock information available.'}</p>
                          </div>
                        </div>

                        {/* Generated Payload */}
                        <div className="space-y-2">
                          <h3 className="text-xs font-mono text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                            <FiTerminal className="w-3 h-3" />
                            Generated Payload
                          </h3>
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[hsl(80,80%,50%)] text-[hsl(70,10%,10%)] rounded-none">
                                {displayData.request_method ?? 'POST'}
                              </span>
                              <span className="text-xs font-mono text-[hsl(190,81%,67%)] truncate">{displayData.endpoint_url ?? ''}</span>
                            </div>
                            <PayloadDisplay data={displayData} />
                          </div>
                        </div>

                        {/* Recommended Action */}
                        <div className="space-y-2">
                          <h3 className="text-xs font-mono text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                            <FiChevronRight className="w-3 h-3" />
                            Recommended Action
                          </h3>
                          <div className="bg-secondary border border-border p-3 rounded-none space-y-2">
                            <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider rounded-none ${getActionColor(displayData.recommended_action ?? '')}`}>
                              {displayData.recommended_action ?? 'N/A'}
                            </span>
                            <p className="text-xs font-mono text-muted-foreground leading-relaxed">{displayData.action_message ?? ''}</p>
                          </div>
                        </div>

                        {/* Success Probability */}
                        <div className="space-y-2">
                          <h3 className="text-xs font-mono text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                            <FiZap className="w-3 h-3" />
                            Success Probability
                          </h3>
                          <div className="bg-secondary border border-border p-3 rounded-none space-y-2">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-mono text-muted-foreground">Estimated success rate</span>
                              <span className={`text-sm font-mono font-bold ${probabilityValue >= 70 ? 'text-[hsl(80,80%,50%)]' : probabilityValue >= 40 ? 'text-[hsl(35,100%,50%)]' : 'text-[hsl(338,95%,55%)]'}`}>
                                {displayData.success_probability ?? '0%'}
                              </span>
                            </div>
                            <div className="h-2.5 w-full bg-[hsl(70,10%,12%)] rounded-none overflow-hidden">
                              <div
                                className="h-full transition-all duration-500 rounded-none"
                                style={{
                                  width: `${probabilityValue}%`,
                                  backgroundColor: probabilityValue >= 70
                                    ? 'hsl(80,80%,50%)'
                                    : probabilityValue >= 40
                                      ? 'hsl(35,100%,50%)'
                                      : 'hsl(338,95%,55%)',
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </ScrollArea>
                  ) : (
                    <EmptyResults />
                  )}
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Activity Log */}
          <div className="mt-4">
            <Card className="bg-card border-border rounded-none shadow-none">
              <CardHeader className="pb-2 pt-3 px-4">
                <CardTitle className="text-sm font-mono font-bold text-foreground flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <FiActivity className="w-4 h-4 text-[hsl(80,80%,50%)]" />
                    Activity Log
                    {displayLogs.length > 0 && (
                      <span className="inline-flex items-center justify-center w-5 h-5 bg-[hsl(70,10%,22%)] text-[10px] font-mono text-muted-foreground rounded-none">
                        {displayLogs.length}
                      </span>
                    )}
                  </span>
                  {logEntries.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleClearLog}
                      className="h-6 px-2 text-[10px] font-mono bg-transparent border-border text-muted-foreground hover:bg-secondary hover:text-foreground rounded-none"
                    >
                      <FiTrash2 className="w-3 h-3 mr-1" />
                      Clear
                    </Button>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-3">
                {displayLogs.length === 0 ? (
                  <div className="text-center py-6">
                    <p className="text-xs font-mono text-muted-foreground">No activity recorded yet. Run an analysis to see entries here.</p>
                  </div>
                ) : (
                  <ScrollArea className="max-h-48">
                    <div className="space-y-1">
                      {displayLogs.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center gap-3 px-3 py-2 bg-secondary border border-border rounded-none hover:border-[hsl(52,100%,62%,0.3)] transition-colors"
                        >
                          <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${entry.success ? 'bg-[hsl(80,80%,50%)]' : 'bg-[hsl(338,95%,55%)]'}`} />
                          <span className="text-xs font-mono text-foreground truncate flex-1 min-w-0">{entry.productName}</span>
                          <span className={`inline-flex items-center px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase rounded-none flex-shrink-0 ${getStockStatusColor(entry.stockStatus)}`}>
                            {entry.stockStatus}
                          </span>
                          <span className={`inline-flex items-center px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase rounded-none flex-shrink-0 ${getActionColor(entry.recommendedAction)}`}>
                            {entry.recommendedAction}
                          </span>
                          <span className="text-[10px] font-mono text-muted-foreground flex-shrink-0 flex items-center gap-1">
                            <FiClock className="w-3 h-3" />
                            {entry.timestamp}
                          </span>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Agent Info Bar */}
          <div className="mt-4">
            <AgentInfoBar active={activeAgentId !== null} agentId={AGENT_ID} />
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
