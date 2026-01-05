#!/bin/bash

echo "🚀 Iniciando Entorno de Desarrollo Masafina..."

# 1. Verificar si Docker está corriendo
if ! docker info > /dev/null 2>&1; then
  echo "⚠️  Docker no parece estar ejecutándose."
  echo "    Por favor, inicia Docker Desktop y vuelve a intentar."
  exit 1
fi

# 2. Levantar servicio WhatsApp (WaHa)
echo "🐳 Iniciando servicio WhatsApp (WaHa)..."
docker compose -f docker-compose.waha.yml up -d

if [ $? -eq 0 ]; then
    echo "✅ WaHa iniciado correctamente."
else
    echo "❌ Error al iniciar WaHa."
    exit 1
fi

# 3. Iniciar Tauri App
echo "🦀 Iniciando Masafina (Tauri + Next.js)..."
bun tauri dev
