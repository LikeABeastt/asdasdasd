import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import Button from '../components/ui/Button'
import Input  from '../components/ui/Input'

export default function Login() {
  const { signIn, signInGoogle } = useAuth()
  const navigate = useNavigate()
  const [form,    setForm]    = useState({ email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [gLoading,setGLoading]= useState(false)
  const [error,   setError]   = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(''); setLoading(true)
    try {
      await signIn(form.email, form.password)
      navigate('/')
    } catch (err) {
      setError(err.message.replace('Firebase: ', ''))
    } finally { setLoading(false) }
  }

  const handleGoogle = async () => {
    setError(''); setGLoading(true)
    try {
      await signInGoogle()
      navigate('/')
    } catch (err) {
      setError(err.message.replace('Firebase: ', ''))
    } finally { setGLoading(false) }
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 gradient-bg rounded-2xl flex items-center
            justify-center text-white text-2xl font-bold mx-auto mb-3">G</div>
          <h1 className="text-2xl font-bold gradient-text">GeneReviewAI</h1>
          <p className="text-text3 text-sm mt-1">Sign in to continue studying</p>
        </div>

        <div className="bg-bg2 border border-border rounded-2xl p-6">
          {error && (
            <div className="mb-4 p-3 bg-red/10 border border-red/30 rounded-lg
              text-red text-sm">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input label="Email" type="email" placeholder="you@email.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Input label="Password" type="password" placeholder="••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} />

            <div className="text-right">
              <Link to="/forgot-pass" className="text-xs text-primary2
                hover:underline">Forgot password?</Link>
            </div>

            <Button type="submit" loading={loading} className="w-full">
              Sign In
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-text3">or</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <Button variant="secondary" loading={gLoading}
            onClick={handleGoogle} className="w-full">
            <span>🔵</span> Continue with Google
          </Button>

          <p className="text-center text-sm text-text3 mt-4">
            No account?{' '}
            <Link to="/register" className="text-primary2 hover:underline font-medium">
              Create one free
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
