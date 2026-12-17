'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const publicRoutes = ['/login']

    const checkAuth = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession()

      const isPublicRoute = publicRoutes.includes(pathname)

      if (!session && !isPublicRoute) {
        router.replace('/login')
        return
      }

      if (session && isPublicRoute) {
        router.replace('/')
        return
      }

      setLoading(false)
    }

    checkAuth()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const isPublicRoute = publicRoutes.includes(pathname)

      if (!session && !isPublicRoute) {
        router.replace('/login')
      } else if (session && isPublicRoute) {
        router.replace('/')
      }

      setLoading(false)
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [pathname, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-600 to-blue-500 text-white">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full border-2 border-white/30 border-t-white animate-spin mb-3" />
          <p className="text-lg font-medium">Carregando...</p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
