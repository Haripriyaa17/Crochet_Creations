// chatbot.js - Complete Multi-Purpose Chatbot Implementation
// Place this file in your js/ folder

class CrochetChatbot {
  constructor() {
    this.API_BASE_URL = 'http://127.0.0.1:8000';
    this.isOpen = false;
    this.currentChatType = 'support';
    this.conversationHistory = [];
    this.currentUser = null;
    this.isTyping = false;
    
    this.init();
  }

  async init() {
    // Get current user
    if (typeof authHelper !== 'undefined') {
      try {
        this.currentUser = await authHelper.getCurrentUser();
        if (this.currentUser) {
          console.log('✓ Chatbot: User logged in:', this.currentUser.id);
        } else {
          console.log('ℹ Chatbot: No user logged in (guest mode)');
        }
      } catch (error) {
        console.error('Chatbot: Error getting user:', error);
      }
    }
    
    // Inject chatbot UI
    this.injectStyles();
    this.injectHTML();
    this.attachEventListeners();
    
    // Show welcome message after short delay
    setTimeout(() => this.showWelcomeMessage(), 1000);
  }

  injectStyles() {
    const styles = `
      <style id="chatbot-styles">
        /* Chatbot Container */
        .chatbot-container {
          position: fixed;
          bottom: 20px;
          right: 20px;
          z-index: 9999;
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        }

        /* Chat Button (Collapsed) */
        .chat-button {
          width: 60px;
          height: 60px;
          border-radius: 50%;
          background: linear-gradient(135deg, #e87e9e, #ee9ca7);
          border: none;
          cursor: pointer;
          box-shadow: 0 4px 20px rgba(232, 126, 158, 0.4);
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.3s ease;
          position: relative;
        }

        .chat-button:hover {
          transform: scale(1.1);
          box-shadow: 0 6px 30px rgba(232, 126, 158, 0.6);
        }

        .chat-button i {
          font-size: 24px;
          color: white;
        }

        .chat-button .notification-badge {
          position: absolute;
          top: -5px;
          right: -5px;
          background: #ff4444;
          color: white;
          border-radius: 50%;
          width: 20px;
          height: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 11px;
          font-weight: bold;
          animation: pulse 2s infinite;
        }

        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.1); }
        }

        /* Chat Window */
        .chat-window {
          position: fixed;
          bottom: 90px;
          right: 20px;
          width: 380px;
          max-width: calc(100vw - 40px);
          height: 550px;
          max-height: calc(100vh - 120px);
          background: white;
          border-radius: 20px;
          box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
          display: none;
          flex-direction: column;
          overflow: hidden;
          animation: slideUp 0.3s ease;
        }

        .chat-window.open {
          display: flex;
        }

        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        /* Chat Header */
        .chat-header {
          background: linear-gradient(135deg, #e87e9e, #ee9ca7);
          color: white;
          padding: 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .chat-header-title {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .chat-header-title i {
          font-size: 24px;
        }

        .chat-header-text h3 {
          margin: 0;
          font-size: 18px;
          font-weight: 600;
        }

        .chat-header-text p {
          margin: 2px 0 0 0;
          font-size: 12px;
          opacity: 0.9;
        }

        .chat-close {
          background: none;
          border: none;
          color: white;
          font-size: 24px;
          cursor: pointer;
          padding: 5px;
          width: 30px;
          height: 30px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          transition: background 0.3s;
        }

        .chat-close:hover {
          background: rgba(255, 255, 255, 0.2);
        }

        /* Chat Type Tabs */
        .chat-tabs {
          display: flex;
          background: #f8f9fa;
          border-bottom: 1px solid #e0e0e0;
          padding: 0;
        }

        .chat-tab {
          flex: 1;
          padding: 12px 8px;
          background: none;
          border: none;
          cursor: pointer;
          font-size: 12px;
          font-weight: 500;
          color: #666;
          transition: all 0.3s;
          border-bottom: 3px solid transparent;
        }

        .chat-tab:hover {
          background: #f0f0f0;
          color: #333;
        }

        .chat-tab.active {
          color: #e87e9e;
          border-bottom-color: #e87e9e;
          background: white;
        }

        .chat-tab i {
          display: block;
          font-size: 16px;
          margin-bottom: 4px;
        }

        /* Chat Messages */
        .chat-messages {
          flex: 1;
          overflow-y: auto;
          padding: 20px;
          background: #f8f9fa;
          scroll-behavior: smooth;
        }

        .chat-message {
          display: flex;
          margin-bottom: 15px;
          animation: fadeIn 0.3s ease;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .chat-message.user {
          justify-content: flex-end;
        }

        .message-content {
          max-width: 75%;
          padding: 12px 16px;
          border-radius: 18px;
          line-height: 1.5;
          font-size: 14px;
        }

        .chat-message.bot .message-content {
          background: white;
          color: #333;
          border-bottom-left-radius: 4px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        }

        .chat-message.user .message-content {
          background: linear-gradient(135deg, #e87e9e, #ee9ca7);
          color: white;
          border-bottom-right-radius: 4px;
        }

        .message-time {
          font-size: 11px;
          opacity: 0.6;
          margin-top: 4px;
          text-align: right;
        }

        /* Typing Indicator */
        .typing-indicator {
          display: none;
          align-items: center;
          gap: 8px;
          padding: 12px 16px;
          background: white;
          border-radius: 18px;
          width: fit-content;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        }

        .typing-indicator.show {
          display: flex;
        }

        .typing-dot {
          width: 8px;
          height: 8px;
          background: #999;
          border-radius: 50%;
          animation: typing 1.4s infinite;
        }

        .typing-dot:nth-child(2) { animation-delay: 0.2s; }
        .typing-dot:nth-child(3) { animation-delay: 0.4s; }

        @keyframes typing {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-10px); }
        }

        /* Quick Replies */
        .quick-replies {
          padding: 10px 20px;
          background: white;
          border-top: 1px solid #e0e0e0;
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          max-height: 100px;
          overflow-y: auto;
        }

        .quick-reply-btn {
          padding: 8px 14px;
          background: #f0f0f0;
          border: 1px solid #e0e0e0;
          border-radius: 20px;
          font-size: 13px;
          cursor: pointer;
          transition: all 0.3s;
          white-space: nowrap;
        }

        .quick-reply-btn:hover {
          background: #e87e9e;
          color: white;
          border-color: #e87e9e;
        }

        /* Chat Input */
        .chat-input {
          padding: 15px 20px;
          background: white;
          border-top: 1px solid #e0e0e0;
          display: flex;
          gap: 10px;
          align-items: center;
        }

        .chat-input input {
          flex: 1;
          padding: 12px 16px;
          border: 1px solid #e0e0e0;
          border-radius: 25px;
          font-size: 14px;
          outline: none;
          transition: border-color 0.3s;
        }

        .chat-input input:focus {
          border-color: #e87e9e;
        }

        .chat-send-btn {
          width: 40px;
          height: 40px;
          background: linear-gradient(135deg, #e87e9e, #ee9ca7);
          border: none;
          border-radius: 50%;
          color: white;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.3s;
        }

        .chat-send-btn:hover {
          transform: scale(1.1);
        }

        .chat-send-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        /* Mobile Responsive */
        @media (max-width: 768px) {
          .chat-window {
            width: calc(100vw - 40px);
            height: calc(100vh - 120px);
            bottom: 90px;
            right: 20px;
          }

          .chat-tab {
            font-size: 10px;
            padding: 10px 5px;
          }

          .chat-tab i {
            font-size: 14px;
          }
        }

        /* Scrollbar Styling */
        .chat-messages::-webkit-scrollbar {
          width: 6px;
        }

        .chat-messages::-webkit-scrollbar-track {
          background: #f0f0f0;
        }

        .chat-messages::-webkit-scrollbar-thumb {
          background: #ccc;
          border-radius: 3px;
        }

        .chat-messages::-webkit-scrollbar-thumb:hover {
          background: #999;
        }
      </style>
    `;
    
    document.head.insertAdjacentHTML('beforeend', styles);
  }

  injectHTML() {
    const html = `
      <div class="chatbot-container">
        <!-- Chat Button -->
        <button class="chat-button" id="chat-toggle-btn">
          <i class="fas fa-comments"></i>
          <span class="notification-badge" style="display: none;">1</span>
        </button>

        <!-- Chat Window -->
        <div class="chat-window" id="chat-window">
          <!-- Header -->
          <div class="chat-header">
            <div class="chat-header-title">
              <i class="fas fa-robot"></i>
              <div class="chat-header-text">
                <h3>Crochet Assistant</h3>
                <p id="chat-status">Online • Ready to help</p>
              </div>
            </div>
            <button class="chat-close" id="chat-close-btn">
              <i class="fas fa-times"></i>
            </button>
          </div>

          <!-- Chat Type Tabs -->
          <div class="chat-tabs">
            <button class="chat-tab active" data-type="support">
              <i class="fas fa-headset"></i>
              <span>Support</span>
            </button>
            <button class="chat-tab" data-type="care">
              <i class="fas fa-spray-can"></i>
              <span>Care Tips</span>
            </button>
            <button class="chat-tab" data-type="custom_order">
              <i class="fas fa-magic"></i>
              <span>Custom</span>
            </button>
          </div>

          <!-- Messages Area -->
          <div class="chat-messages" id="chat-messages">
            <!-- Messages will be inserted here -->
          </div>

          <!-- Typing Indicator -->
          <div class="chat-message bot">
            <div class="typing-indicator" id="typing-indicator">
              <div class="typing-dot"></div>
              <div class="typing-dot"></div>
              <div class="typing-dot"></div>
            </div>
          </div>

          <!-- Quick Replies -->
          <div class="quick-replies" id="quick-replies">
            <!-- Quick reply buttons will be inserted here -->
          </div>

          <!-- Input Area -->
          <div class="chat-input">
            <input 
              type="text" 
              id="chat-input-field" 
              placeholder="Type your message..."
              maxlength="500"
            />
            <button class="chat-send-btn" id="chat-send-btn">
              <i class="fas fa-paper-plane"></i>
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', html);
  }

  attachEventListeners() {
    // Toggle chat
    document.getElementById('chat-toggle-btn').addEventListener('click', () => {
      this.toggleChat();
    });

    document.getElementById('chat-close-btn').addEventListener('click', () => {
      this.toggleChat();
    });

    // Chat type tabs
    document.querySelectorAll('.chat-tab').forEach(tab => {
      tab.addEventListener('click', (e) => {
        this.switchChatType(e.currentTarget.dataset.type);
      });
    });

    // Send message
    document.getElementById('chat-send-btn').addEventListener('click', () => {
      this.sendMessage();
    });

    document.getElementById('chat-input-field').addEventListener('keypress', (e) => {
      if (e.key === 'Enter' && !this.isTyping) {
        this.sendMessage();
      }
    });
  }

  toggleChat() {
    this.isOpen = !this.isOpen;
    const chatWindow = document.getElementById('chat-window');
    const notificationBadge = document.querySelector('.notification-badge');
    
    if (this.isOpen) {
      chatWindow.classList.add('open');
      notificationBadge.style.display = 'none';
      document.getElementById('chat-input-field').focus();
    } else {
      chatWindow.classList.remove('open');
    }
  }

  switchChatType(type) {
    this.currentChatType = type;
    this.conversationHistory = [];
    
    // Update active tab
    document.querySelectorAll('.chat-tab').forEach(tab => {
      tab.classList.remove('active');
    });
    document.querySelector(`[data-type="${type}"]`).classList.add('active');
    
    // Clear messages
    document.getElementById('chat-messages').innerHTML = '';
    
    // Show appropriate welcome message
    this.showWelcomeMessage();
  }

  showWelcomeMessage() {
    const welcomeMessages = {
      support: {
        text: "Hi! 👋 I'm your Customer Support Assistant. How can I help you today?",
        quickReplies: [
          "Track my order",
          "Shipping info",
          "Return policy",
          "Product questions"
        ]
      },
      care: {
        text: "Hello! 🧼 I'm here to help you care for your crochet items. What would you like to know?",
        quickReplies: [
          "How to wash",
          "Remove stains",
          "Storage tips",
          "Repair advice"
        ]
      },
      custom_order: {
        text: "Hi! 🎨 I'd love to help you create a custom crochet item! What did you have in mind?",
        quickReplies: [
          "Keychain",
          "Plushie",
          "Blanket",
          "Tell me more"
        ]
      }
    };
    
    const welcome = welcomeMessages[this.currentChatType];
    this.addMessage(welcome.text, 'bot');
    this.showQuickReplies(welcome.quickReplies);
  }

  showQuickReplies(replies) {
    const container = document.getElementById('quick-replies');
    container.innerHTML = replies.map(reply => 
      `<button class="quick-reply-btn" onclick="chatbot.handleQuickReply('${reply}')">${reply}</button>`
    ).join('');
  }

  handleQuickReply(text) {
    this.sendMessage(text);
    document.getElementById('quick-replies').innerHTML = '';
  }

  addMessage(text, sender = 'bot') {
    const messagesContainer = document.getElementById('chat-messages');
    const time = new Date().toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
    
    const messageHTML = `
      <div class="chat-message ${sender}">
        <div class="message-content">
          ${text}
          <div class="message-time">${time}</div>
        </div>
      </div>
    `;
    
    messagesContainer.insertAdjacentHTML('beforeend', messageHTML);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  async sendMessage(text = null) {
    const input = document.getElementById('chat-input-field');
    const message = text || input.value.trim();
    
    if (!message || this.isTyping) return;
    
    // Add user message
    this.addMessage(message, 'user');
    
    // Clear input
    if (!text) input.value = '';
    
    // Add to conversation history
    this.conversationHistory.push({
      role: 'user',
      content: message
    });
    
    // Show typing indicator
    this.showTyping(true);
    
    try {
      // Prepare request body
      const requestBody = {
        message: message,
        type: this.currentChatType,
        history: this.conversationHistory.slice(-5)
      };
      
      // Add user_id if logged in
      if (this.currentUser && this.currentUser.id) {
        requestBody.user_id = this.currentUser.id;
        console.log('📤 Sending chat with user_id:', this.currentUser.id);
      } else {
        console.log('📤 Sending chat as guest (no user_id)');
      }
      
      // Call API
      const response = await fetch(`${this.API_BASE_URL}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      });
      
      if (!response.ok) {
        throw new Error('Chat API error');
      }
      
      const data = await response.json();
      
      // Hide typing
      this.showTyping(false);
      
      // Add bot response
      this.addMessage(data.response, 'bot');
      
      // Add to conversation history
      this.conversationHistory.push({
        role: 'assistant',
        content: data.response
      });
      
      console.log('✓ Chat response received');
      
    } catch (error) {
      console.error('Chat error:', error);
      this.showTyping(false);
      this.addMessage(
        "I'm having trouble connecting right now. Please try again or contact support@crochet.com 😊",
        'bot'
      );
    }
  }

  showTyping(show) {
    this.isTyping = show;
    const indicator = document.getElementById('typing-indicator');
    const sendBtn = document.getElementById('chat-send-btn');
    const status = document.getElementById('chat-status');
    
    if (show) {
      indicator.classList.add('show');
      sendBtn.disabled = true;
      status.textContent = 'Typing...';
    } else {
      indicator.classList.remove('show');
      sendBtn.disabled = false;
      status.textContent = 'Online • Ready to help';
    }
  }
}

// Initialize chatbot when DOM is ready
let chatbot;
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    chatbot = new CrochetChatbot();
  });
} else {
  chatbot = new CrochetChatbot();
}

// Make chatbot globally accessible
window.chatbot = chatbot;