"use client"

import { useState } from "react"
import { Order } from "@/lib/types"
import {
  DndContext,
  DragOverlay,
  useDraggable,
  useDroppable,
  DragStartEvent,
  DragEndEvent,
  TouchSensor,
  MouseSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card"
import { Badge } from "@/shared/components/ui/badge"
import { formatCurrency } from "@/shared/lib/utils"
import { Button } from "@/shared/components/ui/button"
import { MoreHorizontal } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu"

interface KanbanBoardProps {
  orders: Order[]
  onStatusChange: (orderId: number, newStatus: string) => void
}

const COLUMNS = [
  { id: "Pending", title: "Pendiente" },
  { id: "In Process", title: "En Proceso" },
  { id: "Completed", title: "Completado" },
  { id: "Delivered", title: "Entregado" },
]

export function KanbanBoard({ orders, onStatusChange }: KanbanBoardProps) {
  const [activeId, setActiveId] = useState<number | null>(null)
  
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 10 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as number)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    
    if (over && active.id !== over.id) {
       // active.id is orderId, over.id is columnId
       const orderId = active.id as number
       const newStatus = over.id as string
       
       // Change local optimist check? handled by parent usually.
       onStatusChange(orderId, newStatus)
    }
    setActiveId(null)
  }

  const activeOrder = orders.find(o => o.id === activeId)

  return (
    <DndContext 
      sensors={sensors} 
      onDragStart={handleDragStart} 
      onDragEnd={handleDragEnd}
    >
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 h-full overflow-x-auto pb-4">
        {COLUMNS.map(col => (
          <KanbanColumn 
            key={col.id} 
            id={col.id} 
            title={col.title} 
            count={orders.filter(o => o.status === col.id).length}
          >
            {orders
              .filter(o => o.status === col.id)
              .map(order => (
                <KanbanCard key={order.id} order={order} onStatusChange={onStatusChange} />
              ))}
          </KanbanColumn>
        ))}
      </div>
      
      <DragOverlay>
        {activeOrder ? <KanbanCard order={activeOrder} isOverlay /> : null}
      </DragOverlay>
    </DndContext>
  )
}

function KanbanColumn({ id, title, children, count }: { id: string, title: string, children: React.ReactNode, count: number }) {
  const { setNodeRef, isOver } = useDroppable({ id })

  return (
    <div 
      ref={setNodeRef} 
      className={`bg-muted/50 rounded-lg p-4 flex flex-col gap-3 min-h-[500px] border-2 ${isOver ? 'border-primary' : 'border-transparent'}`}
    >
      <div className="flex justify-between items-center mb-2">
        <h3 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">{title}</h3>
        <Badge variant="secondary" className="rounded-full">{count}</Badge>
      </div>
      {children}
    </div>
  )
}

function KanbanCard({ order, isOverlay, onStatusChange }: { order: Order, isOverlay?: boolean, onStatusChange?: (id: number, status: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: order.id,
  })

  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
  } : undefined

  return (
    <Card 
      ref={setNodeRef} 
      style={style} 
      {...listeners} 
      {...attributes}
      className={`cursor-grab bg-card hover:shadow-md transition-shadow ${isDragging ? 'opacity-50' : ''} ${isOverlay ? 'shadow-xl rotate-2 cursor-grabbing' : ''} group relative`}
    >
      <CardHeader className="p-4 pb-2 space-y-0">
         <div className="flex justify-between items-start">
             <CardTitle className="text-sm font-medium">#{order.id}</CardTitle>
             <div className="flex items-center gap-1">
                 <span className="text-xs text-muted-foreground">{new Date(order.created_at).toLocaleDateString()}</span>
                 
                 {!isOverlay && onStatusChange && (
                   <div onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
                     <DropdownMenu>
                       <DropdownMenuTrigger asChild>
                         <Button variant="ghost" className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity">
                           <span className="sr-only">Open menu</span>
                           <MoreHorizontal className="h-4 w-4" />
                         </Button>
                       </DropdownMenuTrigger>
                       <DropdownMenuContent align="end">
                         <DropdownMenuItem onClick={() => onStatusChange(order.id, "In Process")}>
                           Verificar Pago
                         </DropdownMenuItem>
                         <DropdownMenuItem onClick={() => onStatusChange(order.id, "Pending")}>
                             Marcar Pendiente
                         </DropdownMenuItem>
                         <DropdownMenuItem onClick={() => onStatusChange(order.id, "Completed")}>
                             Marcar Completado
                         </DropdownMenuItem>
                       </DropdownMenuContent>
                     </DropdownMenu>
                   </div>
                 )}
             </div>
         </div>
      </CardHeader>
      <CardContent className="p-4 pt-2">
         <div className="text-sm font-semibold">{order.client_name || "Cliente General"}</div>
         <div className="text-xs text-muted-foreground truncate">{order.notes || "Sin notas"}</div>
         <div className="mt-3 flex justify-between items-center">
            <Badge variant="outline">{order.payment_method}</Badge>
            <span className="font-bold text-sm text-primary">{formatCurrency(order.total_amount_usd)}</span>
         </div>
      </CardContent>
    </Card>
  )
}


