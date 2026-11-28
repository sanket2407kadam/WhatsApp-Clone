"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import toast, { Toaster } from "react-hot-toast";
import {
  Archive, ArrowLeft, Check, CheckCheck, LogOut, MessageCircle,
  Paperclip, Search, Send, Settings2, Smile, Users, X,
} from "lucide-react";
import { api } from "@/services/api";
import type { Conversation, Message, User } from "@/types";

const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:5000";
const initials = (name = "?") => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
const timeLabel = (date?: string) => date ? new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
const sameId = (a: User | string | undefined, b: string) => (typeof a === "string" ? a : a?._id) === b;

function Avatar({ user, size = "md", online = false }: { user?: Pick<User, "name" | "avatar">; size?: "sm" | "md" | "lg"; online?: boolean }) {
  const dimensions = size === "lg" ? "h-12 w-12 text-base" : size === "sm" ? "h-9 w-9 text-xs" : "h-11 w-11 text-sm";
  return <div className="relative shrink-0">
    {user?.avatar ? <img src={user.avatar} alt="" className={`${dimensions} rounded-full object-cover`} /> :
      <div className={`${dimensions} flex items-center justify-center rounded-full bg-[#dce8e5] font-semibold text-[#075e54]`}>{initials(user?.name)}</div>}
    {online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-[#25d366]" />}
  </div>;
}

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authForm, setAuthForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [people, setPeople] = useState<User[]>([]);
  const [query, setQuery] = useState("");
  const [messageText, setMessageText] = useState("");
  const [typing, setTyping] = useState(false);
  const [showPeople, setShowPeople] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [mobileChat, setMobileChat] = useState(false);
  const [dark, setDark] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const tokenAvailable = typeof window !== "undefined" && !!localStorage.getItem("wa-token");

  const loadConversations = useCallback(async (archived = false) => {
    const response = await api.get<Conversation[]>("/conversations", { params: archived ? { archived: true } : {} });
    setConversations(response.data);
  }, []);

  useEffect(() => {
    if (!tokenAvailable) return;
    api.get<User>("/auth/me").then(({ data }) => setUser(data)).catch(() => {
      localStorage.removeItem("wa-token");
    });
  }, [tokenAvailable]);

  useEffect(() => {
    if (!user) return;
    loadConversations().catch(() => toast.error("Could not load your conversations"));
    api.get<User[]>("/users").then(({ data }) => setPeople(data)).catch(() => toast.error("Could not load users"));
    const socket = io(socketUrl, { auth: { token: localStorage.getItem("wa-token") } });
    socketRef.current = socket;
    socket.on("connect_error", () => toast.error("Live connection unavailable. Check that the backend is running."));
    socket.on("message:new", (message: Message) => {
      if (message.conversation === selected?._id) {
        setMessages((current) => current.some((item) => item._id === message._id) ? current : [...current, message]);
      }
      loadConversations().catch(() => undefined);
    });
    socket.on("notification:new", () => loadConversations().catch(() => undefined));
    socket.on("presence", ({ userId, isOnline, lastSeen }: { userId: string; isOnline: boolean; lastSeen?: string }) => {
      setPeople((current) => current.map((person) => person._id === userId ? { ...person, isOnline, lastSeen } : person));
      setConversations((current) => current.map((conversation) => ({
        ...conversation,
        participants: conversation.participants.map((person) => person._id === userId ? { ...person, isOnline, lastSeen } : person),
      })));
    });
    socket.on("typing", ({ conversationId, isTyping }: { conversationId: string; isTyping: boolean }) => {
      if (conversationId === selected?._id) setTyping(isTyping);
    });
    socket.on("message:status", ({ messageId, status }: { messageId: string; status: Message["status"] }) => {
      setMessages((current) => current.map((item) => item._id === messageId ? { ...item, status } : item));
    });
    return () => { socket.disconnect(); socketRef.current = null; };
  }, [user, loadConversations, selected?._id]);

  useEffect(() => {
    if (!selected) return;
    socketRef.current?.emit("conversation:join", selected._id);
    api.get<Message[]>(`/messages/${selected._id}`).then(({ data }) => setMessages(data)).catch(() => toast.error("Could not load messages"));
  }, [selected]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, typing]);

  const otherParticipant = (conversation: Conversation) =>
    conversation.participants?.find((person) => person._id !== user?._id);
  const conversationLabel = (conversation: Conversation) => conversation.group?.name || otherParticipant(conversation)?.name || "Conversation";
  const filteredConversations = useMemo(() => conversations.filter((conversation) =>
    conversationLabel(conversation).toLowerCase().includes(query.toLowerCase()) ||
    (conversation.lastMessage?.text || "").toLowerCase().includes(query.toLowerCase())), [conversations, query, user]);

  async function submitAuth(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const path = authMode === "login" ? "/auth/login" : "/auth/register";
      const { data } = await api.post<{ token: string; user: User }>(path, authForm);
      localStorage.setItem("wa-token", data.token);
      setUser(data.user);
      toast.success(authMode === "login" ? "Welcome back" : "Your account is ready");
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Authentication failed");
    } finally { setBusy(false); }
  }

  function logout() {
    socketRef.current?.disconnect();
    localStorage.removeItem("wa-token");
    setUser(null); setSelected(null); setMessages([]);
    toast.success("You have logged out");
  }

  async function startConversation(person: User) {
    try {
      const { data } = await api.post<Conversation>("/conversations", { participantId: person._id });
      await loadConversations();
      setSelected(data); setShowPeople(false); setMobileChat(true);
    } catch (error: any) { toast.error(error.response?.data?.message || "Could not start conversation"); }
  }

  async function sendMessage(event?: FormEvent, attachment?: Message["attachment"]) {
    event?.preventDefault();
    if (!selected || (!messageText.trim() && !attachment)) return;
    const text = messageText.trim();
    setMessageText("");
    socketRef.current?.emit("typing", { conversationId: selected._id, isTyping: false });
    try {
      const { data } = await api.post<Message>("/messages", { conversationId: selected._id, text, attachment });
      setMessages((current) => current.some((message) => message._id === data._id) ? current : [...current, data]);
      loadConversations().catch(() => undefined);
    } catch (error: any) {
      setMessageText(text);
      toast.error(error.response?.data?.message || "Message could not be sent");
    }
  }

  async function uploadFile(file?: File) {
    if (!file || !selected) return;
    const formData = new FormData(); formData.append("file", file);
    setUploading(true);
    try {
      const { data } = await api.post<{ url: string; type: string; name: string }>("/uploads", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      await sendMessage(undefined, data);
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Upload failed. Configure Cloudinary in backend/.env.");
    } finally { setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  }

  async function createGroup() {
    const name = window.prompt("Choose a name for your group");
    if (!name?.trim()) return;
    const available = people.filter((person) => person._id !== user?._id);
    if (!available.length) { toast.error("Invite at least one other user to create a group"); return; }
    const choices = available.map((person, index) => `${index + 1}. ${person.name}`).join("\n");
    const selectedNumbers = window.prompt(`Enter member numbers separated by commas:\n${choices}`);
    if (!selectedNumbers) return;
    const memberIds = selectedNumbers.split(",").map((value) => available[Number(value.trim()) - 1]?._id).filter(Boolean);
    if (!memberIds.length) { toast.error("Select at least one valid member"); return; }
    try {
      const { data } = await api.post<Conversation>("/groups", { name: name.trim(), members: memberIds });
      await loadConversations(); setSelected(data); setMobileChat(true); toast.success("Group created");
    } catch (error: any) { toast.error(error.response?.data?.message || "Could not create group"); }
  }

  async function updateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const { data } = await api.put<User>("/users/profile", {
        name: form.get("name"), phone: form.get("phone"), about: form.get("about"),
      });
      setUser(data); setShowProfile(false); toast.success("Profile updated");
    } catch (error: any) { toast.error(error.response?.data?.message || "Profile update failed"); }
  }

  async function archiveConversation() {
    if (!selected) return;
    try {
      await api.put(`/conversations/${selected._id}/archive`);
      setSelected(null); setMessages([]); setMobileChat(false);
      setShowArchived(false);
      await loadConversations();
      toast.success(showArchived ? "Conversation restored" : "Conversation archived");
    } catch (error: any) { toast.error(error.response?.data?.message || "Could not archive conversation"); }
  }

  async function uploadAvatar(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Choose an image file"); return; }
    const formData = new FormData(); formData.append("file", file);
    try {
      const { data: uploaded } = await api.post<{ url: string }>("/uploads", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const { data } = await api.put<User>("/users/profile", { avatar: uploaded.url });
      setUser(data); toast.success("Profile photo updated");
    } catch (error: any) { toast.error(error.response?.data?.message || "Photo upload failed"); }
  }

  const pageClass = dark ? "theme-dark bg-[#111b21] text-white" : "bg-[#f0f2f5] text-[#17212b]";
  if (!user) return <main className="flex min-h-screen items-center justify-center bg-[#e9edef] px-4">
    <Toaster position="top-center" />
    <div className="absolute left-0 top-0 h-56 w-full bg-[#075e54]" />
    <section className="relative z-10 w-full max-w-[430px] rounded-2xl bg-white p-8 shadow-2xl">
      <div className="mb-7 flex items-center gap-3"><div className="rounded-full bg-[#e5f5ec] p-3 text-[#075e54]"><MessageCircle size={26} /></div><div><h1 className="text-xl font-semibold">WhatsApp</h1><p className="text-sm text-slate-500">Simple. Secure. Reliable.</p></div></div>
      <h2 className="mb-1 text-2xl font-semibold">{authMode === "login" ? "Welcome back" : "Create your account"}</h2>
      <p className="mb-6 text-sm text-slate-500">Connect with people who matter.</p>
      <form className="space-y-4" onSubmit={submitAuth}>
        {authMode === "register" && <><label className="block text-sm font-medium">Full name<input required minLength={2} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-[#25d366]" value={authForm.name} onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} /></label>
        <label className="block text-sm font-medium">Phone number<input required className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-[#25d366]" value={authForm.phone} onChange={(e) => setAuthForm({ ...authForm, phone: e.target.value })} /></label></>}
        <label className="block text-sm font-medium">Email address<input required type="email" autoComplete="email" className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-[#25d366]" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} /></label>
        <label className="block text-sm font-medium">Password<input required minLength={8} type="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-[#25d366]" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} /></label>
        <button disabled={busy} className="w-full rounded-lg bg-[#075e54] py-3 font-semibold text-white transition hover:bg-[#064c44] disabled:opacity-60">{busy ? "Please wait…" : authMode === "login" ? "Sign in" : "Create account"}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">{authMode === "login" ? "New to WhatsApp?" : "Already have an account?"} <button className="font-semibold text-[#075e54]" onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}>{authMode === "login" ? "Create account" : "Sign in"}</button></p>
    </section>
  </main>;

  return <main className={`${pageClass} min-h-screen md:p-5`}>
    <Toaster position="top-center" />
    <div className="mx-auto flex h-[100dvh] max-w-[1600px] overflow-hidden bg-white shadow-xl md:h-[calc(100dvh-40px)] md:rounded-xl">
      <aside className={`${mobileChat ? "hidden md:flex" : "flex"} w-full flex-col border-r border-[#e9edef] md:w-[380px] md:min-w-[320px]`}>
        <header className="flex h-[68px] items-center justify-between bg-[#f0f2f5] px-4">
          <button onClick={() => setShowProfile(true)} title="Your profile"><Avatar user={user} /></button>
          <div className="flex items-center gap-1 text-[#54656f]">
            <button onClick={() => { setShowPeople(true); setQuery(""); }} title="New chat" className="rounded-full p-2.5 hover:bg-slate-200"><MessageCircle size={20} /></button>
            <button onClick={createGroup} title="Create group" className="rounded-full p-2.5 hover:bg-slate-200"><Users size={20} /></button>
            <button onClick={() => { const next = !showArchived; setShowArchived(next); loadConversations(next).catch(() => toast.error("Could not load archived chats")); }} title={showArchived ? "Show conversations" : "Archived chats"} className="rounded-full p-2.5 hover:bg-slate-200"><Archive size={19} /></button>
            <button onClick={() => setDark(!dark)} title="Toggle theme" className="rounded-full p-2.5 hover:bg-slate-200"><Settings2 size={20} /></button>
            <button onClick={logout} title="Log out" className="rounded-full p-2.5 hover:bg-slate-200"><LogOut size={19} /></button>
          </div>
        </header>
        <div className="border-b border-[#e9edef] bg-white p-3">
          <div className="flex items-center gap-3 rounded-lg bg-[#f0f2f5] px-3 py-2"><Search size={17} className="text-[#667781]" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search or start a new chat" className="min-w-0 flex-1 bg-transparent text-sm outline-none" /></div>
        </div>
        {showPeople && <section className="absolute inset-0 z-30 flex max-w-[380px] flex-col bg-white shadow-xl md:static md:inset-auto md:z-auto md:h-full md:shadow-none">
          <div className="flex h-[68px] items-end gap-5 bg-[#075e54] px-5 pb-4 text-white"><button onClick={() => setShowPeople(false)}><ArrowLeft size={22} /></button><h2 className="font-medium">New chat</h2></div>
          <div className="flex-1 overflow-y-auto p-2">{people.filter((person) => person.name.toLowerCase().includes(query.toLowerCase())).map((person) => <button key={person._id} onClick={() => startConversation(person)} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left hover:bg-slate-50"><Avatar user={person} online={person.isOnline} /><span><span className="block font-medium">{person.name}</span><span className="text-xs text-slate-500">{person.about || "Available"}</span></span></button>)}
            {!people.length && <p className="p-5 text-center text-sm text-slate-500">No other users yet. Invite someone to register.</p>}</div>
        </section>}
        {!showPeople && <div className="scrollbar-thin flex-1 overflow-y-auto">
          {showArchived && <div className="border-b border-[#e9edef] px-4 py-3 text-sm font-medium text-[#075e54]">Archived chats</div>}
          {filteredConversations.map((conversation) => {
            const person = otherParticipant(conversation);
            return <button key={conversation._id} onClick={async () => {
              if (showArchived) {
                try { await api.put(`/conversations/${conversation._id}/archive`); setShowArchived(false); await loadConversations(); }
                catch { toast.error("Could not restore conversation"); return; }
              }
              setSelected(conversation); setMobileChat(true);
            }} className={`flex w-full items-center gap-3 border-b border-[#f0f2f5] px-4 py-3 text-left transition hover:bg-[#f5f6f6] ${selected?._id === conversation._id ? "bg-[#f0f2f5]" : "bg-white"}`}>
              <Avatar user={conversation.group ? { name: conversation.group.name, avatar: conversation.group.avatar } : person} online={!conversation.group && !!person?.isOnline} />
              <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="truncate font-medium">{conversationLabel(conversation)}</span><span className="shrink-0 text-[11px] text-slate-500">{timeLabel(conversation.lastMessage?.createdAt || conversation.updatedAt)}</span></span><span className="mt-1 block truncate text-sm text-slate-500">{conversation.lastMessage?.text || conversation.lastMessage?.attachment?.name || "Start a conversation"}</span></span>
            </button>;
          })}
          {!filteredConversations.length && <div className="px-8 py-16 text-center"><div className="mx-auto mb-4 w-fit rounded-full bg-[#e5f5ec] p-4 text-[#075e54]"><MessageCircle /></div><p className="font-medium">{showArchived ? "No archived chats" : "Your conversations appear here"}</p><p className="mt-1 text-sm text-slate-500">{showArchived ? "Chats you archive will appear here." : "Start a new chat to say hello."}</p>{!showArchived && <button onClick={() => setShowPeople(true)} className="mt-4 rounded-full bg-[#075e54] px-5 py-2 text-sm font-medium text-white">New chat</button>}</div>}
        </div>}
      </aside>

      <section className={`${mobileChat ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col`}>
        {selected ? <>
          <header className="flex h-[68px] items-center justify-between border-b border-[#e9edef] bg-[#f0f2f5] px-3 md:px-5">
            <div className="flex min-w-0 items-center gap-3"><button onClick={() => setMobileChat(false)} className="text-[#54656f] md:hidden"><ArrowLeft /></button><Avatar user={selected.group ? { name: selected.group.name, avatar: selected.group.avatar } : otherParticipant(selected)} online={!selected.group && !!otherParticipant(selected)?.isOnline} /><div className="min-w-0"><h2 className="truncate font-medium">{conversationLabel(selected)}</h2><p className="truncate text-xs text-slate-500">{typing ? "typing…" : selected.group ? `${selected.participants.length} members` : otherParticipant(selected)?.isOnline ? "online" : "tap here for contact info"}</p></div></div>
            <div className="flex items-center gap-1 text-[#54656f]"><button title="Archive chat" onClick={archiveConversation} className="rounded-full p-2 hover:bg-slate-200"><Archive size={19} /></button></div>
          </header>
          <div className="chat-wallpaper scrollbar-thin flex-1 overflow-y-auto px-3 py-5 md:px-[8%]">
            {messages.map((message) => {
              const own = sameId(message.sender, user._id);
              return <div key={message._id} className={`animate-rise mb-2 flex ${own ? "justify-end" : "justify-start"}`}>
                <article className={`max-w-[85%] rounded-lg px-3 py-2 shadow-sm md:max-w-[70%] ${own ? "rounded-tr-none bg-[#d9fdd3]" : "rounded-tl-none bg-white"}`}>
                  {message.attachment && (message.attachment.type.startsWith("image/") ? <a href={message.attachment.url} target="_blank" rel="noreferrer"><img src={message.attachment.url} alt={message.attachment.name} className="mb-1 max-h-72 rounded object-cover" /></a> : <a className="mb-1 flex items-center gap-2 text-sm text-[#075e54] underline" href={message.attachment.url} target="_blank" rel="noreferrer"><Paperclip size={16} />{message.attachment.name}</a>)}
                  {message.text && <p className="whitespace-pre-wrap break-words text-[14px] leading-5">{message.text}</p>}
                  <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-500"><span>{timeLabel(message.createdAt)}</span>{own && (message.status === "sent" ? <Check size={14} /> : <CheckCheck size={15} className={message.status === "read" ? "text-[#53bdeb]" : ""} />)}</div>
                </article>
              </div>;
            })}
            {typing && <div className="mb-2 w-fit rounded-lg bg-white px-3 py-2 text-xs text-slate-500 shadow-sm">typing…</div>}
            <div ref={bottomRef} />
          </div>
          <form onSubmit={sendMessage} className="flex min-h-[66px] items-center gap-2 bg-[#f0f2f5] px-3 py-2 md:gap-3 md:px-5">
            <button type="button" onClick={() => setMessageText((text) => `${text}😊`)} title="Add emoji" className="text-[#54656f]"><Smile size={23} /></button>
            <button type="button" onClick={() => fileRef.current?.click()} title="Attach file" className="text-[#54656f]" disabled={uploading}><Paperclip size={22} /></button>
            <input ref={fileRef} type="file" accept="image/*,video/*,.pdf,.doc,.docx,.txt" className="hidden" onChange={(event) => uploadFile(event.target.files?.[0])} />
            <input value={messageText} onChange={(event) => { setMessageText(event.target.value); socketRef.current?.emit("typing", { conversationId: selected._id, isTyping: !!event.target.value }); }} placeholder={uploading ? "Uploading…" : "Type a message"} className="min-w-0 flex-1 rounded-lg bg-white px-4 py-2.5 text-sm outline-none" />
            <button type="submit" disabled={!messageText.trim()} title="Send message" className="rounded-full bg-[#075e54] p-2.5 text-white transition hover:bg-[#064c44] disabled:cursor-not-allowed disabled:opacity-50"><Send size={18} /></button>
          </form>
        </> : <div className="hidden flex-1 flex-col items-center justify-center border-b-[6px] border-[#25d366] bg-[#f8f9fa] text-center md:flex">
          <div className="mb-7 flex h-64 w-64 items-center justify-center rounded-full bg-[#e6f4ea]"><MessageCircle size={100} strokeWidth={1} className="text-[#075e54]" /></div><h1 className="text-3xl font-light text-[#41525d]">Keep your phone connected</h1><p className="mt-3 max-w-md text-sm leading-6 text-slate-500">WhatsApp connects you with your friends and family. Select a conversation or start a new chat.</p><div className="mt-8 flex items-center gap-2 text-xs text-slate-400"><Check size={14} /> Your messages are private and secured</div>
        </div>}
      </section>
    </div>
    {showProfile && <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onClick={() => setShowProfile(false)}><section onClick={(event) => event.stopPropagation()} className="profile-panel h-full w-full max-w-sm bg-white p-5 shadow-xl">
      <div className="mb-8 flex items-center justify-between"><h2 className="text-lg font-semibold">Profile</h2><button onClick={() => setShowProfile(false)}><X /></button></div>
      <div className="mb-3 flex justify-center"><Avatar user={user} size="lg" /></div>
      <label className="mb-6 block cursor-pointer text-center text-sm font-medium text-[#075e54] hover:underline">Change profile photo<input type="file" accept="image/*" className="hidden" onChange={(event) => uploadAvatar(event.target.files?.[0])} /></label>
      <form onSubmit={updateProfile} className="space-y-4">
        <label className="block text-sm text-[#075e54]">Your name<input name="name" required defaultValue={user.name} className="mt-1 block w-full border-b border-slate-300 py-2 text-[#17212b] outline-none" /></label>
        <label className="block text-sm text-[#075e54]">Phone number<input name="phone" defaultValue={user.phone} className="mt-1 block w-full border-b border-slate-300 py-2 text-[#17212b] outline-none" /></label>
        <label className="block text-sm text-[#075e54]">About<input name="about" defaultValue={user.about} maxLength={140} className="mt-1 block w-full border-b border-slate-300 py-2 text-[#17212b] outline-none" /></label>
        <button className="w-full rounded-lg bg-[#075e54] py-2.5 font-medium text-white">Save profile</button>
      </form>
      <div className="mt-6 flex items-center justify-between border-t pt-4 text-sm"><span>Dark theme</span><button aria-pressed={dark} onClick={() => setDark(!dark)} className={`h-6 w-11 rounded-full p-1 ${dark ? "bg-[#25d366]" : "bg-slate-300"}`}><span className={`block h-4 w-4 rounded-full bg-white transition ${dark ? "translate-x-5" : ""}`} /></button></div>
      <button onClick={logout} className="mt-8 flex w-full items-center gap-3 rounded-lg p-3 text-left text-red-600 hover:bg-red-50"><LogOut size={18} />Log out</button>
    </section></div>}
  </main>;
}
