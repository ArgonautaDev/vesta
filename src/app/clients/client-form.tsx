"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { useEffect } from "react"
import { toast } from "sonner"

import { Button } from "@/shared/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/components/ui/form"
import { Input } from "@/shared/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/components/ui/sheet"
import { Client } from "@/lib/types"
import { clientsApi } from "@/lib/api"

const formSchema = z.object({
  name: z.string().min(2, {
    message: "El nombre debe tener al menos 2 caracteres.",
  }),
  contact_info: z.string().optional(),
  tags: z.string().optional(),
})

interface ClientFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  clientToEdit?: Client | null
  onSuccess: () => void
}

export function ClientForm({ open, onOpenChange, clientToEdit, onSuccess }: ClientFormProps) {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      contact_info: "",
      tags: "",
    },
  })

  useEffect(() => {
    if (clientToEdit) {
      form.reset({
        name: clientToEdit.name,
        contact_info: clientToEdit.contact_info || "",
        tags: clientToEdit.tags || "",
      })
    } else {
      form.reset({
        name: "",
        contact_info: "",
        tags: "",
      })
    }
  }, [clientToEdit, form])

  async function onSubmit(values: z.infer<typeof formSchema>) {
    try {
      if (clientToEdit) {
        await clientsApi.update(clientToEdit.id, {
            ...values,
            contact_info: values.contact_info || "",
            is_active: clientToEdit.is_active
        })
        toast.success("Cliente actualizado correctamente")
      } else {
        await clientsApi.create({
            ...values,
            contact_info: values.contact_info || "",
            is_active: true
        })
        toast.success("Cliente creado correctamente")
      }
      onSuccess()
      onOpenChange(false)
    } catch (error) {
      console.error(error)
      toast.error("Error al guardar el cliente")
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{clientToEdit ? "Editar Cliente" : "Nuevo Cliente"}</SheetTitle>
          <SheetDescription>
            {clientToEdit 
              ? "Modifica los datos del cliente aquí." 
              : "Ingresa los datos del nuevo cliente."}
          </SheetDescription>
        </SheetHeader>
        <div className="py-4">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nombre</FormLabel>
                    <FormControl>
                      <Input placeholder="Ej: Juan Pérez" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="contact_info"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contacto (Teléfono/Email)</FormLabel>
                    <FormControl>
                      <Input placeholder="Ej: 0412-1234567" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="tags"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Etiquetas (Opcional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Ej: VIP, Mañoso, Amigo" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end pt-4">
                <Button type="submit">Guardar</Button>
              </div>
            </form>
          </Form>
        </div>
      </SheetContent>
    </Sheet>
  )
}
