export interface DriverPeer {
  id: string;
  email: string;
  full_name: string | null;
}

export interface DriverText {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  created_at: string;
  delivered_at: string | null;
  read_at: string | null;
}

export interface DriverInbox {
  conversations: { peer: DriverPeer; latest: DriverText; unread_count: number }[];
  unread_total: number;
  pending_delivery_ids: string[];
  has_more: boolean;
}

export interface DriverConversation {
  peer: DriverPeer;
  messages: DriverText[];
  next_before: string | null;
}

export interface SendDriverText {
  recipient_email: string;
  body: string;
  client_message_id: string;
}
