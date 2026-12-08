#!/bin/bash

# Deligo Development Server Stopper
echo "🛑 Stopping all Deligo development servers..."

# Kill processes by port
echo "Stopping Next.js (port 3000)..."
lsof -ti:3000 | xargs kill -9 2>/dev/null || echo "No process on port 3000"

echo "Stopping Recommendation Server (port 8000)..."
lsof -ti:8000 | xargs kill -9 2>/dev/null || echo "No process on port 8000"

echo "Stopping Search Server (port 8002)..."
lsof -ti:8002 | xargs kill -9 2>/dev/null || echo "No process on port 8002"

echo "Stopping Meilisearch (port 7700)..."
lsof -ti:7700 | xargs kill -9 2>/dev/null || echo "No process on port 7700"

echo "Stopping Demand Forecast Server (port 8004)..."
lsof -ti:8004 | xargs kill -9 2>/dev/null || echo "No process on port 8004"

echo "Stopping Chatbot Server (port 8005)..."
lsof -ti:8005 | xargs kill -9 2>/dev/null || echo "No process on port 8005"

echo "Stopping Seller Assistant (port 8006)..."
lsof -ti:8006 | xargs kill -9 2>/dev/null || echo "No process on port 8006"

# Kill any remaining Python processes related to the servers
echo "Cleaning up Python processes..."
pkill -f "recommendation-server" 2>/dev/null || echo "No recommendation server processes found"
pkill -f "search-server" 2>/dev/null || echo "No search server processes found"

echo ""
echo "✅ All servers stopped!"