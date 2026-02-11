import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardContent } from '@/components/ui/card'
import { Loader2, Lock, Mail, Building2 } from 'lucide-react'

interface LoginProps {
  onLogin: (user: { email: string; name: string }) => void
}

export default function Login({ onLogin }: LoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    // Simulation d'une connexion (à remplacer par un vrai appel API)
    setTimeout(() => {
      if (email === 'admin@dpe.fr' && password === 'admin123') {
        const user = { email, name: 'Administrateur DPE' }
        localStorage.setItem('dpe_user', JSON.stringify(user))
        onLogin(user)
      } else if (email === 'user@dpe.fr' && password === 'user123') {
        const user = { email, name: 'Utilisateur DPE' }
        localStorage.setItem('dpe_user', JSON.stringify(user))
        onLogin(user)
      } else {
        setError('Email ou mot de passe incorrect')
      }
      setLoading(false)
    }, 1000)
  }

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-slate-50 to-white flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-slate-900 rounded-2xl mb-4">
            <Building2 className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight mb-2">DPE VISUALISER</h1>
          <p className="text-muted-foreground">Connectez-vous pour accéder à l'application</p>
        </div>

        <Card className="shadow-sm">
          <CardHeader className="space-y-1">
            <h2 className="text-lg font-semibold">Connexion</h2>
            <p className="text-sm text-muted-foreground">
              Entrez vos identifiants pour continuer
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="email" className="text-sm font-medium">
                  Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="votre@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="password" className="text-sm font-medium">
                  Mot de passe
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10"
                    required
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <Button 
                type="submit" 
                className="w-full" 
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Connexion en cours...
                  </>
                ) : (
                  'Se connecter'
                )}
              </Button>
            </form>

            <div className="mt-6 p-4 bg-slate-50 rounded-lg">
              <p className="text-xs font-medium text-slate-700 mb-2">Comptes de démonstration :</p>
              <div className="space-y-1 text-xs text-slate-600">
                <div><strong>Admin :</strong> admin@dpe.fr / admin123</div>
                <div><strong>User :</strong> user@dpe.fr / user123</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <footer className="mt-8 text-center text-xs text-muted-foreground">
          <p>© 2026 DPE Visualiser - Application de visualisation des DPE</p>
        </footer>
      </div>
    </div>
  )
}
