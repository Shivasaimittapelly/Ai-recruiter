import './globals.css';

export const metadata = {
  title: 'AI Recruiter Platform',
  description: 'Next-generation AI-powered recruitment platform',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="h-full">
      <body className="h-full antialiased">{children}</body>
    </html>
  )
}
