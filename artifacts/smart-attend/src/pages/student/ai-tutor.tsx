import { useState, useRef, useEffect } from "react";
import { Send, Bot, User, Loader2, BookOpen, AlertTriangle } from "lucide-react";
import { useStudyCompanionChat } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/auth";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface MissedClass {
  className: string;
  date: string;
}

export default function StudentAITutor() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [totalTokens, setTotalTokens] = useState(0);
  const [missedClasses, setMissedClasses] = useState<MissedClass[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const chat = useStudyCompanionChat();
  const { toast } = useToast();

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || !user) return;
    const userMessage = input.trim();
    setInput("");

    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);

    try {
      const res = await chat.mutateAsync({
        data: {
          studentId: user.id,
          message: userMessage,
          conversationHistory: messages.map((m) => `${m.role}: ${m.content}`).join("\n"),
        },
      });
      const r = res as { reply: string; missedClasses: MissedClass[]; tokensUsed: number };
      setMessages((prev) => [...prev, { role: "assistant", content: r.reply }]);
      setTotalTokens((t) => t + r.tokensUsed);
      if (r.missedClasses?.length > 0) setMissedClasses(r.missedClasses);
    } catch {
      setMessages((prev) => prev.slice(0, -1));
      setInput(userMessage);
      toast({ title: "Failed to get response", variant: "destructive" });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const SUGGESTED_PROMPTS = [
    "What did I miss in my last absent class?",
    "Can you summarize the key topics I should catch up on?",
    "How can I improve my understanding of recent lecture topics?",
    "What assignments should I prioritize?",
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-14rem)] max-h-[700px]">
      <div className="mb-4">
        <h1 className="text-xl font-bold text-foreground">AI Study Companion</h1>
        <p className="text-sm text-muted-foreground">Personalized help based on your attendance and class history</p>
      </div>

      {/* Missed classes context */}
      {missedClasses.length > 0 && (
        <div className="mb-4 bg-amber-50 border border-amber-200 dark:bg-amber-950/20 dark:border-amber-800/50 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">Missed Classes Context</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {missedClasses.map((mc, i) => (
              <span key={i} className="text-xs px-2 py-1 bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 rounded-md">
                {mc.className} · {mc.date}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Chat area */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto space-y-4 bg-card border border-card-border rounded-xl p-4 mb-4"
        data-testid="chat-area"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center space-y-4 py-8">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
              <Bot className="w-8 h-8 text-primary" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-sm font-semibold text-foreground">Your AI Study Companion</h3>
              <p className="text-xs text-muted-foreground">I know which classes you've missed and can help you catch up.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => { setInput(prompt); }}
                  className="flex items-start gap-2 px-3 py-2.5 bg-muted/50 hover:bg-muted border border-border rounded-lg text-left text-xs text-foreground transition-colors"
                  data-testid={`prompt-${prompt.slice(0, 20)}`}
                >
                  <BookOpen className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, i) => (
            <div
              key={i}
              className={cn("flex gap-3", msg.role === "user" ? "justify-end" : "justify-start")}
              data-testid={`message-${i}`}
            >
              {msg.role === "assistant" && (
                <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4 text-primary" />
                </div>
              )}
              <div
                className={cn(
                  "max-w-[75%] px-4 py-2.5 rounded-2xl text-sm",
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground rounded-tr-sm"
                    : "bg-muted text-foreground rounded-tl-sm"
                )}
              >
                {msg.content}
              </div>
              {msg.role === "user" && (
                <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4 text-muted-foreground" />
                </div>
              )}
            </div>
          ))
        )}
        {chat.isPending && (
          <div className="flex gap-3 justify-start" data-testid="typing-indicator">
            <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
              <Bot className="w-4 h-4 text-primary" />
            </div>
            <div className="px-4 py-3 bg-muted rounded-2xl rounded-tl-sm">
              <div className="flex gap-1 items-center">
                <div className="w-1.5 h-1.5 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <div className="w-1.5 h-1.5 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <div className="w-1.5 h-1.5 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input area */}
      <div className="space-y-2">
        {totalTokens > 0 && (
          <p className="text-xs text-muted-foreground text-right">{totalTokens.toLocaleString()} tokens used this session</p>
        )}
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about missed classes, topics, or assignments..."
            rows={2}
            className="flex-1 px-4 py-2.5 text-sm rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            data-testid="input-message"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || chat.isPending}
            className="px-4 py-2.5 bg-primary text-primary-foreground rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 shrink-0"
            data-testid="button-send"
          >
            {chat.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </button>
        </div>
        <p className="text-xs text-muted-foreground">Press Enter to send, Shift+Enter for new line</p>
      </div>
    </div>
  );
}
