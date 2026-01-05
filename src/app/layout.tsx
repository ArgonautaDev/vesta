import type { Metadata } from "next";
import { Inter, Source_Serif_4, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AppSidebar } from "@/components/app-sidebar";
import { Toaster } from "@/shared/components/ui/sonner";

import { CommandMenu } from "@/components/command-menu";
import { GlobalEventsListener } from "@/components/global-events-listener";

import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/shared/components/ui/sheet";
import { Menu } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { FloatingChat } from "@/features/whatsapp/components/FloatingChat";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const sourceSerif = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });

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
    <html lang="es" className={`${inter.variable} ${sourceSerif.variable} ${geistMono.variable}`}>
      <body className="font-sans antialiased bg-background text-foreground">
        <div className="flex h-screen bg-background">
          {/* Mobile Sidebar Trigger */}
          <div className="lg:hidden fixed top-4 left-4 z-50">
            <Sheet>
               <SheetTrigger asChild>
                 <Button variant="outline" size="icon">
                   <Menu className="h-4 w-4" />
                 </Button>
               </SheetTrigger>
               <SheetContent side="left" className="p-0 w-64">
                 <SheetTitle className="sr-only">Menú de Navegación</SheetTitle>
                 <div className="h-full">
                    <div className="h-full flex flex-col bg-background">
                       <AppSidebar className="flex flex-col w-full h-full border-none" />
                    </div>
                 </div>
               </SheetContent>
            </Sheet>
          </div>

          <AppSidebar />
          <main className="flex-1 overflow-y-auto lg:ml-16 transition-all pt-16 lg:pt-0">
            {children}
            <Toaster />
            <div className="fixed bottom-6 right-6 z-40">
             <FloatingChat />
            </div>
          </main>
        </div>
        <CommandMenu />
        <GlobalEventsListener />
      </body>
    </html>
  );
}
