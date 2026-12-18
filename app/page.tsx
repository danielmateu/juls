import { getServerSession } from '@/lib/auth'
import { isDatabaseConfigured } from '@/lib/config'
import { JulsLanding } from '@/components/landing/juls-landing'

export default async function HomePage() {
  const configured = isDatabaseConfigured()
  let isLoggedIn = false

  if (configured) {
    const session = await getServerSession()
    isLoggedIn = Boolean(session?.user)
  }

  return <JulsLanding supabaseConfigured={configured} isLoggedIn={isLoggedIn} />
}
