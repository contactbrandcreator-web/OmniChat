'use client';

import React, { useState, useEffect } from 'react';
import { 
  MessageSquare, Sparkles, Send, Phone, Search, 
  Settings, Instagram, Facebook, Mail, MoreVertical, 
  CheckCheck, Paperclip, Smile 
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase, isDemoMode } from '@/lib/supabase';

const CHANNELS = [
  { id: 'all', name: 'All Messages', icon: 'MessageSquare', color: 'text-indigo-400' },
  { id: 'whatsapp', name: 'WhatsApp', icon: 'Phone', color: 'text-green-400' },
  { id: 'instagram', name: 'Instagram', icon: 'Instagram', color: 'text-pink-400' },
  { id: 'facebook', name: 'Facebook', icon: 'Facebook', color: 'text-blue-400' },
  { id: 'email', name: 'Email', icon: 'Mail', color: 'text-yellow-400' },
];

const MOCK_CONVERSATIONS = [
  {
    id: 'mock-conv-1',
    last_message: 'Hey, do you have any offer for the enterprise plan?',
    last_message_at: '2024-03-28T14:30:00Z',
    status: 'open',
    customer: {
      id: 'mock-cust-1',
      name: 'Alex Rivera',
      avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Alex',
      status: 'Hot',
      intent_tags: ['Enterprise', 'Urgent']
    },
    channel: {
      type: 'whatsapp'
    }
  }
];

const MOCK_MESSAGES = [
  { id: 1, content: "Hello! I'm interested in your services.", sender_type: 'customer', created_at: '2024-03-28T14:20:00Z' },
  { id: 2, content: "Welcome! How can we help you today?", sender_type: 'agent', created_at: '2024-03-28T14:25:00Z' },
  { id: 3, content: "Hey, do you have any offer for the enterprise plan?", sender_type: 'customer', created_at: '2024-03-28T14:30:00Z' }
];

export default function Dashboard() {
  const [selectedChannel, setSelectedChannel] = useState('all');
  const [conversations, setConversations] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState('');
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [mounted, setMounted] = useState(false);
  const [isAutonomous, setIsAutonomous] = useState(true);
  const [simulationLogs, setSimulationLogs] = useState([]);
  const [stats, setStats] = useState({ qualified: 12, hot: 4, rate: 82 });
  const [showIntegrations, setShowIntegrations] = useState(false);
  const [isPolling, setIsPolling] = useState(false);

  const handlePollNow = async () => {
    if (isPolling) return;
    setIsPolling(true);
    try {
      const res = await fetch('/api/email/poll');
      const data = await res.json();
      if (data.success && data.count > 0) {
        fetchConversations();
      }
    } catch (e) {
      console.error('Manual poll failed', e);
    } finally {
      setIsPolling(false);
    }
  };

  const triggerSimulation = async () => {
    try {
      const res = await fetch('/api/simulation/trigger', { 
        method: 'POST',
        headers: { 'x-api-key': process.env.NEXT_PUBLIC_INTERNAL_API_KEY }
      });
      const data = await res.json();
      
      if (data.success || isDemoMode) {
        const logData = data.data || { customer: 'New Lead', channel: 'whatsapp', content: 'Demo Message' };
        setSimulationLogs(prev => [{
          id: Date.now(),
          type: 'incoming',
          message: `${logData.customer} via ${logData.channel}`,
          time: new Date().toLocaleTimeString()
        }, ...prev].slice(0, 5));
        
        if (isDemoMode) {
            const newConv = {
                id: `mock-conv-${Date.now()}`,
                last_message: logData.content,
                last_message_at: new Date().toISOString(),
                status: 'open',
                customer: {
                    name: logData.customer,
                    avatar_url: `https://api.dicebear.com/7.x/avataaars/svg?seed=${logData.customer}`,
                    status: 'Warm',
                    intent_tags: ['New']
                },
                channel: { type: logData.channel }
            };
            setConversations(prev => [newConv, ...prev]);
        } else {
            fetchConversations();
        }
        
        if (isAutonomous) {
            // Simulate AI "Thinking" and then responding
            setTimeout(async () => {
                try {
                  const aiRes = await fetch('/api/ai/suggest', {
                    method: 'POST',
                    headers: { 
                      'Content-Type': 'application/json',
                      'x-api-key': process.env.NEXT_PUBLIC_INTERNAL_API_KEY
                    },
                    body: JSON.stringify({ message: logData.content })
                  });
                  const aiData = await aiRes.json();
                  
                  setSimulationLogs(prev => [{
                      id: Date.now() + 1,
                      type: 'auto',
                      message: `Auto-Engaged ${logData.customer}: "${(aiData.suggestion || 'Hi there!').substring(0, 30)}..."`,
                      time: new Date().toLocaleTimeString()
                  }, ...prev].slice(0, 5));
                  
                  // Manual refresh for autonomous responses
                  if (activeChat) fetchMessages(activeChat.id);
                  fetchConversations();
                } catch (e) {
                  console.error('Auto-reply AI failed', e);
                }
            }, 2000);
        }
      }
    } catch (err) {
      console.error('Simulation failed', err);
    }
  };

  useEffect(() => {
    setMounted(true);
    fetchConversations();
    
    if (!isDemoMode) {
        const msgChannel = supabase
          .channel('messages-changes')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => {
            if (activeChat) fetchMessages(activeChat.id);
            fetchConversations();
          })
          .subscribe();

        const convChannel = supabase
          .channel('conversations-changes')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, () => {
            fetchConversations();
          })
          .subscribe();

        return () => { 
            supabase.removeChannel(msgChannel);
            supabase.removeChannel(convChannel);
        };
    }
  }, [activeChat]);

  // 5. Internal Gmail Polling - DISABLED (was causing rapid-fire ingestion loop)
  // To receive emails: send to contact.brandcreator@gmail.com with subject containing "TEST"
  // Then click the manual refresh button or wait for real-time Supabase updates.
  // useEffect(() => {
  //   if (isDemoMode) return;
  //   const runPoll = async () => { ... };
  //   const pollInterval = setInterval(runPoll, 60000);
  //   runPoll();
  //   return () => clearInterval(pollInterval);
  // }, [activeChat]);

  const fetchConversations = async () => {
    try {
      const { data, error } = await supabase
        .from('conversations')
        .select('*, customer:customers(*), channel:channels(*)')
        .order('last_message_at', { ascending: false });
      
      if (data && data.length > 0) {
        setConversations(data);
      } else if (isDemoMode || error || (data && data.length === 0)) {
        if (conversations.length === 0) setConversations(MOCK_CONVERSATIONS);
      }
    } catch (e) {
      if (conversations.length === 0) setConversations(MOCK_CONVERSATIONS);
    }
  };

  const fetchMessages = async (conversationId) => {
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });
      
      if (data && data.length > 0) {
        setMessages(data);
        const lastMsg = data[data.length - 1];
        
        // Check for existing AI suggestion in the DB first
        const { data: existingAi } = await supabase
          .from('ai_suggestions')
          .select('*')
          .eq('conversation_id', conversationId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (existingAi) {
          setAiAnalysis({
            suggestion: existingAi.content,
            sentiment: existingAi.sentiment,
            intent: existingAi.intent,
            score: (existingAi.confidence || 0.5) * 100,
            status: 'Warm', // Derived
            tags: [] // Derived
          });
        } else if (lastMsg && lastMsg.sender_type === 'customer') {
          analyzeWithAI(lastMsg.content);
        }
      } else if (isDemoMode || error || (data && data.length === 0)) {
        setMessages(MOCK_MESSAGES.map(m => ({ ...m, conversation_id: conversationId })));
        analyzeWithAI(MOCK_MESSAGES[MOCK_MESSAGES.length - 1].content);
      }
    } catch (e) {
      setMessages(MOCK_MESSAGES.map(m => ({ ...m, conversation_id: conversationId })));
      analyzeWithAI(MOCK_MESSAGES[MOCK_MESSAGES.length - 1].content);
    }
  };

  const analyzeWithAI = async (content) => {
    setAiAnalysis(null);
    try {
      const response = await fetch('/api/ai/suggest', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-api-key': process.env.NEXT_PUBLIC_INTERNAL_API_KEY
        },
        body: JSON.stringify({ message: content })
      });
      const data = await response.json();
      setAiAnalysis(data);
    } catch (e) {
      console.error('AI analysis failed', e);
    }
  };

  const handleSendMessage = async (customContent = null) => {
    const contentToSend = customContent || message;
    if (!contentToSend.trim() || !activeChat) return;

    if (isDemoMode) {
        // ... (existing demo logic)
        const newMsg = {
            id: Date.now(),
            conversation_id: activeChat.id,
            content: contentToSend,
            sender_type: 'agent',
            created_at: new Date().toISOString()
        };
        setMessages(prev => [...prev, newMsg]);
        if (!customContent) setMessage('');
        return;
    }

    try {
      const res = await fetch('/api/messages/send', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-api-key': process.env.NEXT_PUBLIC_INTERNAL_API_KEY
        },
        body: JSON.stringify({
          conversationId: activeChat.id,
          content: contentToSend
        })
      });
      const data = await res.json();
      if (data.success) {
        if (!customContent) setMessage('');
        // Fallback for when Realtime is slow or disabled
        fetchMessages(activeChat.id);
        fetchConversations();
      }
    } catch (err) {
      console.error('Failed to send message:', err);
    }
  };

  const filteredConversations = selectedChannel === 'all' 
    ? conversations 
    : conversations.filter(c => c.channel.type === selectedChannel);

  if (!mounted) return <div className="h-screen bg-[#0a0a0c]" suppressHydrationWarning />;

  return (
    <main className="dashboard-layout bg-[#020202] text-white" suppressHydrationWarning={true}>
      {/* 1. ULTRA-SLIM NAVIGATION */}
      <aside className="border-r border-white/5 bg-black/40 flex flex-col items-center py-8 justify-between z-50" suppressHydrationWarning>
        <div className="flex flex-col items-center gap-10">
          <motion.div 
            whileHover={{ scale: 1.1, rotate: 5 }}
            onClick={triggerSimulation}
            role="button"
            tabIndex={0}
            className="fixed-icon-btn bg-indigo-500 shadow-lg shadow-indigo-500/20 cursor-pointer group relative"
            suppressHydrationWarning
          >
            <Sparkles className="text-white" size={20} fill="currentColor" />
            <div className="absolute left-full ml-4 px-3 py-1 bg-indigo-500 text-[10px] font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
              Trigger Simulation
            </div>
          </motion.div>
          
          <nav className="flex flex-col gap-5">
            {CHANNELS.map((channel) => {
              const Icon = { MessageSquare, Phone, Instagram, Facebook, Mail }[channel.icon];
              const isActive = selectedChannel === channel.id;
              return (
                <div
                  key={channel.id}
                  onClick={() => setSelectedChannel(channel.id)}
                  role="button"
                  tabIndex={0}
                  className={`fixed-icon-btn transition-all group relative cursor-pointer ${
                    isActive ? 'bg-white/10 text-white shadow-[0_0_20px_rgba(255,255,255,0.05)]' : 'text-white/20 hover:text-white/40'
                  }`}
                  suppressHydrationWarning
                >
                  <Icon size={18} className={isActive ? channel.color : 'group-hover:scale-110 transition-transform'} />
                  {isActive && (
                    <motion.div layoutId="nav-active" className="absolute -left-0.5 w-1 h-6 bg-indigo-500 rounded-r-full" />
                  )}
                </div>
              )
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-8 items-center">
            {/* Funnel Stats */}
            <div className="flex flex-col gap-4 text-center">
                <div className="flex flex-col">
                    <span className="text-[10px] font-black text-indigo-400">
                      {conversations.filter(c => c.customer?.status === 'Hot' || c.customer?.status === 'Warm').length}
                    </span>
                    <span className="text-[8px] font-bold text-white/20 uppercase">Qual</span>
                </div>
                <div className="flex flex-col">
                    <span className="text-[10px] font-black text-emerald-400">
                      {conversations.filter(c => c.customer?.status === 'Hot').length}
                    </span>
                    <span className="text-[8px] font-bold text-white/20 uppercase">Hot</span>
                </div>
            </div>

          <div 
            onClick={() => setShowIntegrations(true)}
            role="button"
            tabIndex={0}
            className="text-white/10 hover:text-white transition-colors cursor-pointer"
            suppressHydrationWarning
          >
            <Settings size={20} />
          </div>
          <div className="fixed-avatar overflow-hidden ring-1 ring-white/10 bg-white/5">
            <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=Mainak" alt="User" className="w-full h-full object-cover" />
          </div>
        </div>
      </aside>

      {/* 2. SOPHISTICATED INBOX */}
      <section className="panel-container bg-white/[0.01]" suppressHydrationWarning={true}>
        <header className="standard-header justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-white to-white/40 bg-clip-text text-transparent">Inbox</h1>
            <div 
                onClick={() => setIsAutonomous(!isAutonomous)}
                className={`flex items-center gap-2 px-3 py-1 rounded-full border cursor-pointer transition-all ${
                isAutonomous ? 'bg-indigo-500/10 border-indigo-500/20' : 'bg-white/5 border-white/10'
            }`}>
                <div className={`w-1.5 h-1.5 rounded-full ${isAutonomous ? 'bg-indigo-500 animate-pulse' : 'bg-white/20'}`} />
                <span className={`text-[10px] font-bold uppercase tracking-widest ${isAutonomous ? 'text-indigo-400' : 'text-white/20'}`}>
                    {isAutonomous ? 'Auto: ON' : 'Manual'}
                </span>
            </div>
          </div>
          
          <div className={`flex items-center gap-2 px-3 py-1 rounded-full border transition-all ${
            isDemoMode ? 'bg-orange-500/10 border-orange-500/20' : 'bg-emerald-500/10 border-emerald-500/20'
          }`}>
            <div className={`w-1.5 h-1.5 rounded-full animate-pulse ${isDemoMode ? 'bg-orange-500' : 'bg-emerald-500'}`} />
            <span className={`text-[10px] font-bold uppercase tracking-widest ${isDemoMode ? 'text-orange-500' : 'text-emerald-500'}`}>
              {isDemoMode ? 'Demo' : 'Live'}
            </span>
          </div>
          <button
            onClick={handlePollNow}
            disabled={isPolling || isDemoMode}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 transition-all disabled:opacity-40"
            title="Manually check Gmail for new emails with TEST/OMNI/CHAT in subject"
          >
            <Mail size={11} className={`${isPolling ? 'animate-spin text-yellow-400' : 'text-white/50'}`} />
            <span className="text-[10px] font-bold uppercase tracking-widest text-white/50">
              {isPolling ? 'Checking...' : 'Check Mail'}
            </span>
          </button>
        </header>

        <AnimatePresence>
            {simulationLogs.length > 0 && (
                <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="bg-indigo-500/5 border-b border-indigo-500/10 overflow-hidden"
                    suppressHydrationWarning
                >
                    <div className="p-4 space-y-2">
                        <div className="flex justify-between items-center mb-1">
                            <span className="text-[8px] font-black text-indigo-400 uppercase tracking-widest">Orchestration Feed</span>
                            <button onClick={() => setSimulationLogs([])} className="text-[8px] text-white/20 hover:text-white uppercase font-bold text-right">Clear</button>
                        </div>
                        {simulationLogs.map(log => (
                            <div key={log.id} className="flex justify-between items-center text-[9px] font-medium">
                                <span className={log.type === 'auto' ? 'text-emerald-400' : 'text-white/40'}>
                                    {log.type === 'auto' ? '🤖' : '🛰️'} {log.message}
                                </span>
                                <span className="text-white/10">{log.time}</span>
                            </div>
                        ))}
                    </div>
                </motion.div>
            )}
        </AnimatePresence>

        <div className="p-4 bg-black/20 border-b border-white/5">
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/10 group-focus-within:text-indigo-400 transition-colors" size={14} />
            <input 
              type="text" 
              placeholder="Search conversations..." 
              className="w-full bg-white/[0.03] border border-white/5 rounded-xl py-3 pl-10 pr-4 text-xs focus:outline-none focus:border-indigo-500/30 transition-all font-medium"
            />
          </div>
        </div>

        <div className="section-scroll custom-scrollbar p-3 space-y-1.5" suppressHydrationWarning>
          {filteredConversations.length === 0 && (
            <div className="text-center py-20 opacity-20" suppressHydrationWarning>
              <MessageSquare className="mx-auto mb-4" size={48} strokeWidth={0.5} />
              <p className="text-[10px] uppercase tracking-widest font-bold">No conversations found</p>
            </div>
          )}
          {filteredConversations.map((chat) => {
            const isActive = activeChat?.id === chat.id;
            const status = chat.customer?.status || 'Warm';
            return (
              <motion.div
                key={chat.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                onClick={() => { setActiveChat(chat); fetchMessages(chat.id); }}
                role="button"
                tabIndex={0}
                className={`w-full p-4 rounded-2xl flex gap-4 transition-all text-left group relative cursor-pointer ${
                  isActive ? 'bg-white/5 border border-white/10 shadow-xl' : 'hover:bg-white/[0.02]'
                }`}
                suppressHydrationWarning
              >
                <div className="relative shrink-0">
                  <img src={chat.customer?.avatar_url || 'https://api.dicebear.com/7.x/avataaars/svg?seed=Guest'} className="fixed-avatar ring-1 ring-white/5" />
                  <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-lg bg-[#020202] border border-white/10 flex items-center justify-center p-1">
                    {chat.channel?.type === 'whatsapp' && <Phone size={10} className="text-emerald-500" />}
                    {chat.channel?.type === 'instagram' && <Instagram size={10} className="text-pink-500" />}
                    {chat.channel?.type === 'facebook' && <Facebook size={10} className="text-blue-500" />}
                    {chat.channel?.type === 'email' && <Mail size={10} className="text-indigo-500" />}
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start mb-0.5">
                    <div className="flex items-baseline gap-2 truncate">
                      <span className="font-bold text-sm text-white/90 truncate group-hover:text-white transition-colors">{chat.customer?.name}</span>
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        status === 'Hot' ? 'bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.6)]' :
                        status === 'Warm' ? 'bg-emerald-500' :
                        'bg-slate-500'
                      }`} />
                    </div>
                    <span className="text-[10px] font-bold text-white/20 whitespace-nowrap ml-2">
                       {mounted && new Date(chat.last_message_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs text-white/40 truncate group-hover:text-white/60 transition-colors font-medium mb-1.5">{chat.last_message}</p>
                  
                  {/* Intent Tags in Inbox */}
                  <div className="flex flex-wrap gap-1">
                    {(chat.customer?.intent_tags || []).slice(0, 2).map(tag => (
                      <span key={tag} className="px-1.5 py-0.5 rounded bg-white/5 text-[8px] font-black uppercase text-white/20 tracking-wider">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* 3. CINEMATIC CHAT PANEL */}
      <section className="panel-container !border-none bg-[#050505] relative" suppressHydrationWarning>
        {activeChat ? (
          <>
            <header className="standard-header justify-between backdrop-blur-xl">
              <div className="flex items-center gap-4">
                <div className="fixed-avatar ring-1 ring-white/10" suppressHydrationWarning>
                  <img src={activeChat.customer?.avatar_url || 'https://api.dicebear.com/7.x/avataaars/svg?seed=Guest'} alt={activeChat.customer?.name} className="w-full h-full object-cover" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white/90 tracking-tight">{activeChat.customer?.name}</h2>
                  <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <p className="text-[10px] text-white/30 font-bold uppercase tracking-widest leading-none">via {activeChat.channel?.type}</p>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button className="fixed-icon-btn bg-white/5 border border-white/5 text-white/30 hover:text-white hover:bg-white/10 transition-all"><Phone size={18} /></button>
                <button className="fixed-icon-btn bg-white/5 border border-white/5 text-white/30 hover:text-white hover:bg-white/10 transition-all"><MoreVertical size={18} /></button>
              </div>
            </header>

            <div className="chat-bubbles-container custom-scrollbar bg-[radial-gradient(circle_at_50%_0%,_rgba(99,102,241,0.05)_0%,_transparent_50%)]">
              <AnimatePresence>
                {messages.map((msg, idx) => {
                  const isAgent = msg.sender_type === 'agent';
                  return (
                    <motion.div 
                      key={msg.id}
                      initial={{ opacity: 0, y: 10, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      className={`flex flex-col ${isAgent ? 'items-end' : 'items-start'}`}
                      suppressHydrationWarning
                    >
                      <div className={`message-bubble shadow-2xl ${
                        isAgent ? 'message-agent' : 'message-customer'
                      }`}>
                        {msg.metadata?.subject && (
                          <div className="mb-2 pb-2 border-b border-white/5 font-bold text-[11px] text-indigo-400 uppercase tracking-widest">
                            Subject: {msg.metadata.subject}
                          </div>
                        )}
                        <div className="whitespace-pre-wrap leading-relaxed">
                          {msg.content}
                        </div>
                      </div>
                      <div className={`mt-2 flex items-center gap-2 px-1 text-[9px] font-bold text-white/10 uppercase tracking-widest ${isAgent ? 'flex-row' : 'flex-row-reverse'}`}>
                        {mounted && new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        {isAgent && <CheckCheck size={12} className="text-indigo-400" />}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>

            <div className="p-8 pt-0" suppressHydrationWarning={true}>
              <div className="bg-[#111111]/80 backdrop-blur-md p-2 rounded-[28px] border border-white/5 flex items-center gap-2 focus-within:ring-2 ring-indigo-500/20 transition-all">
                <div className="flex items-center px-4 gap-4 flex-1">
                  <button className="text-white/20 hover:text-white transition-colors"><Paperclip size={20} /></button>
                  <input 
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                    placeholder="Type a thoughtful reply..."
                    className="flex-1 bg-transparent border-none focus:ring-0 text-[14px] py-4 text-white/90 placeholder:text-white/10 font-medium"
                  />
                  <button className="text-white/20 hover:text-white transition-colors"><Smile size={20} /></button>
                </div>
                <button 
                  onClick={() => handleSendMessage()} 
                  className="fixed-icon-btn bg-indigo-500 rounded-[20px] text-white shadow-lg active:scale-95 transition-transform"
                >
                  <Send size={20} fill="currentColor" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-white/5 gap-8">
            <motion.div animate={{ rotate: [0, 10, -10, 0] }} transition={{ repeat: Infinity, duration: 4 }}>
              <MessageSquare size={128} strokeWidth={0.5} />
            </motion.div>
            <div className="text-center">
              <p className="text-[10px] font-bold uppercase tracking-[0.5em] text-white/10">OmniChat Unified Inbox</p>
            </div>
          </div>
        )}
      </section>

      {/* 4. PREMIUM AI INSIGHTS */}
      <aside className="panel-container !border-none bg-[#050505]" suppressHydrationWarning>
        <header className="standard-header gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
            <Sparkles className="text-indigo-400" size={16} />
          </div>
          <h3 className="font-bold text-lg text-white/90 tracking-tight">AI Co-pilot</h3>
        </header>

        <div className="section-scroll custom-scrollbar p-6 space-y-8">
          <AnimatePresence mode="wait">
            {aiAnalysis ? (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }} 
                animate={{ opacity: 1, scale: 1 }} 
                className="space-y-8"
                suppressHydrationWarning
              >
                {/* 1. LEAD QUALIFICATION CARD */}
                <div className="bg-white/[0.02] border border-white/5 p-6 rounded-[32px] relative overflow-hidden">
                  <h4 className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <Sparkles size={12} /> Lead Intelligence
                  </h4>
                  <div className="flex items-center justify-between mb-6">
                    <div className="group cursor-pointer">
                      <p className="text-[10px] text-white/20 uppercase font-black mb-1 group-hover:text-indigo-400 transition-colors">Lead Status</p>
                      <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${
                        aiAnalysis.status === 'Hot' ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30' :
                        aiAnalysis.status === 'Warm' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                        'bg-slate-500/20 text-slate-400 border border-slate-500/30'
                      }`}>
                        {aiAnalysis.status || 'Warm'}
                      </span>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-white/20 uppercase font-black mb-1">Lead Score</p>
                      <span className="text-lg font-black text-white/90">{aiAnalysis.score || 85}%</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 mb-6">
                    {(aiAnalysis.tags || []).map(tag => (
                      <span key={tag} className="px-2 py-1 rounded-md bg-white/5 border border-white/5 text-[9px] font-bold text-white/40 uppercase">
                        #{tag}
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    <button className="w-full bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest text-indigo-400 transition-all flex items-center justify-center gap-2">
                      <Settings size={12} /> Personalize Flow
                    </button>
                    <button 
                      onClick={() => alert('Lead Pushed to CRM Successfully!')}
                      className="w-full bg-white/5 hover:bg-white/10 border border-white/10 py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all text-white/60"
                    >
                      Push to CRM
                    </button>
                  </div>
                </div>

                {/* 2. REPLY GENIUS */}
                <div className="bg-white/[0.02] border border-white/5 p-8 rounded-[32px] relative overflow-hidden group" suppressHydrationWarning>
                  <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 blur-[40px] rounded-full" />
                  <h4 className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-4">Reply Genius</h4>
                  <p className="text-[15px] text-white/80 font-medium italic leading-relaxed mb-8">"{aiAnalysis?.suggestion || 'Analyzing best response...'}"</p>
                  <div className="flex flex-col gap-3">
                    <button 
                      onClick={() => handleSendMessage(aiAnalysis?.suggestion)} 
                      className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 py-4 rounded-2xl text-[10px] font-bold uppercase tracking-widest shadow-xl shadow-indigo-500/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
                    >
                      Instant Send
                    </button>
                    <button 
                      onClick={() => setMessage(aiAnalysis.suggestion)} 
                      className="w-full bg-white/5 hover:bg-white/10 border border-white/10 py-4 rounded-2xl text-[10px] font-bold uppercase tracking-widest transition-all"
                    >
                      Use as Draft
                    </button>
                  </div>
                </div>

                <div className="space-y-6">
                  <h4 className="text-[10px] font-bold text-white/20 uppercase tracking-[0.3em] px-1">Deep Intelligence</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white/[0.02] border border-white/5 p-5 rounded-[24px] text-center">
                      <span className="text-[9px] font-bold text-white/20 uppercase block mb-1">Sentiment</span>
                      <span className={`text-[10px] font-bold uppercase ${aiAnalysis.sentiment === 'Positive' ? 'text-emerald-500' : 'text-orange-500'}`}>
                        {aiAnalysis.sentiment}
                      </span>
                    </div>
                    <div className="bg-white/[0.02] border border-white/5 p-5 rounded-[24px] text-center">
                      <span className="text-[9px] font-bold text-white/20 uppercase block mb-1">Intent</span>
                      <span className="text-[10px] font-bold uppercase text-indigo-400 truncate block">
                        {aiAnalysis.intent}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : (
              <div 
                className="h-64 flex flex-col items-center justify-center gap-6 bg-white/[0.01] rounded-[40px] border border-dashed border-white/10"
                suppressHydrationWarning
              >
                <div className="relative">
                  <motion.div 
                    animate={{ rotate: 360 }} 
                    transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
                    className="w-10 h-10 rounded-full border-t-2 border-indigo-500 ring-2 ring-indigo-500/20"
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Sparkles className="text-indigo-500/50" size={12} />
                  </div>
                </div>
                <p className="text-[9px] font-bold tracking-[0.4em] text-white/20 uppercase">Processing Insight</p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </aside>

      {/* INTEGRATIONS MODAL */}
      <AnimatePresence>
        {showIntegrations && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/80 backdrop-blur-xl"
            onClick={() => setShowIntegrations(false)}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="w-full max-w-4xl bg-[#0a0a0c] border border-white/10 rounded-[40px] overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-10 border-b border-white/5 flex justify-between items-center bg-gradient-to-r from-indigo-500/10 to-transparent">
                <div>
                  <h2 className="text-3xl font-black tracking-tight mb-2">Integrations</h2>
                  <p className="text-white/40 text-sm font-medium">Connect your sales channels and automate your workflow.</p>
                </div>
                <button 
                  onClick={() => setShowIntegrations(false)}
                  className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all font-bold text-white/40"
                >
                  ✕
                </button>
              </div>

              <div className="p-10 grid grid-cols-2 gap-8 custom-scrollbar max-h-[70vh] overflow-y-auto">
                <ChannelCard 
                  name="WhatsApp Business" 
                  icon={<Phone size={24} className="text-emerald-400" />}
                  status="Not Connected"
                  description="Engage customers on the world's most popular messaging app."
                  details={[
                    { label: 'Webhook URL', value: 'https://clean-dancers-say.loca.lt/api/webhooks/meta' },
                    { label: 'Verify Token', value: 'omnichat_verify_token_123' }
                  ]}
                />
                <ChannelCard 
                  name="Meta Messenger" 
                  icon={<Facebook size={24} className="text-blue-400" />}
                  status="Connected"
                  description="Directly sync conversations from your Facebook Business page."
                  details={[
                    { label: 'Webhook URL', value: 'https://clean-dancers-say.loca.lt/api/webhooks/meta' },
                    { label: 'Verify Token', value: 'omnichat_verify_token_123' }
                  ]}
                />
                <ChannelCard 
                  name="Instagram Direct" 
                  icon={<Instagram size={24} className="text-pink-400" />}
                  status="Not Connected"
                  description="Scale your sales through Instagram Direct Messages and Reels."
                  details={[
                    { label: 'Webhook URL', value: 'https://clean-dancers-say.loca.lt/api/webhooks/meta' },
                    { label: 'Verify Token', value: 'omnichat_verify_token_123' }
                  ]}
                />
                <ChannelCard 
                  name="Email Inbound" 
                  icon={<Mail size={24} className="text-indigo-400" />}
                  status="Connected"
                  description="Unified inbound email handling for high-touch sales workflows."
                  details={[
                    { label: 'Webhook URL', value: 'https://clean-dancers-say.loca.lt/api/webhooks/email' }
                  ]}
                />
              </div>

              <div className="p-8 bg-indigo-500/5 text-center border-t border-white/5 space-y-4">
                <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-[0.2em] max-w-2xl mx-auto leading-relaxed">
                  Important: For production, replace <code className="text-white bg-white/10 px-1 rounded">[your-public-domain]</code> with your actual URL. For local testing, use a tool like <span className="underline cursor-help" title="Expose local ports to the internet">ngrok</span>.
                </p>
                <p className="text-[10px] font-bold text-white/20 uppercase tracking-[0.3em]">
                  The Verify Token is real and matches your <code className="text-white/40">.env.local</code> configuration.
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

function ChannelCard({ name, icon, status, description, details }) {
  return (
    <div className="bg-white/[0.02] border border-white/5 rounded-[32px] p-8 hover:bg-white/[0.04] transition-all group relative overflow-hidden" suppressHydrationWarning>
      <div className="flex justify-between items-start mb-6" suppressHydrationWarning>
        <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center border border-white/10 group-hover:scale-110 transition-transform" suppressHydrationWarning>
          {icon}
        </div>
        <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${
          status === 'Connected' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-white/5 text-white/20 border border-white/10'
        }`} suppressHydrationWarning>
          {status}
        </span>
      </div>
      
      <h3 className="text-xl font-bold mb-3" suppressHydrationWarning>{name}</h3>
      <p className="text-xs text-white/40 leading-relaxed font-medium mb-8" suppressHydrationWarning>
        {description}
      </p>

      <div className="space-y-4 mb-8" suppressHydrationWarning>
        {details.map((d, i) => (
          <div key={i} className="bg-black/40 rounded-xl p-4 border border-white/5" suppressHydrationWarning>
            <p className="text-[8px] font-black text-white/20 uppercase tracking-widest mb-2" suppressHydrationWarning>{d.label}</p>
            <div className="flex justify-between items-center gap-4" suppressHydrationWarning>
              <code className="text-[10px] text-indigo-400 font-mono truncate" suppressHydrationWarning>{d.value}</code>
              <button 
                onClick={() => navigator.clipboard.writeText(d.value)}
                className="text-[8px] font-bold text-white/40 hover:text-white uppercase tracking-tighter shrink-0"
              >
                Copy
              </button>
            </div>
          </div>
        ))}
      </div>

      <button className={`w-full py-4 rounded-2xl text-[10px] font-bold uppercase tracking-widest transition-all ${
        status === 'Connected' ? 'bg-white/5 text-white/40 border border-white/10 hover:bg-white/10' : 'bg-indigo-500 text-white shadow-xl shadow-indigo-500/20 hover:scale-[1.02] active:scale-[0.98]'
      }`}>
        {status === 'Connected' ? 'Manage Connection' : 'Connect Account'}
      </button>
    </div>
  );
}
