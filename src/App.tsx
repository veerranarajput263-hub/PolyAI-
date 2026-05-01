import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Send, Terminal, Cpu, Database, BarChart, Sparkles, User, Bot, History, Lightbulb, Video, Info } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { chatWithAI, ChatMessage, generateVideo } from "./services/ai";
import { cn } from "./lib/utils";

declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: ChatMessage = { role: "user", content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    const fullHistory = [...messages, userMessage];
    const aiResponse = await chatWithAI(fullHistory);

    const modelMessage: ChatMessage = {
      role: "model",
      content: aiResponse.content,
      sentiment: aiResponse.sentiment,
      recommendations: aiResponse.recommendations,
      imageUrl: aiResponse.imageUrl,
      videoStatus: aiResponse.videoPrompt ? "pending" : undefined
    };

    setMessages(prev => [...prev, modelMessage]);
    setIsLoading(false);

    // Background Video generation if requested
    if (aiResponse.videoPrompt) {
      handleVideoGeneration(aiResponse.videoPrompt, messages.length + 1);
    }
  };

  const handleVideoGeneration = async (prompt: string, messageIndex: number) => {
    try {
      const hasKey = await window.aistudio.hasSelectedApiKey();
      if (!hasKey) {
        await window.aistudio.openSelectKey();
      }

      // Even if they cancel, we try (API will fail gracefully if no key injected in env)
      const videoResult = await generateVideo(prompt, (process.env as any).API_KEY || (process.env as any).GEMINI_API_KEY);
      
      setMessages(prev => {
        const newMessages = [...prev];
        if (newMessages[messageIndex]) {
          newMessages[messageIndex] = {
            ...newMessages[messageIndex],
            videoUrl: videoResult || undefined,
            videoStatus: videoResult ? "done" : "error"
          };
        }
        return newMessages;
      });
    } catch (error) {
      console.error("Video Generation Task Failed:", error);
      setMessages(prev => {
        const newMessages = [...prev];
        if (newMessages[messageIndex]) {
          newMessages[messageIndex] = { ...newMessages[messageIndex], videoStatus: "error" };
        }
        return newMessages;
      });
    }
  };

  const currentSentiment = messages.filter(m => m.role === "model").slice(-1)[0]?.sentiment || "Stable";
  const allRecommendations = Array.from(new Set(messages.flatMap(m => m.recommendations || []))).slice(-5);

  return (
    <div className="flex h-screen w-full bg-[#f9fafb] text-gray-900 overflow-hidden tech-grid relative">
      {/* Background Decor */}
      <div className="absolute top-0 right-0 p-8 opacity-5 flex flex-col items-end pointer-events-none">
        <Cpu size={120} className="text-gray-400" />
        <div className="font-mono text-xs mt-4 text-gray-400">CORE_STABILITY: 99.8%</div>
        <div className="font-mono text-xs mt-1 text-gray-400">SENTIMENT_PARSER: ACTIVE</div>
      </div>

      {/* Sidebar - Recommendations & Engine Status */}
      <aside className="w-80 border-r border-gray-200 p-6 flex flex-col gap-8 bg-white/95 backdrop-blur-md z-10 hidden xl:flex">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-[#00C896]/10 rounded-lg text-[#00C896]">
            <Terminal size={24} />
          </div>
          <div>
            <h1 className="font-bold tracking-tight text-lg text-gray-800">POLYGLOT</h1>
            <p className="text-[10px] text-gray-400 font-mono tracking-widest uppercase">Sentinel v2.0.0</p>
          </div>
        </div>

        <section>
          <div className="flex items-center gap-2 mb-4 text-[#00C896]">
            <BarChart size={16} />
            <h2 className="text-xs font-mono uppercase tracking-widest">Sentiment Analytics</h2>
          </div>
          <div className="bg-gray-50 border border-gray-200 p-4 rounded-xl shadow-sm">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm text-gray-500">Current Aura</span>
              <span className={cn(
                "text-sm font-bold px-2 py-0.5 rounded",
                currentSentiment === "Positive" ? "bg-green-100 text-green-700" :
                currentSentiment === "Negative" ? "bg-red-100 text-red-700" :
                "bg-blue-100 text-blue-700"
              )}>{currentSentiment}</span>
            </div>
            <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
              <motion.div 
                className="h-full bg-[#00C896]"
                initial={{ width: "50%" }}
                animate={{ width: currentSentiment === "Positive" ? "85%" : currentSentiment === "Negative" ? "30%" : "60%" }}
              />
            </div>
          </div>
        </section>

        <section className="flex-1 overflow-hidden flex flex-col">
          <div className="flex items-center gap-2 mb-4 text-[#00C896]">
            <Lightbulb size={16} />
            <h2 className="text-xs font-mono uppercase tracking-widest">Neural Insights</h2>
          </div>
          <div className="flex flex-col gap-3 overflow-y-auto pr-2 custom-scrollbar">
            {allRecommendations.length > 0 ? (
              allRecommendations.map((rec, i) => (
                <motion.div 
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="p-3 bg-white border border-gray-100 rounded-lg text-sm text-gray-600 shadow-sm hover:border-[#00C896]/30 transition-shadow"
                >
                  {rec}
                </motion.div>
              ))
            ) : (
              <p className="text-xs text-gray-400 italic">No recommendations yet. Start a conversation to trigger engine protocols.</p>
            )}
          </div>
        </section>

        <section className="mt-auto pt-6 border-t border-gray-100 flex flex-col gap-4">
          <div className="flex items-center justify-between text-[10px] text-gray-400 font-mono">
            <span>ENGINE STATUS</span>
            <span className="text-[#00C896]">OPTIMIZED</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {['PYTHON', 'R', 'C++', 'JS'].map(lang => (
              <div key={lang} className="text-[9px] border border-gray-200 py-1 text-center rounded text-gray-500 font-mono hover:text-[#00C896] hover:border-[#00C896] cursor-help bg-white">
                {lang}
              </div>
            ))}
          </div>
        </section>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col relative h-full bg-white">
        {/* Top Header */}
        <header className="h-16 border-b border-gray-100 flex items-center justify-between px-6 bg-white/95 backdrop-blur-md absolute top-0 w-full z-20">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[#00C896] animate-pulse shadow-[0_0_8px_#00C896]" />
            <span className="text-xs font-mono text-gray-400">STATUS: INTERFACE_READY</span>
          </div>
          <div className="flex items-center gap-4">
            <button className="text-gray-400 hover:text-gray-800 transition-colors">
              <History size={18} />
            </button>
            <button className="text-gray-400 hover:text-gray-800 transition-colors">
              <Sparkles size={18} />
            </button>
          </div>
        </header>

        {/* Messages */}
        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-6 pt-24 pb-32 space-y-10 custom-scrollbar bg-[#fcfcfc]"
        >
          <AnimatePresence initial={false}>
            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center p-10 opacity-60">
                <div className="mb-6 p-4 bg-gray-50 rounded-full border border-[#00C896]/20 text-[#00C896] shadow-sm">
                  <Database size={40} />
                </div>
                <h3 className="text-xl font-bold mb-2 text-gray-800">Visual Engine Ready</h3>
                <p className="max-w-md text-sm text-gray-500">
                  Ask me to descriptive or creative tasks. I can now generate imagery based on our conversation context.
                </p>
              </div>
            )}
            {messages.map((msg, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "flex gap-4 max-w-4xl mx-auto items-start",
                  msg.role === "user" ? "flex-row-reverse" : "flex-row"
                )}
              >
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border shadow-sm",
                  msg.role === "user" ? "bg-gray-800 border-gray-700 text-white" : "bg-white border-gray-200 text-[#00C896]"
                )}>
                  {msg.role === "user" ? <User size={20} /> : <Bot size={20} />}
                </div>
                <div className={cn(
                  "flex flex-col gap-2 max-w-[80%]",
                  msg.role === "user" ? "items-end" : "items-start"
                )}>
                  <div className={cn(
                    "p-4 rounded-2xl text-sm leading-relaxed shadow-sm",
                    msg.role === "user" 
                      ? "bg-gray-100 text-gray-800 rounded-tr-none" 
                      : "bg-white border border-gray-100 text-gray-700 rounded-tl-none"
                  )}>
                    <div className="markdown-body">
                      <ReactMarkdown>
                        {msg.content}
                      </ReactMarkdown>
                    </div>

                    {msg.imageUrl && (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="mt-4 rounded-lg overflow-hidden border border-gray-200 shadow-lg"
                      >
                        <img 
                          src={msg.imageUrl} 
                          alt="Generated conceptual mapping" 
                          className="w-full h-auto object-cover max-h-[400px]"
                          referrerPolicy="no-referrer"
                        />
                      </motion.div>
                    )}

                    {msg.videoStatus === "pending" && (
                      <div className="mt-4 p-4 bg-gray-50 border border-gray-100 rounded-xl flex items-center gap-3">
                        <motion.div 
                          animate={{ rotate: 360 }}
                          transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
                        >
                          <Video size={16} className="text-[#00C896]" />
                        </motion.div>
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-gray-700">Synthesizing Neural Video...</span>
                          <span className="text-[10px] text-gray-400">This protocol may take 1-3 minutes.</span>
                        </div>
                      </div>
                    )}

                    {msg.videoUrl && (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="mt-4 rounded-lg overflow-hidden border border-gray-200 shadow-xl"
                      >
                        <video 
                          src={msg.videoUrl} 
                          controls 
                          className="w-full h-auto aspect-video bg-black"
                        />
                      </motion.div>
                    )}

                    {msg.videoStatus === "error" && (
                      <div className="mt-4 p-3 bg-red-50 border border-red-100 rounded-lg flex items-center gap-2 text-red-600">
                        <Info size={14} />
                        <span className="text-xs">Video synthesis sequence failed. Check API configuration.</span>
                      </div>
                    )}
                  </div>
                  {msg.sentiment && (
                    <div className="flex gap-2 items-center px-1">
                      <span className="text-[10px] font-mono text-gray-400 uppercase">Vector: {msg.sentiment}</span>
                      {(msg.imageUrl || msg.videoUrl) && (
                        <div className="flex items-center gap-1 text-[#00C896]">
                          <Sparkles size={10} />
                          <span className="text-[10px] font-mono uppercase">
                            {msg.videoUrl ? "Video Synthesized" : "Image Generated"}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
            {isLoading && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex gap-4 max-w-4xl mx-auto"
              >
                <div className="w-10 h-10 rounded-xl bg-white border border-gray-200 text-[#00C896] flex items-center justify-center animate-pulse">
                  <Bot size={20} />
                </div>
                <div className="bg-white border border-gray-100 p-4 rounded-2xl flex items-center gap-2 shadow-sm">
                  <div className="w-1.5 h-1.5 bg-[#00C896] rounded-full animate-bounce [animation-delay:-0.3s]" />
                  <div className="w-1.5 h-1.5 bg-[#00C896] rounded-full animate-bounce [animation-delay:-0.15s]" />
                  <div className="w-1.5 h-1.5 bg-[#00C896] rounded-full animate-bounce" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Input Form */}
        <div className="absolute bottom-0 w-full p-6 bg-gradient-to-t from-white via-white to-transparent z-20">
          <form 
            onSubmit={handleSubmit}
            className="max-w-4xl mx-auto relative group"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type or request media (e.g. 'Generate a video of a futuristic city')..."
              className="w-full bg-[#f3f4f6] border border-gray-200 rounded-2xl py-4 pl-6 pr-16 focus:outline-none focus:border-[#00C896] focus:ring-4 focus:ring-[#00C896]/10 transition-all text-sm placeholder:text-gray-400"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="absolute right-3 top-3 bottom-3 px-4 bg-[#00C896] text-white rounded-xl hover:bg-[#00b085] disabled:opacity-30 disabled:cursor-not-allowed shadow-lg shadow-[#00C896]/20 transition-all flex items-center justify-center"
            >
              <Send size={18} />
            </button>
            <div className="absolute -bottom-6 left-2 flex gap-4 text-[9px] font-mono text-gray-400">
              <div className="flex items-center gap-1 group-focus-within:text-[#00C896] transition-colors">
                <div className="w-1 h-3 bg-current" />
                STACK: ONLINE
              </div>
              <div>PROTOCOLS: ENFORCED</div>
              <div className="text-gray-300">|</div>
              <div>VISUAL_MODULE: ENABLED</div>
            </div>
          </form>
        </div>
      </main>

      {/* Global CSS */}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e5e7eb;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #d1d5db;
        }
        .markdown-body p {
          margin-bottom: 0.5rem;
        }
        .markdown-body p:last-child {
          margin-bottom: 0;
        }
        .markdown-body ul {
          list-style-type: disc;
          padding-left: 1.25rem;
          margin-bottom: 0.5rem;
        }
        .tech-grid {
          background-image: 
            linear-gradient(#f0f0f0 1px, transparent 1px),
            linear-gradient(90deg, #f0f0f0 1px, transparent 1px);
        }
      `}</style>
    </div>
  );
}
