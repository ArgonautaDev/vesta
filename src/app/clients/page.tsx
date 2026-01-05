"use client"

import { useEffect, useState } from "react"
import { Plus } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/shared/components/ui/button"
import { DataTable } from "@/shared/components/ui/data-table"
import { columns } from "./columns"
import { ClientForm } from "./client-form"
import { Client } from "@/lib/types"
import { clientsApi } from "@/lib/api"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog"

export default function ClientsPage() {
  const [data, setData] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  
  // Form State
  const [formOpen, setFormOpen] = useState(false)
  const [clientToEdit, setClientToEdit] = useState<Client | null>(null)

  // Delete State
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null)

  const fetchClients = async () => {
    try {
      setLoading(true)
      const clients = await clientsApi.getAll()
      setData(clients)
    } catch (error) {
      console.error(error)
      toast.error("Error al cargar clientes")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchClients()
  }, [])

  const handleCreate = () => {
    setClientToEdit(null)
    setFormOpen(true)
  }

  const handleEdit = (client: Client) => {
    setClientToEdit(client)
    setFormOpen(true)
  }

  const handleDeleteClick = (client: Client) => {
    setClientToDelete(client)
    setDeleteDialogOpen(true)
  }

  const confirmDelete = async () => {
    if (!clientToDelete) return

    try {
      await clientsApi.delete(clientToDelete.id)
      setData(prev => prev.filter(c => c.id !== clientToDelete.id)) // Optimistic update
      toast.success("Cliente eliminado")
      fetchClients()
    } catch (error) {
      console.error(error)
      toast.error("Error al eliminar cliente")
    } finally {
      setDeleteDialogOpen(false)
      setClientToDelete(null)
    }
  }

  const handleToggleActive = async (client: Client) => {
    try {
      await clientsApi.toggleActive(client.id, !client.is_active)
      toast.success(`Cliente ${!client.is_active ? 'activado' : 'desactivado'}`)
      fetchClients()
    } catch (error) {
      console.error(error)
      toast.error("Error al actualizar estado")
    }
  }

  // Pass handlers to columns via meta
  const tableColumns = columns
  
  return (
    <div className="p-4 md:p-8 space-y-8 w-full max-w-[100vw] overflow-hidden">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Clientes</h2>
          <p className="text-muted-foreground">
            Gestiona tu base de datos de clientes y su historial.
          </p>
        </div>
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nuevo Cliente
        </Button>
      </div>

      <DataTable 
        columns={tableColumns} 
        data={data} 
        options={{
          meta: {
            onEdit: handleEdit,
            onDelete: handleDeleteClick,
            onToggleActive: handleToggleActive,
          }
        }}
      />

      <ClientForm 
        open={formOpen} 
        onOpenChange={setFormOpen}
        clientToEdit={clientToEdit}
        onSuccess={fetchClients}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás completamente seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción eliminará permanentemente al cliente 
              <strong> {clientToDelete?.name} </strong> 
              de la base de datos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
