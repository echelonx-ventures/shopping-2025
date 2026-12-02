#!/bin/bash

# EasyShop Restart Script
# Restarts all EasyShop platform services

echo "Restarting EasyShop Platform services..."

# Stop all services first
echo "Stopping existing services..."
if [ -f "./stop-platform.sh" ]; then
    bash ./stop-platform.sh
else
    echo "Stop script not found in current directory"
    exit 1
fi

# Wait a bit before starting
echo "Waiting 5 seconds before starting services..."
sleep 5

# Start all services
echo "Starting services..."
if [ -f "./start-platform.sh" ]; then
    bash ./start-platform.sh
else
    echo "Start script not found in current directory"
    exit 1
fi

echo "EasyShop Platform restart completed!"