"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import { Landmark, Euro, RefreshCw, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"

export function CurrencyHeader() {
  const [paralelo, setParalelo] = useState("45.20")
  const [isEditing, setIsEditing] = useState(false)

  return (
    <div className="flex items-center gap-2 lg:gap-4 bg-zinc-900/40 p-1.5 px-3 rounded-xl border border-white/5">
      <div className="flex flex-col items-end">
        <span className="text-[7px] font-black text-zinc-500 uppercase tracking-widest flex items-center gap-1">
          <Landmark className="h-2 w-2" /> BCV
        </span>
        <span className="text-xs font-black text-emerald-500">304.68</span>
      </div>
      <div className="h-6 w-[1px] bg-white/5" />
      <div className="flex flex-col items-end">
        <span className="text-[8px] lg:text-[9px] font-black text-zinc-500 uppercase tracking-widest flex items-center gap-1">
          <Euro className="h-2 w-2 lg:h-2.5 lg:w-2.5" /> EUR
        </span>
        <span className="text-xs lg:text-sm font-black text-blue-400">357.89</span>
      </div>
      <div className="h-6 w-[1px] bg-white/5" />
      <div className="flex flex-col items-end min-w-[80px] lg:min-w-[100px]">
        <span className="text-[8px] lg:text-[9px] font-black text-zinc-500 uppercase tracking-widest flex items-center gap-1">
          Paralelo <Pencil className="h-1.5 w-1.5 lg:h-2 lg:w-2 opacity-50" />
        </span>
        {isEditing ? (
          <Input
            value={paralelo}
            onChange={(e) => setParalelo(e.target.value)}
            onBlur={() => setIsEditing(false)}
            autoFocus
            className="h-5 lg:h-6 w-16 lg:w-20 bg-transparent border-none text-right font-black text-purple-400 p-0 text-xs lg:text-sm focus-visible:ring-0"
          />
        ) : (
          <span
            className="text-xs lg:text-sm font-black text-purple-400 cursor-pointer hover:underline"
            onClick={() => setIsEditing(true)}
          >
            {paralelo}
          </span>
        )}
      </div>
      <Button variant="ghost" size="icon" className="hidden lg:flex h-8 w-8 text-zinc-500 hover:text-white">
        <RefreshCw className="h-4 w-4" />
      </Button>
    </div>
  )
}
