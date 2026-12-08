#!/bin/bash

# Deligo Development Server Status Checker
echo "🔍 Checking Deligo Development Servers..."
echo ""

# Check Next.js (port 3000)
if curl -s http://localhost:3000 > /dev/null; then
    echo "✅ Next.js Frontend       - http://localhost:3000"
else
    echo "❌ Next.js Frontend       - Not running on http://localhost:3000"
fi

# Check Recommendation Server (port 8000)
if curl -s http://localhost:8000/health > /dev/null; then
    echo "✅ Recommendation Server  - http://localhost:8000"
else
    echo "❌ Recommendation Server  - Not running on http://localhost:8000"
fi

# Check Search Server (port 8002)
if curl -s http://localhost:8002/health > /dev/null; then
    echo "✅ Search Server          - http://localhost:8002"
else
    echo "❌ Search Server          - Not running on http://localhost:8002"
fi

# Check Meilisearch (port 7700, used by the search server)
if curl -s http://localhost:7700/health > /dev/null; then
    echo "✅ Meilisearch            - http://localhost:7700"
else
    echo "❌ Meilisearch            - Not running on http://localhost:7700"
fi

# Check Demand Forecast Server (port 8004)
if curl -s http://localhost:8004/health > /dev/null; then
    echo "✅ Demand Forecast Server - http://localhost:8004"
else
    echo "❌ Demand Forecast Server - Not running on http://localhost:8004"
fi

# Check Chatbot Server (port 8005)
if curl -s http://localhost:8005/health > /dev/null; then
    echo "✅ Chatbot Server         - http://localhost:8005"
else
    echo "❌ Chatbot Server         - Not running on http://localhost:8005"
fi

# Check Seller Assistant (port 8006)
if curl -s http://localhost:8006/health > /dev/null; then
    echo "✅ Seller Assistant       - http://localhost:8006"
else
    echo "❌ Seller Assistant       - Not running on http://localhost:8006"
fi

echo ""
echo "🌐 Open in browser: http://localhost:3000"