import React, { useState, useRef, useEffect } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { Send, Bot, User, Terminal, Code, FileText, Loader2, AlertCircle } from 'lucide-react'
import { sessionAPI } from '../services/api'
import type { Message } from '../types'

interface ChatInterfaceProps {
  sessionId: string
  projectId: string
  userId: string
  isActive: boolean
}

export function ChatInterface({ sessionId, projectId, userId, isActive }: ChatInterfaceProps) {
  const [inputValue, setInputValue] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const { data: messages = [], isLoading } = useQuery({
    queryKey: ['session-messages', sessionId],
    queryFn: () => sessionAPI.getMessages(sessionId),
    enabled: !!sessionId,
    refetchInterval: isStreaming ? 1000 : false, // Poll while streaming
  })

  const sendMessageMutation = useMutation({
    mutationFn: (content: string) =>
      sessionAPI.sendMessage(sessionId, {
        content,
        providerID: 'anthropic', // TODO: Make configurable
        modelID: 'claude-3-5-sonnet-20241022', // TODO: Make configurable
      }),
    onMutate: () => {
      setIsStreaming(true)
    },
    onSettled: () => {
      setIsStreaming(false)
    },
  })

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current
    if (textarea) {
      textarea.style.height = 'auto'
      textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`
    }
  }, [inputValue])

  const handleSendMessage = () => {
    if (!inputValue.trim() || isStreaming || !isActive) return

    sendMessageMutation.mutate(inputValue.trim())
    setInputValue('')
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const renderMessagePart = (part: any) => {
    switch (part.type) {
      case 'text':
        return (
          <div className="prose prose-sm max-w-none text-foreground">
            <pre className="whitespace-pre-wrap font-sans text-sm">{part.content}</pre>
          </div>
        )
      
      case 'tool_call':
        return (
          <div className="bg-muted/50 border border-border rounded-md p-3 my-2">
            <div className="flex items-center space-x-2 mb-2">
              <Terminal className="h-4 w-4 text-blue-500" />
              <span className="text-sm font-medium">Tool: {part.content.name}</span>
            </div>
            <pre className="text-xs text-muted-foreground bg-background p-2 rounded overflow-x-auto">
              {JSON.stringify(part.content.parameters, null, 2)}
            </pre>
          </div>
        )
      
      case 'tool_result':
        return (
          <div className="bg-green-50 dark:bg-green-900/10 border border-green-200 dark:border-green-800 rounded-md p-3 my-2">
            <div className="flex items-center space-x-2 mb-2">
              <Code className="h-4 w-4 text-green-500" />
              <span className="text-sm font-medium">Result</span>
            </div>
            <pre className="text-xs text-foreground bg-background p-2 rounded overflow-x-auto whitespace-pre-wrap">
              {typeof part.content === 'string' ? part.content : JSON.stringify(part.content, null, 2)}
            </pre>
          </div>
        )
      
      case 'error':
        return (
          <div className="bg-destructive/10 border border-destructive/20 rounded-md p-3 my-2">
            <div className="flex items-center space-x-2 mb-2">
              <AlertCircle className="h-4 w-4 text-destructive" />
              <span className="text-sm font-medium text-destructive">Error</span>
            </div>
            <p className="text-sm text-destructive">{part.content}</p>
          </div>
        )
      
      default:
        return (
          <div className="text-xs text-muted-foreground bg-muted p-2 rounded">
            Unknown part type: {part.type}
          </div>
        )
    }
  }

  const renderMessage = (message: Message) => {
    const isUser = message.info.type === 'user'
    
    return (
      <div key={message.info.id} className={`mb-4 ${isUser ? 'ml-8' : 'mr-8'}`}>
        <div className="flex items-start space-x-3">
          <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
            isUser ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
          }`}>
            {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
          </div>
          
          <div className="flex-1 space-y-2">
            <div className="flex items-center space-x-2">
              <span className="text-sm font-medium">
                {isUser ? 'You' : 'OpenCode AI'}
              </span>
              <span className="text-xs text-muted-foreground">
                {new Date(message.info.time.created).toLocaleTimeString()}
              </span>
            </div>
            
            <div className="space-y-1">
              {message.parts.map((part, index) => (
                <div key={part.id || index}>
                  {renderMessagePart(part)}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!isActive) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground p-6">
        <div className="text-center">
          <Bot className="h-8 w-8 mx-auto mb-4" />
          <p className="mb-2">AI session not active</p>
          <p className="text-sm">Start the session to begin chatting</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center space-x-2">
          <Bot className="h-5 w-5 text-primary" />
          <h3 className="font-medium">AI Assistant</h3>
          {isStreaming && (
            <div className="flex items-center space-x-1 text-xs text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" />
              <span>Thinking...</span>
            </div>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-auto p-4 space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Bot className="h-8 w-8 mx-auto mb-4" />
            <p className="mb-2">No messages yet</p>
            <p className="text-sm">Start a conversation with the AI about your code</p>
          </div>
        ) : (
          <>
            {messages.map(renderMessage)}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-border p-4">
        <div className="flex space-x-2">
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your code, request changes, or get help..."
              className="w-full px-3 py-2 border border-input bg-background text-foreground rounded-md resize-none focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
              rows={1}
              disabled={isStreaming}
            />
          </div>
          <button
            onClick={handleSendMessage}
            disabled={!inputValue.trim() || isStreaming}
            className="p-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
        
        <p className="text-xs text-muted-foreground mt-2">
          Press Enter to send, Shift+Enter for new line
        </p>
      </div>
    </div>
  )
}