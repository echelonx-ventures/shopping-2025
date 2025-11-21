    },
    {
      name: 'admin-seller-service',
      script: './server.js',
      cwd: './easyshop/backend/admin-seller-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.production',
      env: {
        NODE_ENV: 'production',
        PORT: 3011
      },
      error_file: './logs/admin-seller-service-error.log',
      out_file: './logs/admin-seller-service-out.log',
      log_file: './logs/admin-seller-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      watch: false,
      time: true,
      restart_delay: 2000
    }
  ]
};
EOF

# Create logs directory
mkdir -p /home/opc/logs

# Start all services (like opening all kitchen stations)
pm2 start /home/opc/ecosystem.production.config.js

# Save the configuration so services start automatically when server restarts
pm2 save

# Set up PM2 to start when server boots up
sudo env PATH=$PATH:/usr/bin:/home/opc/.nvm/versions/node/$(node -v | cut -d'v' -f2)/bin pm2 startup -u opc --hp /home/opc