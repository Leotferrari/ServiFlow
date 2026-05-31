import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import UserAvatar from "@/components/UserAvatar";
import { MessageCircle, Send, X, ImagePlus, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Message {
  id: string;
  booking_id: string;
  sender_id: string;
  content: string;
  image_url: string | null;
  created_at: string;
}

interface BookingChatProps {
  bookingId: string;
  otherName: string;
  otherAvatarUrl?: string | null;
  myAvatarUrl?: string | null;
  myName?: string;
}

const BookingChat = ({ bookingId, otherName, otherAvatarUrl, myAvatarUrl, myName }: BookingChatProps) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [unread, setUnread] = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchMessages = async () => {
    const { data } = await supabase
      .from("booking_messages")
      .select("*")
      .eq("booking_id", bookingId)
      .order("created_at", { ascending: true });
    setMessages((data as Message[]) ?? []);
  };

  useEffect(() => {
    fetchMessages();

    const channel = supabase
      .channel(`chat-${bookingId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "booking_messages", filter: `booking_id=eq.${bookingId}` },
        (payload) => {
          const newMsg = payload.new as Message;
          setMessages((prev) => [...prev, newMsg]);
          if (!open && newMsg.sender_id !== user?.id) {
            setUnread((prev) => prev + 1);
          }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [bookingId, user?.id, open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  useEffect(() => {
    if (open) {
      setUnread(0);
      wasOpen.current = true;
    }
  }, [open]);

  const sendMessage = async (imageUrl?: string) => {
    if ((!text.trim() && !imageUrl) || !user) return;
    setSending(true);
    await supabase.from("booking_messages").insert({
      booking_id: bookingId,
      sender_id: user.id,
      content: text.trim() || (imageUrl ? "📷 Foto" : ""),
      image_url: imageUrl || null,
    } as any);
    setText("");
    setSending(false);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (!file.type.startsWith("image/")) {
      return;
    }

    setUploading(true);
    const ext = file.name.split(".").pop();
    const path = `${user.id}/${Date.now()}.${ext}`;

    const { error } = await supabase.storage.from("chat-media").upload(path, file);

    if (error) {
      setUploading(false);
      return;
    }

    const { data: urlData } = supabase.storage.from("chat-media").getPublicUrl(path);
    await sendMessage(urlData.publicUrl);
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const quickReplies = ["Estou chegando!", "Ok, entendido", "A campainha não funciona", "Pode subir"];

  const [previewImage, setPreviewImage] = useState<string | null>(null);

  return (
    <>
      {/* Floating button */}
      <button
        onClick={() => setOpen(!open)}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-navy text-primary-foreground shadow-lg hover:bg-navy-light transition-colors flex items-center justify-center"
      >
        {open ? <X size={22} /> : <MessageCircle size={22} />}
        {unread > 0 && !open && (
          <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-destructive text-destructive-foreground text-xs flex items-center justify-center font-bold">
            {unread}
          </span>
        )}
      </button>

      {/* Image preview modal */}
      {previewImage && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <img src={previewImage} alt="Preview" className="max-w-full max-h-full rounded-lg object-contain" />
        </div>
      )}

      {/* Chat panel */}
      {open && (
        <div className="fixed bottom-24 right-6 z-50 w-80 sm:w-96 rounded-xl border bg-card shadow-2xl flex flex-col overflow-hidden"
          style={{ maxHeight: "70vh" }}
        >
          {/* Header */}
          <div className="px-4 py-3 border-b bg-navy text-primary-foreground">
            <p className="font-semibold text-sm">Chat com {otherName}</p>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[200px] max-h-[400px]">
            {messages.length === 0 && (
              <p className="text-center text-sm text-muted-foreground py-8">
                Nenhuma mensagem ainda. Diga olá!
              </p>
            )}
            {messages.map((msg) => {
              const isMe = msg.sender_id === user?.id;
              return (
                <div key={msg.id} className={`flex items-end gap-1.5 ${isMe ? "justify-end" : "justify-start"}`}>
                  {!isMe && (
                    <UserAvatar avatarUrl={otherAvatarUrl} fullName={otherName} size="sm" />
                  )}
                  <div
                    className={`max-w-[70%] rounded-2xl px-3 py-2 text-sm ${
                      isMe
                        ? "bg-navy text-primary-foreground rounded-br-sm"
                        : "bg-muted text-foreground rounded-bl-sm"
                    }`}
                  >
                    {msg.image_url && (
                      <img
                        src={msg.image_url}
                        alt="Foto"
                        className="rounded-lg mb-1.5 max-w-full max-h-48 object-cover cursor-pointer hover:opacity-90 transition-opacity"
                        onClick={() => setPreviewImage(msg.image_url)}
                      />
                    )}
                    {msg.content && msg.content !== "📷 Foto" && <p>{msg.content}</p>}
                    <p className={`text-[10px] mt-1 ${isMe ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                      {format(new Date(msg.created_at), "HH:mm", { locale: ptBR })}
                    </p>
                  </div>
                  {isMe && (
                    <UserAvatar avatarUrl={myAvatarUrl} fullName={myName || ""} size="sm" />
                  )}
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          {/* Quick replies */}
          <div className="px-3 py-2 border-t flex gap-1.5 overflow-x-auto">
            {quickReplies.map((qr) => (
              <button
                key={qr}
                onClick={() => setText(qr)}
                className="shrink-0 text-xs px-2.5 py-1 rounded-full border bg-surface hover:bg-surface-hover text-foreground transition-colors"
              >
                {qr}
              </button>
            ))}
          </div>

          {/* Input */}
          <div className="p-3 border-t flex gap-2 items-center">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-muted-foreground hover:text-navy hover:bg-muted transition-colors"
              disabled={uploading}
            >
              {uploading ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageUpload}
            />
            <Input
              placeholder="Mensagem..."
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              className="flex-1 h-9"
            />
            <Button
              size="icon"
              className="h-9 w-9 bg-navy hover:bg-navy-light text-primary-foreground shrink-0"
              onClick={() => sendMessage()}
              disabled={!text.trim() || sending}
            >
              <Send size={14} />
            </Button>
          </div>
        </div>
      )}
    </>
  );
};

export default BookingChat;
