export interface User {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  about?: string;
  avatar?: string;
  isOnline?: boolean;
  lastSeen?: string;
}

export interface Message {
  _id: string;
  conversation: string;
  sender: User | string;
  text?: string;
  attachment?: { url: string; name: string; type: string };
  status: "sent" | "delivered" | "read";
  createdAt: string;
}

export interface Conversation {
  _id: string;
  participants: User[];
  group?: { _id: string; name: string; avatar?: string };
  lastMessage?: Message;
  updatedAt: string;
}
