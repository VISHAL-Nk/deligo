#!/bin/bash

# Deligo Development Server Launcher
# Starts all 3 servers in separate terminal windows

echo "🚀 Starting Deligo Development Environment..."

# Check if gnome-terminal is available, fallback to other terminals
if command -v gnome-terminal &> /dev/null; then
    TERMINAL="gnome-terminal"
elif command -v konsole &> /dev/null; then
    TERMINAL="konsole"
elif command -v xfce4-terminal &> /dev/null; then
    TERMINAL="xfce4-terminal"
elif command -v alacritty &> /dev/null; then
    TERMINAL="alacritty"
else
    echo "❌ No supported terminal found. Please install gnome-terminal, konsole, xfce4-terminal, or alacritty"
    exit 1
fi

# Get the current directory
PROJECT_DIR=$(pwd)

echo "📱 Starting Next.js Frontend Server..."
if [ "$TERMINAL" = "gnome-terminal" ]; then
    gnome-terminal --tab --title="Next.js (Port 3000)" -- bash -c "cd '$PROJECT_DIR' && npm run dev:next; exec bash"
elif [ "$TERMINAL" = "konsole" ]; then
    konsole --new-tab -e bash -c "cd '$PROJECT_DIR' && npm run dev:next; exec bash" &
elif [ "$TERMINAL" = "xfce4-terminal" ]; then
    xfce4-terminal --tab --title="Next.js" --command="bash -c 'cd $PROJECT_DIR && npm run dev:next; exec bash'" &
elif [ "$TERMINAL" = "alacritty" ]; then
    alacritty --title "Next.js (Port 3000)" -e bash -c "cd '$PROJECT_DIR' && npm run dev:next; exec bash" &
fi

sleep 2

echo "🤖 Starting Recommendation Server..."
if [ "$TERMINAL" = "gnome-terminal" ]; then
    gnome-terminal --tab --title="Recommendation (Port 8000)" -- bash -c "cd '$PROJECT_DIR' && npm run dev:recommendation; exec bash"
elif [ "$TERMINAL" = "konsole" ]; then
    konsole --new-tab -e bash -c "cd '$PROJECT_DIR' && npm run dev:recommendation; exec bash" &
elif [ "$TERMINAL" = "xfce4-terminal" ]; then
    xfce4-terminal --tab --title="Recommendation" --command="bash -c 'cd $PROJECT_DIR && npm run dev:recommendation; exec bash'" &
elif [ "$TERMINAL" = "alacritty" ]; then
    alacritty --title "Recommendation (Port 8000)" -e bash -c "cd '$PROJECT_DIR' && npm run dev:recommendation; exec bash" &
fi

sleep 2

echo "🔍 Starting Meilesearch Server..."
if [ "$TERMINAL" = "gnome-terminal" ]; then
    gnome-terminal --tab --title="Search (Port 8002)" -- bash -c "cd '$PROJECT_DIR' && ./meilisearch; exec bash"
elif [ "$TERMINAL" = "konsole" ]; then
    konsole --new-tab -e bash -c "cd '$PROJECT_DIR' && ./meilisearch; exec bash" &
elif [ "$TERMINAL" = "xfce4-terminal" ]; then
    xfce4-terminal --tab --title="Search" --command="bash -c 'cd $PROJECT_DIR && ./meilisearch; exec bash'" &
elif [ "$TERMINAL" = "alacritty" ]; then
    alacritty --title "Search (Port 8002)" -e bash -c "cd '$PROJECT_DIR' && ./meilisearch; exec bash" &
fi

sleep 2

echo "🔍 Starting Search Server..."
if [ "$TERMINAL" = "gnome-terminal" ]; then
    gnome-terminal --tab --title="Search (Port 8002)" -- bash -c "cd '$PROJECT_DIR' && npm run dev:search; exec bash"
elif [ "$TERMINAL" = "konsole" ]; then
    konsole --new-tab -e bash -c "cd '$PROJECT_DIR' && npm run dev:search; exec bash" &
elif [ "$TERMINAL" = "xfce4-terminal" ]; then
    xfce4-terminal --tab --title="Search" --command="bash -c 'cd $PROJECT_DIR && npm run dev:search; exec bash'" &
elif [ "$TERMINAL" = "alacritty" ]; then
    alacritty --title "Search (Port 8002)" -e bash -c "cd '$PROJECT_DIR' && npm run dev:search; exec bash" &
fi

sleep 2

echo "📈 Starting Demand Forecast Server..."
if [ "$TERMINAL" = "gnome-terminal" ]; then
    gnome-terminal --tab --title="Demand Forecast (Port 8004)" -- bash -c "cd '$PROJECT_DIR' && npm run dev:demand; exec bash"
elif [ "$TERMINAL" = "konsole" ]; then
    konsole --new-tab -e bash -c "cd '$PROJECT_DIR' && npm run dev:demand; exec bash" &
elif [ "$TERMINAL" = "xfce4-terminal" ]; then
    xfce4-terminal --tab --title="Demand Forecast" --command="bash -c 'cd $PROJECT_DIR && npm run dev:demand; exec bash'" &
elif [ "$TERMINAL" = "alacritty" ]; then
    alacritty --title "Demand Forecast (Port 8004)" -e bash -c "cd '$PROJECT_DIR' && npm run dev:demand; exec bash" &
fi

sleep 2

echo "🤖 Starting Chatbot Server..."
if [ "$TERMINAL" = "gnome-terminal" ]; then
    gnome-terminal --tab --title="Chatbot (Port 8005)" -- bash -c "cd '$PROJECT_DIR' && npm run dev:chatbot; exec bash"
elif [ "$TERMINAL" = "konsole" ]; then
    konsole --new-tab -e bash -c "cd '$PROJECT_DIR' && npm run dev:chatbot; exec bash" &
elif [ "$TERMINAL" = "xfce4-terminal" ]; then
    xfce4-terminal --tab --title="Chatbot" --command="bash -c 'cd $PROJECT_DIR && npm run dev:chatbot; exec bash'" &
elif [ "$TERMINAL" = "alacritty" ]; then
    alacritty --title "Chatbot (Port 8005)" -e bash -c "cd '$PROJECT_DIR' && npm run dev:chatbot; exec bash" &
fi

sleep 2

echo "🏷️  Starting Seller Assistant..."
if [ "$TERMINAL" = "gnome-terminal" ]; then
    gnome-terminal --tab --title="Seller Assistant (Port 8006)" -- bash -c "cd '$PROJECT_DIR' && npm run dev:seller-assistant; exec bash"
elif [ "$TERMINAL" = "konsole" ]; then
    konsole --new-tab -e bash -c "cd '$PROJECT_DIR' && npm run dev:seller-assistant; exec bash" &
elif [ "$TERMINAL" = "xfce4-terminal" ]; then
    xfce4-terminal --tab --title="Seller Assistant" --command="bash -c 'cd $PROJECT_DIR && npm run dev:seller-assistant; exec bash'" &
elif [ "$TERMINAL" = "alacritty" ]; then
    alacritty --title "Seller Assistant (Port 8006)" -e bash -c "cd '$PROJECT_DIR' && npm run dev:seller-assistant; exec bash" &
fi

echo ""
echo "✅ All servers started in separate terminals!"
echo ""
echo "🌐 Access your application:"
echo "  • Frontend:        http://localhost:3000"
echo "  • Recommendation:  http://localhost:8000"
echo "  • Search:          http://localhost:8002"
echo "  • Demand Forecast: http://localhost:8004"
echo "  • Chatbot:         http://localhost:8005"
echo "  • Seller Assistant: http://localhost:8006"
echo ""
echo "📊 Monitoring:"
echo "  • Recommendation Health: http://localhost:8000/health"
echo "  • Search Health:         http://localhost:8002/health"
echo "  • Demand Forecast:       http://localhost:8004/docs"
echo "  • Chatbot Health:        http://localhost:8005/health"
echo "  • Chatbot Docs:          http://localhost:8005/docs"
echo "  • Seller Assistant:      http://localhost:8006/healthz"
echo ""
echo "🛑 To stop all servers, close the terminal windows or press Ctrl+C in each terminal"