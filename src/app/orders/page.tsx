"use client"

import { useEffect, useState } from "react"
import { listen } from "@tauri-apps/api/event"
import { toast } from "sonner"
import { ShoppingCart, User, Plus, Minus, Trash2, Check, ChevronsUpDown, Calendar as CalendarIcon } from "lucide-react"
import { format, subDays } from "date-fns"
import { es } from "date-fns/locale"
import { DateRange } from "react-day-picker"

import { Calendar } from "@/shared/components/ui/calendar"

import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card"
import { Separator } from "@/shared/components/ui/separator"
import { Label } from "@/shared/components/ui/label"
import { Switch } from "@/shared/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select"
import { ScrollArea } from "@/shared/components/ui/scroll-area"
import { Badge } from "@/shared/components/ui/badge"
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/shared/components/ui/command"
import { cn } from "@/shared/lib/utils"

import { ProductWithCost } from "@/features/costing/types"
import { Client } from "@/features/clients/types"
import { ExchangeRate } from "@/features/finance/types"
import { Order } from "@/features/orders/types"

import { productsApi } from "@/features/costing/api"
import { clientsApi } from "@/features/clients/api"
import { ordersApi } from "@/features/orders/api"
import { financeApi as generalApi } from "@/features/finance/api" // generalApi was renamed or split? In step 667 'generalApi' was moved to 'financeApi'. Let's check api/index.ts in finance.

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { DataTable } from "@/shared/components/ui/data-table"
import { columns } from "./columns"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog"
import { Receipt, ReceiptData } from "@/components/receipt"
import { Printer, MessageCircle, CheckCircle } from "lucide-react"
import { ClientForm } from "@/app/clients/client-form"
import { KanbanBoard } from "./kanban-board"

interface CartItem extends ProductWithCost {
    quantity: number
}

const MAX_DAILY_ORDERS = 20;

export default function OrdersPage() {
    // Data
    const [products, setProducts] = useState<ProductWithCost[]>([])
    const [clients, setClients] = useState<Client[]>([])
    const [orders, setOrders] = useState<any[]>([])
    const [rates, setRates] = useState<ExchangeRate | null>(null)
    const [dateRange, setDateRange] = useState<DateRange | undefined>({
        from: subDays(new Date(), 60),
        to: new Date(),
    })
    
    // Cart State
    const [cart, setCart] = useState<CartItem[]>([])
    const [selectedClient, setSelectedClient] = useState<string>("0") // "0" = generic
    const [selectedRateType, setSelectedRateType] = useState<"BCV" | "Parallel">("BCV")
    const [customRate, setCustomRate] = useState<string>("")
    const [paymentMethod, setPaymentMethod] = useState<string>("Cash")
    const [deliveryWindow, setDeliveryWindow] = useState<string>("Mañana") // Default
    const [rushFeeEnabled, setRushFeeEnabled] = useState<boolean>(false)
    const [editingOrder, setEditingOrder] = useState<any | null>(null)
    
    // UI State
    const [activeTab, setActiveTab] = useState("pos")
    const [loading, setLoading] = useState(false)
    const [lastOrderData, setLastOrderData] = useState<ReceiptData | null>(null)
    const [showSuccessDialog, setShowSuccessDialog] = useState(false)
    const [clientComboOpen, setClientComboOpen] = useState(false)
    const [clientFormOpen, setClientFormOpen] = useState(false)
    const [viewMode, setViewMode] = useState<"list" | "board">("list")

    const handleStatusChange = async (orderId: number, newStatus: string) => {
        try {
            await ordersApi.update({ id: orderId, status: newStatus })
            setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o))
            toast.success("Estado actualizado")
        } catch (error) {
            console.error(error)
            toast.error("Error al actualizar estado")
        }
    }

    const handleDeleteOrder = async (orderId: number) => {
        if (!confirm("¿Estás seguro de que quieres eliminar esta orden? Esta acción no se puede deshacer.")) return;
        try {
            await ordersApi.delete(orderId)
            setOrders(prev => prev.filter(o => o.id !== orderId))
            toast.success("Orden eliminada")
        } catch (error) {
            console.error(error)
            toast.error("Error al eliminar orden")
        }
    }

    const handleEditOrder = (order: Order) => {
        // 1. Set editing mode
        setEditingOrder(order)
        setActiveTab("pos")

        // 2. Load Cart
        // We need to map order items back to CartItems.
        // NOTE: Order items in DB store name/price at time of purchase.
        // We will try to link them back to current products if possible to get IDs,
        // or support "Legacy" items if product was deleted?
        // For simple inventory, we assume product ID still exists or we rely on what we have.
        // The `OrderItem` struct usually has `product_id`.
        
        const reconstructedCart: CartItem[] = (order.items || []).map((item) => {
             // Find original product to get current base cost/tax info if needed, 
             // OR use the snapshot data. 
             // For consistency in editing, we should likely keep the ID.
             const originalProduct = products.find(p => p.id === item.product_id)
             
             return {
                 id: item.product_id,
                 name: item.product_name || originalProduct?.name || "Unknown",
                 price: item.unit_price_usd, 
                 quantity: item.quantity,
                 total_cost: originalProduct?.total_cost || 0,
                 is_active: true,
                 tax_rate: item.tax_rate ?? originalProduct?.tax_rate ?? 0
             }
        })
        setCart(reconstructedCart)

        // 3. Load Client
        setSelectedClient(order.client_id ? order.client_id.toString() : "0")

        // 4. Load Payment & Rates & Delivery
        setPaymentMethod(order.payment_method)
        setDeliveryWindow(order.delivery_window || "Mañana")
        setRushFeeEnabled(order.rush_fee_usd && order.rush_fee_usd > 0 ? true : false)
        
        // We ideally want to preserve the rate used, OR update to current?
        // Usually, if editing a past order, we might want to keep the rate unless we are "re-doing" it today.
        // But if we are correcting a mistake, we might keep the rate.
        // For now, let's load the rate from the order into custom/manual to preserve it visually.
        setCustomRate(order.exchange_rate.toString())
        setSelectedRateType("BCV") // Will be overridden by customRate logic
    }

    const cancelEdit = () => {
        setEditingOrder(null)
        setCart([])
        setSelectedClient("0")
        setCustomRate("")
        setPaymentMethod("Cash")
        setDeliveryWindow("Mañana")
        setRushFeeEnabled(false)
    }

    useEffect(() => {
        loadData()

        const unlisten = listen("order_update", () => {
            loadData()
        })
    
        return () => {
            unlisten.then(f => f())
        }
    }, [dateRange])

    const loadData = async () => {
        try {
            const fromDate = dateRange?.from ? format(dateRange.from, 'yyyy-MM-dd') : undefined
            const toDate = dateRange?.to ? format(dateRange.to, 'yyyy-MM-dd') : (dateRange?.from ? format(dateRange.from, 'yyyy-MM-dd') : undefined)

            const [p, c, o, r] = await Promise.all([
                productsApi.getAllWithCosts(),
                clientsApi.getAll(),
                ordersApi.getAll(fromDate, toDate),
                generalApi.getExchangeRate()
            ])
            setProducts(p.filter(x => x.is_active))
            setClients(c.filter(x => x.is_active))
            setOrders(o)
            setRates(r)
        } catch(e) {
            console.error(e)
            toast.error("Error cargando datos")
        }
    }

    const addToCart = (product: ProductWithCost) => {
        setCart(prev => {
            const existing = prev.find(item => item.id === product.id)
            if (existing) {
                return prev.map(item => 
                    item.id === product.id 
                    ? { ...item, quantity: item.quantity + 1 }
                    : item
                )
            }
            return [...prev, { ...product, quantity: 1 }]
        })
    }

    const removeFromCart = (productId: number) => {
        setCart(prev => prev.filter(item => item.id !== productId))
    }

    const updateQuantity = (productId: number, delta: number) => {
        setCart(prev => prev.map(item => {
            if (item.id === productId) {
                return { ...item, quantity: Math.max(1, item.quantity + delta) }
            }
            return item
        }))
    }

    const getActiveRate = () => {
        if (customRate) return parseFloat(customRate)
        if (!rates) return 0
        return selectedRateType === "BCV" ? rates.rate_usd : (rates.rate_parallel || rates.rate_usd)
    }

    const exchangeRate = getActiveRate()

    // Calculations
    const subtotalItemsUSD = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0)
    const rushFeeAmount = rushFeeEnabled ? subtotalItemsUSD * 0.10 : 0
    
    // Calculate Total Tax (usually on items, not on rush fee)
    const totalTaxUSD = cart.reduce((acc, item) => {
        const rate = item.tax_rate ?? 0
        return acc + (item.price * item.quantity * (rate / 100))
    }, 0)

    const grandTotalUSD = subtotalItemsUSD + rushFeeAmount + totalTaxUSD
    const grandTotalBS = grandTotalUSD * exchangeRate

    // Capacity Cap Calculation
    const todayStr = new Date().toISOString().split('T')[0];
    const ordersToday = orders.filter(o => o.created_at.startsWith(todayStr)).length;
    const capacityReached = ordersToday >= MAX_DAILY_ORDERS;

    const handleSubmitOrder = async () => {
        if (cart.length === 0) return
        
        // Capacity Check (Only for New Orders)
        if (!editingOrder && capacityReached) {
            toast.error(`¡El horno está lleno! Límite de ${MAX_DAILY_ORDERS} pedidos alcanzado.`)
            return
        }
        
        try {
            setLoading(true)

            if (editingOrder) {
                // Update Existing Order
                await ordersApi.update({
                    id: editingOrder.id,
                    status: editingOrder.status, // Keep status or allow change? Usually keep.
                    client_id: selectedClient === "0" ? null : Number(selectedClient),
                    total_amount_usd: grandTotalUSD,
                    total_tax_usd: totalTaxUSD,
                    total_amount_bs: grandTotalBS,
                    exchange_rate: exchangeRate,
                    exchange_rate_eur: rates?.rate_eur || 0,
                    exchange_rate_parallel: rates?.rate_parallel || 0,
                    payment_method: paymentMethod, 
                    delivery_window: deliveryWindow,
                    rush_fee_usd: rushFeeAmount,
                    items: cart.map(item => ({
                        product_id: item.id,
                        quantity: item.quantity,
                        unit_price_usd: item.price
                    }))
                })
                toast.success("Orden actualizada exitosamente")
                cancelEdit() // Reset state
            } else {
                // Create New Order
                await ordersApi.create({
                    client_id: selectedClient === "0" ? null : Number(selectedClient),
                    total_amount_usd: grandTotalUSD,
                    total_tax_usd: totalTaxUSD,
                    total_amount_bs: grandTotalBS,
                    exchange_rate: exchangeRate,
                    exchange_rate_eur: rates?.rate_eur || 0,
                    exchange_rate_parallel: rates?.rate_parallel || 0,
                    payment_method: paymentMethod, 
                    delivery_window: deliveryWindow,
                    rush_fee_usd: rushFeeAmount,
                    notes: "",
                    items: cart.map(item => ({
                        product_id: item.id,
                        quantity: item.quantity,
                        unit_price_usd: item.price
                    }))
                })
                
                // Receipt Logic (Only for new orders usually, or optional for edit)
                 const orderItems = cart.map(item => ({
                    name: item.name,
                    quantity: item.quantity,
                    price: item.price
                }))
                
                const clientName = selectedClient !== "0" 
                    ? clients.find(c => c.id === Number(selectedClient))?.name || "Cliente Mostrador" 
                    : "Cliente Mostrador"
    
                const receipt: ReceiptData = {
                    orderId: undefined, 
                    customerName: clientName,
                    items: orderItems,
                    totalUSD: grandTotalUSD,
                    totalBS: grandTotalBS,
                    exchangeRate: exchangeRate,
                    date: new Date()
                }
    
                setLastOrderData(receipt)
                setShowSuccessDialog(true)
                
                // Clear Cart
                setCart([])
                setSelectedClient("0")
            }
            
            loadData() // Refresh
        } catch (error) {
            console.error(error)
            toast.error("Error al procesar orden")
        } finally {
            setLoading(false)
        }
    }

    const handlePrint = () => {
        window.print()
    }

    const handleWhatsApp = () => {
        if (!lastOrderData) return
        
        const itemsList = lastOrderData.items.map(i => `- ${i.quantity}x ${i.name} ($${i.price.toFixed(2)})`).join('%0A')
        const message = `*Nuevo Pedido - MasaFina*%0A` +
                        `Cliente: ${lastOrderData.customerName}%0A` +
                        `Fecha: ${lastOrderData.date.toLocaleDateString()}%0A` +
                        `%0A*Detalle:*%0A${itemsList}%0A` +
                        `%0A*Total: $${lastOrderData.totalUSD.toFixed(2)} (Bs ${lastOrderData.totalBS.toFixed(2)})*`
        
        window.open(`https://wa.me/?text=${message}`, '_blank')
    }

    // Pass handleEditOrder to DataTable columns via meta or Context?
    // columns.tsx needs access to handleEditOrder. 
    // Best way: Pass it to DataTable as a prop or define columns inside component (memoized).
    // For now, let's redefine DataTable usage to accept an onAction prop if we modify DataTable, 
    // OR we just define columns here.
    // Simpler: Just make the columns definition dynamic or use a Cell renderer that calls a global store? 
    // No, standard way: Pass `meta` to React Table.

    return (
        <div className="p-4 md:p-8 h-[calc(100vh-2rem)] flex flex-col space-y-4 w-full max-w-[100vw] overflow-x-hidden">
             <div className="flex items-center justify-between">
                <div>
                     <h2 className="text-3xl font-bold tracking-tight">Pedidos & POS</h2>
                    <div className="flex items-center gap-2">
                        <p className="text-muted-foreground">Punto de Venta y Gestión de Pedidos</p>
                        {capacityReached ? (
                            <Badge variant="destructive" className="ml-2">Capacidad Llena ({ordersToday}/{MAX_DAILY_ORDERS})</Badge>
                        ) : (
                            <Badge variant="secondary" className="ml-2 text-green-600 bg-green-50 border-green-200">
                                Capacidad: {ordersToday}/{MAX_DAILY_ORDERS}
                            </Badge>
                        )}
                    </div>
                </div>
                 <div className="flex items-center gap-2 bg-muted/20 p-2 rounded-lg border">
                     <span className="text-sm font-medium mr-2">Tasa:</span>
                     
                     <Button 
                        variant={selectedRateType === "BCV" ? "default" : "outline"}
                        size="sm"
                        onClick={() => { setSelectedRateType("BCV"); setCustomRate("") }}
                        className="h-8 text-xs gap-1"
                     >
                        BCV
                        <span className="font-mono opacity-80">
                            {rates?.rate_usd.toFixed(2)}
                        </span>
                     </Button>

                     <Button 
                        variant={selectedRateType === "Parallel" ? "default" : "outline"}
                        size="sm"
                        onClick={() => { setSelectedRateType("Parallel"); setCustomRate("") }}
                        className="h-8 text-xs gap-1"
                     >
                        Paralelo
                         <span className="font-mono opacity-80">
                            {rates?.rate_parallel?.toFixed(2) || "--"}
                        </span>
                     </Button>

                    <div className="w-px h-6 bg-border mx-2"></div>
                     
                    <div className="flex items-center gap-1">
                        <span className="text-xs text-muted-foreground">Custom:</span>
                        <Input 
                            type="number" 
                            className="w-20 h-8 text-right text-xs" 
                            placeholder="Bs"
                            value={customRate} 
                            onChange={(e) => setCustomRate(e.target.value)}
                        />
                    </div>
                 </div>
             </div>

             <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
                <TabsList>
                    <TabsTrigger value="pos">
                        {editingOrder ? `Editando #${editingOrder.id}` : "Punto de Venta"}
                    </TabsTrigger>
                    <TabsTrigger value="history" disabled={!!editingOrder}>Historial de Ordenes</TabsTrigger>
                </TabsList>

                <TabsContent value="pos" className="flex-1 flex gap-6 overflow-hidden mt-4">
                    {/* Left: Product Grid */}
                    <div className="flex-1 overflow-y-auto pr-2">
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                            {products.map(product => (
                                <Card 
                                    key={product.id} 
                                    className="cursor-pointer hover:border-primary transition-colors flex flex-col justify-between"
                                    onClick={() => addToCart(product)}
                                >
                                    <CardHeader className="p-4 pb-2">
                                        <CardTitle className="text-base text-center line-clamp-2">{product.name}</CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-4 pt-0 text-center">
                                        <p className="font-bold text-lg text-green-700">${product.price.toFixed(2)}</p>
                                    </CardContent>
                                    <CardFooter className="p-2 bg-muted/20 justify-center">
                                        <span className="text-xs text-muted-foreground">Agregar +</span>
                                    </CardFooter>
                                </Card>
                            ))}
                        </div>
                    </div>

                    {/* Right: Cart */}
                    <Card className={`w-[400px] flex flex-col ${editingOrder ? 'border-amber-500 border-2' : ''}`}>
                        <CardHeader className="pb-2 border-b">
                            <CardTitle className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <ShoppingCart className="h-5 w-5" />
                                    {editingOrder ? "Editando Orden" : "Orden Actual"}
                                </div>
                                {editingOrder && (
                                    <Button variant="ghost" size="sm" onClick={cancelEdit} className="h-6 text-xs text-amber-600 hover:text-amber-700">
                                        Cancelar Edición
                                    </Button>
                                )}
                            </CardTitle>
                        </CardHeader>
                        
                        <div className="p-4 space-y-4">
                            <div className="flex items-start gap-2 w-full">
                                <div className="flex-1 flex flex-col gap-2">
                                    <Popover open={clientComboOpen} onOpenChange={setClientComboOpen}>
                                        <PopoverTrigger asChild>
                                            <Button
                                                variant="outline"
                                                role="combobox"
                                                aria-expanded={clientComboOpen}
                                                className="w-full justify-between"
                                            >
                                                {selectedClient !== "0"
                                                    ? clients.find((c) => c.id.toString() === selectedClient)?.name
                                                    : "Cliente Generico (Mostrador)"}
                                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-[300px] p-0">
                                            <Command>
                                                <CommandInput placeholder="Buscar cliente..." />
                                                <CommandList>
                                                    <CommandEmpty>No encontrado.</CommandEmpty>
                                                    <CommandGroup>
                                                        <CommandItem
                                                            value="mostrador"
                                                            onSelect={() => {
                                                                setSelectedClient("0")
                                                                setClientComboOpen(false)
                                                            }}
                                                        >
                                                            <Check
                                                                className={cn(
                                                                    "mr-2 h-4 w-4",
                                                                    selectedClient === "0" ? "opacity-100" : "opacity-0"
                                                                )}
                                                            />
                                                            Mostrador
                                                        </CommandItem>
                                                        {clients.map((client) => (
                                                            <CommandItem
                                                                key={client.id}
                                                                value={client.name}
                                                                onSelect={() => {
                                                                    setSelectedClient(client.id.toString())
                                                                    setClientComboOpen(false)
                                                                }}
                                                            >
                                                                <Check
                                                                    className={cn(
                                                                        "mr-2 h-4 w-4",
                                                                        selectedClient === client.id.toString() ? "opacity-100" : "opacity-0"
                                                                    )}
                                                                />
                                                                {client.name}
                                                            </CommandItem>
                                                        ))}
                                                    </CommandGroup>
                                                </CommandList>
                                            </Command>
                                        </PopoverContent>
                                    </Popover>
                                    
                                    {selectedClient !== "0" && (() => {
                                        const client = clients.find(c => c.id.toString() === selectedClient)
                                        if (client?.tags) {
                                            return (
                                                <div className="flex flex-wrap gap-1 px-1">
                                                    {client.tags.split(',').map((tag, i) => (
                                                        <Badge key={i} variant={tag.trim().toLowerCase().includes('deudor') ? 'destructive' : 'secondary'} className="text-[10px] h-5">
                                                            {tag.trim()}
                                                        </Badge>
                                                    ))}
                                                </div>
                                            )
                                        }
                                        return null
                                    })()}
                                </div>
                                
                                <Button size="icon" variant="outline" onClick={() => setClientFormOpen(true)}>
                                    <Plus className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>

                        <ScrollArea className="flex-1 p-4 pt-0">
                             {cart.length === 0 ? (
                                 <div className="flex h-full items-center justify-center text-muted-foreground text-sm italic">
                                     El carrito está vacío
                                 </div>
                             ) : (
                                 <div className="space-y-4">
                                     {cart.map(item => (
                                         <div key={item.id} className="flex items-center justify-between">
                                             <div className="flex-1">
                                                 <p className="font-medium text-sm">{item.name}</p>
                                                 <p className="text-xs text-muted-foreground">${item.price.toFixed(2)} c/u</p>
                                             </div>
                                             <div className="flex items-center gap-2">
                                                 <Button variant="outline" size="icon" className="h-6 w-6" onClick={() => updateQuantity(item.id, -1)}>
                                                     <Minus className="h-3 w-3" />
                                                 </Button>
                                                 <span className="w-4 text-center text-sm">{item.quantity}</span>
                                                 <Button variant="outline" size="icon" className="h-6 w-6" onClick={() => updateQuantity(item.id, 1)}>
                                                     <Plus className="h-3 w-3" />
                                                 </Button>
                                                  <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => removeFromCart(item.id)}>
                                                     <Trash2 className="h-3 w-3" />
                                                 </Button>
                                             </div>
                                         </div>
                                     ))}
                                 </div>
                             )}
                        </ScrollArea>

                        <div className="p-6 border-t bg-muted/10 space-y-4">
                            <div className="space-y-2">
                                <Label>Método de Pago</Label>
                                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Seleccionar..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Cash">Efectivo USD</SelectItem>
                                        <SelectItem value="Cash Bs">Efectivo Bs</SelectItem>
                                        <SelectItem value="Zelle">Zelle</SelectItem>
                                        <SelectItem value="PagoMovil">Pago Móvil</SelectItem>
                                        <SelectItem value="Punto">Punto de Venta</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label>Ventana de Entrega</Label>
                                <Select value={deliveryWindow} onValueChange={setDeliveryWindow}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Seleccionar..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Mañana">🌅 Mañana (8am - 12pm)</SelectItem>
                                        <SelectItem value="Tarde">🌇 Tarde (1pm - 5pm)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>


                            <div className="flex items-center space-x-2 pt-4">
                                <Switch 
                                    id="rush-fee" 
                                    checked={rushFeeEnabled}
                                    onCheckedChange={setRushFeeEnabled}
                                />
                                <Label htmlFor="rush-fee" className="font-bold text-destructive">
                                    ⚡ Rush Order Fee (+10%)
                                </Label>
                            </div>

                            <div className="space-y-2 mt-4">
                                <div className="flex justify-between text-lg font-bold">
                                    <span>Subtotal</span>
                                    <span>${subtotalItemsUSD.toFixed(2)}</span>
                                </div>
                                {rushFeeEnabled && (
                                    <div className="flex justify-between text-sm text-destructive">
                                        <span>Rush Fee</span>
                                        <span>+${rushFeeAmount.toFixed(2)}</span>
                                    </div>
                                )}
                                {totalTaxUSD > 0 && (
                                     <div className="flex justify-between text-sm text-muted-foreground">
                                        <span>Tax</span>
                                        <span>${totalTaxUSD.toFixed(2)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between text-2xl font-bold border-t pt-2">
                                    <span>Total USD</span>
                                    <span>${grandTotalUSD.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-sm text-muted-foreground">
                                    <span>Total Bs</span>
                                    <span>Bs {grandTotalBS.toFixed(2)}</span>
                                </div>
                            </div>

                            <Button onClick={handleSubmitOrder} className="w-full mt-6 text-lg py-6" disabled={loading}>
                                {loading ? "Procesando..." : (editingOrder ? "Actualizar Orden" : "Crear Orden")}
                            </Button>
                        </div>
                    </Card>
                </TabsContent>

                <TabsContent value="history" className="flex-1 overflow-hidden mt-4 flex flex-col gap-4">
                    <div className="flex justify-between items-center">
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    id="date"
                                    variant={"outline"}
                                    className={cn(
                                        "w-[260px] justify-start text-left font-normal",
                                        !dateRange && "text-muted-foreground"
                                    )}
                                >
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {dateRange?.from ? (
                                        dateRange.to ? (
                                            <>
                                                {format(dateRange.from, "LLL dd, y", { locale: es })} -{" "}
                                                {format(dateRange.to, "LLL dd, y", { locale: es })}
                                            </>
                                        ) : (
                                            format(dateRange.from, "LLL dd, y", { locale: es })
                                        )
                                    ) : (
                                        <span>Seleccionar fechas</span>
                                    )}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                                <Calendar
                                    initialFocus
                                    mode="range"
                                    defaultMonth={dateRange?.from}
                                    selected={dateRange}
                                    onSelect={setDateRange}
                                    numberOfMonths={2}
                                    locale={es}
                                />
                            </PopoverContent>
                        </Popover>
                        <div className="flex justify-end gap-2">
                        <div className="flex bg-muted rounded-md p-1">
                            <Button 
                                variant={viewMode === "list" ? "secondary" : "ghost"} 
                                size="sm" 
                                className="h-7 px-3 text-xs"
                                onClick={() => setViewMode("list")}
                            >
                                Lista
                            </Button>
                            <Button 
                                variant={viewMode === "board" ? "secondary" : "ghost"} 
                                size="sm" 
                                className="h-7 px-3 text-xs"
                                onClick={() => setViewMode("board")}
                            >
                                Tablero
                            </Button>
                        </div>
                    </div>
                    </div>
                    {viewMode === "list" ? (
                        <DataTable 
                            columns={columns} 
                            data={orders}
                            enableVirtualization={orders.length > 50}
                            maxHeight="h-[calc(100vh-280px)]"
                            options={{
                                meta: {
                                    onEdit: handleEditOrder,
                                    onDelete: handleDeleteOrder,
                                    onStatusChange: handleStatusChange
                                }
                            }}
                        />
                    ) : (
                        <KanbanBoard orders={orders} onStatusChange={handleStatusChange} />
                    )}
                </TabsContent>
             </Tabs>
            {/* Receipt Component (Hidden unless printing) */}
            <Receipt data={lastOrderData} />

            {/* Success Dialog */}
            <Dialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <CheckCircle className="h-6 w-6 text-green-600" />
                            Orden Procesada
                        </DialogTitle>
                        <DialogDescription>
                            La orden ha sido guardada exitosamente. ¿Qué deseas hacer?
                        </DialogDescription>
                    </DialogHeader>
                    
                    <div className="flex flex-col gap-3 py-4">
                        <Button size="lg" className="w-full gap-2" onClick={handlePrint}>
                            <Printer className="h-5 w-5" />
                            Imprimir Recibo
                        </Button>
                         <Button size="lg" variant="outline" className="w-full gap-2" onClick={handleWhatsApp}>
                            <MessageCircle className="h-5 w-5 text-green-600" />
                            Enviar por WhatsApp
                        </Button>
                    </div>

                </DialogContent>
            </Dialog>

            {/* Client Form */}
            <ClientForm 
                open={clientFormOpen} 
                onOpenChange={setClientFormOpen}
                onSuccess={loadData}
                clientToEdit={null}
            />
        </div>
    )
}
