// components/ChatbotWidget.jsx
import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  Box,
  Card,
  CardHeader,
  CardContent,
  IconButton,
  TextField,
  Typography,
  Paper,
  Stack
} from '@mui/material';
import {
  Chat as ChatIcon,
  Close as CloseIcon,
  Send as SendIcon
} from '@mui/icons-material';
import { useSelector } from 'react-redux';
import { aiApi } from '../services/api';

const ChatbotWidget = () => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, typing, scrollToBottom]);

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  const handleSendMessage = useCallback(async () => {
    const userMessage = input.trim();
    if (!userMessage || typing) return;

    const userMsg = {
      id: Date.now(),
      role: 'user',
      text: userMessage,
      timestamp: new Date().toISOString()
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setTyping(true);

    try {
      const response = await aiApi.post('/chat', {
        message: userMessage,
        context: 'product-help'
      });

      const botMsg = {
        id: Date.now() + 1,
        role: 'bot',
        text: response.data.reply || response.data.response || response.data.message || 'I could not process that.',
        timestamp: new Date().toISOString()
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      const errorMsg = {
        id: Date.now() + 1,
        role: 'bot',
        text: 'Sorry, I encountered an error. Please try again.',
        timestamp: new Date().toISOString()
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setTyping(false);
    }
  }, [input, typing]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const TypingIndicator = () => (
    <Box sx={{ display: 'flex', alignItems: 'center', ml: 2, mb: 1 }}>
      <Paper
        elevation={0}
        sx={{
          bgcolor: '#f0f0f0',
          borderRadius: 3,
          px: 2,
          py: 1,
          display: 'flex',
          gap: 0.5
        }}
      >
        {[0, 1, 2].map((i) => (
          <Box
            key={i}
            sx={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              bgcolor: '#999',
              animation: `pulse 1.4s infinite ease-in-out ${i * 0.2}s`
            }}
          />
        ))}
      </Paper>
    </Box>
  );

  return (
    <>
      <style>{`
        @keyframes pulse {
          0%, 80%, 100% { transform: scale(0.6); opacity: 0.5; }
          40% { transform: scale(1); opacity: 1; }
        }
      `}</style>

      {/* Floating button */}
      <IconButton
        onClick={() => setOpen(!open)}
        sx={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          zIndex: 1300,
          width: 56,
          height: 56,
          bgcolor: '#1976d2',
          boxShadow: 3,
          '&:hover': { bgcolor: '#1565c0' }
        }}
      >
        <ChatIcon sx={{ color: 'white', fontSize: 28 }} />
      </IconButton>

      {/* Chat panel */}
      {open && (
        <Card
          sx={{
            position: 'fixed',
            bottom: 90,
            right: 24,
            width: 380,
            height: 450,
            zIndex: 1300,
            display: 'flex',
            flexDirection: 'column',
            boxShadow: 6,
            borderRadius: 2
          }}
        >
          {/* Header */}
          <CardHeader
            title={
              <Typography variant="h6" fontWeight="bold">
                EasyShop AI Assistant
              </Typography>
            }
            sx={{ bgcolor: '#1976d2', color: 'white', px: 2 }}
            action={
              <IconButton
                size="small"
                onClick={() => setOpen(false)}
                sx={{ color: 'white' }}
              >
                <CloseIcon />
              </IconButton>
            }
          />

          {/* Messages area */}
          <CardContent
            sx={{
              flex: 1,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              bgcolor: '#fafafa'
            }}
          >
            {!isAuthenticated ? (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1 }}>
                <Typography variant="body2" color="text.secondary" textAlign="center">
                  Please login to use the AI assistant
                </Typography>
              </Box>
            ) : (
              <>
                {messages.length === 0 && !typing && (
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1 }}>
                    <Typography variant="body2" color="text.secondary" textAlign="center">
                      Ask me anything about our products!
                    </Typography>
                  </Box>
                )}
                {messages.map((msg) => (
                  <Box
                    key={msg.id}
                    sx={{
                      display: 'flex',
                      justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                      mb: 1
                    }}
                  >
                    <Paper
                      elevation={0}
                      sx={{
                        maxWidth: '80%',
                        bgcolor: msg.role === 'user' ? '#1976d2' : '#f0f0f0',
                        color: msg.role === 'user' ? 'white' : 'inherit',
                        borderRadius: 3,
                        px: 2,
                        py: 1,
                        wordBreak: 'break-word'
                      }}
                    >
                      <Typography variant="body2">{msg.text}</Typography>
                      <Typography
                        variant="caption"
                        sx={{
                          display: 'block',
                          mt: 0.5,
                          opacity: 0.7,
                          textAlign: msg.role === 'user' ? 'right' : 'left'
                        }}
                      >
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </Typography>
                    </Paper>
                  </Box>
                ))}
                {typing && <TypingIndicator />}
                <div ref={messagesEndRef} />
              </>
            )}
          </CardContent>

          {/* Input area */}
          {isAuthenticated && (
            <Box
              sx={{
                p: 1.5,
                borderTop: '1px solid #eee',
                display: 'flex',
                gap: 1
              }}
            >
              <TextField
                inputRef={inputRef}
                fullWidth
                size="small"
                placeholder="Type your message..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={typing}
              />
              <IconButton
                color="primary"
                onClick={handleSendMessage}
                disabled={typing || !input.trim()}
                sx={{ width: 40, height: 40 }}
              >
                <SendIcon />
              </IconButton>
            </Box>
          )}
        </Card>
      )}
    </>
  );
};

export default ChatbotWidget;
