export const CHANNELS = [
  { id: 'all', name: 'All Messages', icon: 'MessageSquare', color: 'text-white' },
  { id: 'whatsapp', name: 'WhatsApp', icon: 'Phone', color: 'text-green-500' },
  { id: 'instagram', name: 'Instagram', icon: 'Instagram', color: 'text-pink-500' },
  { id: 'facebook', name: 'Facebook', icon: 'Facebook', color: 'text-blue-500' },
  { id: 'email', name: 'Email', icon: 'Mail', color: 'text-yellow-500' },
];

export const CONVERSATIONS = [
  {
    id: 1,
    customer: 'Alex Rivera',
    channel: 'whatsapp',
    lastMessage: "Hey, do you have any offer for the enterprise plan?",
    time: '2m ago',
    unread: true,
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Alex',
    status: 'Inquiry',
    history: [
      { id: 1, text: "Hello! I'm interested in your services.", sender: 'customer', time: '10:00 AM' },
      { id: 2, text: "Welcome! How can we help you today?", sender: 'agent', time: '10:05 AM' },
      { id: 3, text: "Hey, do you have any offer for the enterprise plan?", sender: 'customer', time: '10:10 AM' },
    ],
    aiSuggestion: "Hi Alex! Yes, we currently have a 20% discount on annual enterprise billing. Would you like me to send over the pricing details?"
  },
  {
    id: 2,
    customer: 'Sarah Chen',
    channel: 'instagram',
    lastMessage: 'Love the new features! How can I upgrade?',
    time: '15m ago',
    unread: false,
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Sarah',
    status: 'Customer',
    history: [
      { id: 1, text: "Love the new features! How can I upgrade?", sender: 'customer', time: '9:45 AM' },
    ],
    aiSuggestion: "Thanks Sarah! You can upgrade directly from your dashboard under the 'Pro' tab. Shall I walk you through it?"
  },
  {
    id: 3,
    customer: 'Jordan Smith',
    channel: 'email',
    lastMessage: 'Regarding the invoice #9928',
    time: '1h ago',
    unread: false,
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Jordan',
    status: 'Billing',
    history: [
      { id: 1, text: "Regarding the invoice #9928", sender: 'customer', time: '8:30 AM' },
    ],
    aiSuggestion: "Hello Jordan, I've located invoice #9928. It shows as 'Pending'. Would you like the payment link?"
  }
];
