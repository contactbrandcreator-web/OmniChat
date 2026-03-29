import './globals.css'

export const metadata = {
  title: 'OmniChat AI | Unified Sales Intelligence',
  description: 'Connect all your sales channels in one premium interface with AI assistance.',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-black text-white antialiased" suppressHydrationWarning>
        <div className="h-screen w-full overflow-hidden" suppressHydrationWarning>
          {children}
        </div>
      </body>
    </html>
  )
}
