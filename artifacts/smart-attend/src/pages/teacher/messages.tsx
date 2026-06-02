import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/apiFetch";
import { MessageSquare, Send, Loader2, Plus, Inbox, SendHorizonal, ChevronDown, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface Message { id: number; fromUserId: number; toUserId: number; subject: string; body: string; read: boolean; createdAt: string; fromName?: string; toName?: string }
interface Contact { id: number; name: string; role: string; email?: string; studentId?: string }

export default function TeacherMessages() {
  const [tab, setTab] = useState<"inbox" | "sent">("inbox");
  const [compose, setCompose] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [form, setForm] = useState({ toUserId: "", subject: "", body: "" });
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: inbox = [] } = useQuery<Message[]>({ queryKey: ["messages-inbox"], queryFn: () => apiFetch("/messages/inbox") });
  const { data: sent = [] } = useQuery<Message[]>({ queryKey: ["messages-sent"], queryFn: () => apiFetch("/messages/sent") });
  const { data: contacts = [] } = useQuery<Contact[]>({ queryKey: ["message-contacts"], queryFn: () => apiFetch("/messages/contacts") });

  const markRead = useMutation({
    mutationFn: (id: number) => apiFetch(`/messages/${id}/read`, { method: "PATCH" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["messages-inbox"] }),
  });

  const sendMsg = useMutation({
    mutationFn: (data: { toUserId: number; subject: string; body: string }) =>
      apiFetch("/messages", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["messages-sent"] });
      setCompose(false);
      setForm({ toUserId: "", subject: "", body: "" });
      toast({ title: "Message sent" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const messages = tab === "inbox" ? inbox : sent;
  const unread = inbox.filter((m) => !m.read).length;

  const handleExpand = (msg: Message) => {
    setExpanded(expanded === msg.id ? null : msg.id);
    if (!msg.read && tab === "inbox") markRead.mutate(msg.id);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.toUserId) { toast({ title: "Select a recipient", variant: "destructive" }); return; }
    sendMsg.mutate({ toUserId: Number(form.toUserId), subject: form.subject, body: form.body });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2"><MessageSquare className="w-5 h-5 text-primary" /> Messages</h1>
          {unread > 0 && <p className="text-sm text-amber-500 font-medium">{unread} unread</p>}
        </div>
        <button onClick={() => setCompose(true)} className="flex items-center gap-2 px-3 py-2 bg-primary text-primary-foreground text-sm rounded-lg font-medium hover:opacity-90 transition-opacity">
          <Plus className="w-4 h-4" /> Compose
        </button>
      </div>

      <div className="flex gap-1 border-b border-border">
        {(["inbox", "sent"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={cn("px-4 py-2 text-sm font-medium border-b-2 transition-colors capitalize", tab === t ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {t === "inbox" ? `Inbox${unread ? ` (${unread})` : ""}` : "Sent"}
          </button>
        ))}
      </div>

      {messages.length === 0 ? (
        <div className="py-16 text-center text-muted-foreground text-sm">No messages</div>
      ) : (
        <div className="space-y-2">
          {messages.map((msg) => (
            <div key={msg.id} className={cn("bg-card border border-card-border rounded-xl overflow-hidden", !msg.read && tab === "inbox" && "border-primary/40 bg-primary/5")}>
              <button className="w-full text-left px-4 py-3 flex items-start gap-3" onClick={() => handleExpand(msg)}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    {!msg.read && tab === "inbox" && <span className="w-2 h-2 rounded-full bg-primary shrink-0" />}
                    <p className={cn("text-sm font-medium truncate", !msg.read && tab === "inbox" ? "text-foreground" : "text-foreground/80")}>{msg.subject}</p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {tab === "inbox" ? `From: ${msg.fromName}` : `To: ${msg.toName}`} · {new Date(msg.createdAt).toLocaleDateString()}
                  </p>
                </div>
                {expanded === msg.id ? <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" /> : <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />}
              </button>
              {expanded === msg.id && (
                <div className="px-4 pb-4 border-t border-card-border bg-muted/20">
                  <p className="text-sm text-foreground whitespace-pre-wrap pt-3">{msg.body}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {compose && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-card-border rounded-xl p-6 w-full max-w-lg shadow-2xl">
            <h3 className="text-base font-semibold mb-4 flex items-center gap-2"><SendHorizonal className="w-4 h-4 text-primary" /> New Message</h3>
            <form onSubmit={handleSend} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">To</label>
                <select value={form.toUserId} onChange={(e) => setForm({ ...form, toUserId: e.target.value })} required
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
                  <option value="">Select recipient…</option>
                  {contacts.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.role})</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Subject</label>
                <input type="text" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="Message subject…"
                  className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Message</label>
                <textarea rows={5} required value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })}
                  placeholder="Write your message…" className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
              </div>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setCompose(false)} className="flex-1 py-2 text-sm rounded-md border border-border hover:bg-muted transition-colors">Cancel</button>
                <button type="submit" disabled={sendMsg.isPending} className="flex-1 py-2 text-sm rounded-md bg-primary text-primary-foreground font-medium hover:opacity-90 flex items-center justify-center gap-2">
                  {sendMsg.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Send className="w-4 h-4" /> Send</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
