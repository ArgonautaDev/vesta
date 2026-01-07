import type { Metadata } from "next";
import "./globals.css";
import { AppSidebar } from "@/components/app-sidebar";
import { Toaster } from "@/shared/components/ui/sonner";

import { CommandMenu } from "@/components/command-menu";
import { GlobalEventsListener } from "@/components/global-events-listener";
import { FloatingChat } from "@/features/whatsapp/components/FloatingChat";

import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/shared/components/ui/sheet";
import { Menu } from "lucide-react";
import { Button } from "@/shared/components/ui/button";

export const metadata: Metadata = {
  title: "MasaFina - Gestor Contable",
  description: "Sistema de Gestión Contable Offline",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark">
      <body className="font-sans antialiased bg-background text-foreground min-h-screen w-full selection:bg-primary/20 selection:text-primary">
        <div className="flex min-h-screen bg-background relative">
          {/* Mobile Sidebar Trigger - Floating Button */}
          <div className="lg:hidden fixed bottom-6 left-6 z-50">
            <Sheet>
               <SheetTrigger asChild>
                 <Button 
                    variant="default" 
                    size="icon" 
                    className="h-12 w-12 rounded-full shadow-lg bg-primary hover:bg-primary/90 text-primary-foreground border-2 border-background/20"
                 >
                   <Menu className="h-6 w-6" />
                 </Button>
               </SheetTrigger>
               <SheetContent side="left" className="p-0 w-72 border-r border-border bg-sidebar text-sidebar-foreground">
                 <SheetTitle className="sr-only">Menú de Navegación</SheetTitle>
                 <div className="h-full">
                    <div className="h-full flex flex-col bg-sidebar">
                       <AppSidebar className="flex flex-col w-full h-full border-none" />
                    </div>
                 </div>
               </SheetContent>
            </Sheet>
          </div>

          {/* Desktop Sidebar */}
          <div className="hidden lg:block sticky top-0 h-screen shrink-0">
             <AppSidebar />
          </div>

          <main className="flex-1 w-full transition-all bg-background">
            <div className="mx-auto max-w-screen-2xl w-full">
                {children}
            </div>
            <Toaster />
            <FloatingChat />
          </main>
        </div>
        <CommandMenu />
        <GlobalEventsListener />
      </body>
    </html>
  );
}
